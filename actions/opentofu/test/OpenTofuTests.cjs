const fs = require("node:fs");
const path = require("node:path");
const { OpenTofuReport } = require("./OpenTofuReport.cjs");

class OpenTofuTests {
	constructor(core, exec) {
		this.core = core;
		this.exec = exec;
	}

	async run(directory, reports) {
		let result;
		try {
			const options = { cwd: directory, silent: true, ignoreReturnCode: true };
			const initialized = await this.exec.exec(
				"tofu",
				["init", "-backend=false", "-input=false", "-no-color"],
				options,
			);
			if (initialized !== 0) throw new Error("OpenTofu initialization failed");
			const chunks = [];
			let bytes = 0;
			let overflow = false;
			const code = await this.exec.exec("tofu", ["test", "-json"], {
				...options,
				listeners: {
					stdout: (buffer) => {
						bytes += buffer.length;
						if (bytes > 1024 * 1024) overflow = true;
						else chunks.push(buffer);
					},
				},
			});
			if (overflow)
				throw new Error("Native test report exceeded its size limit");
			result = OpenTofuReport.parse(
				Buffer.concat(chunks).toString("utf8"),
				code,
			);
		} catch {
			this.core.setFailed(
				"OpenTofu initialization or native report collection failed.",
			);
			return;
		}

		const report = path.join(reports, "opentofu.junit.xml");
		fs.writeFileSync(report, result.xml, { mode: 0o600, flag: "wx" });
		this.core.setOutput("report", report);
		if (!result.passed)
			this.core.setFailed(
				"OpenTofu tests, initialization, cleanup or report validation failed",
			);
	}
}

module.exports = { OpenTofuTests };
