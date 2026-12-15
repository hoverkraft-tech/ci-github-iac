class OpenTofuReport {
	constructor(cases, passed = false) {
		this.cases = cases;
		this.passed = passed;
	}

	static parse(events, exitCode) {
		const cases = [];
		let summary;
		for (const line of events.split("\n").filter((line) => line.trim())) {
			const event = JSON.parse(line);
			if (event.type === "test_summary") summary = event.test_summary;
			if (event.type !== "test_run") continue;
			const run = event.test_run;
			if (!run || !["pass", "fail", "error", "skip"].includes(run.status))
				throw new Error("Invalid native test outcome");
			if (typeof run.path !== "string" || typeof run.run !== "string")
				throw new Error("Missing native test identity");
			if (cases.some((item) => item.file === run.path && item.name === run.run))
				throw new Error("Duplicate native test outcome");
			cases.push({ file: run.path, name: run.run, status: run.status });
		}
		const totals = {
			passed: "pass",
			failed: "fail",
			errored: "error",
			skipped: "skip",
		};
		if (
			!summary ||
			Object.entries(totals).some(
				([field, status]) =>
					summary[field] !==
					cases.filter((item) => item.status === status).length,
			)
		)
			throw new Error("Incomplete native test report");
		const passed =
			exitCode === 0 &&
			summary.status === "pass" &&
			summary.passed > 0 &&
			summary.failed === 0 &&
			summary.errored === 0;
		return new OpenTofuReport(cases, passed);
	}

	get xml() {
		const cases = this.cases;
		const escapeXml = (value) =>
			value
				.split("")
				.filter(
					(character) =>
						character.charCodeAt(0) >= 32 ||
						["\t", "\n", "\r"].includes(character),
				)
				.join("")
				.replace(
					/[&<>"']/g,
					(character) =>
						({
							"&": "&amp;",
							"<": "&lt;",
							">": "&gt;",
							'"': "&quot;",
							"'": "&apos;",
						})[character],
				);
		const count = (status) =>
			cases.filter((item) => item.status === status).length;
		return (
			'<?xml version="1.0" encoding="UTF-8"?>\n' +
			`<testsuite name="OpenTofu" tests="${cases.length}" failures="${count("fail")}" errors="${count("error")}" skipped="${count("skip")}">` +
			cases
				.map((item) => {
					const outcome = {
						pass: "",
						fail: '<failure message="Native assertion failed"/>',
						error: '<error message="OpenTofu execution or cleanup failed"/>',
						skip: "<skipped/>",
					}[item.status];
					return `<testcase classname="${escapeXml(item.file)}" name="${escapeXml(item.name)}">${outcome}</testcase>`;
				})
				.join("") +
			"</testsuite>\n"
		);
	}
}

module.exports = { OpenTofuReport };
