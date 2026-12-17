const fs = require("node:fs");
const { setTimeout: delay } = require("node:timers/promises");
const { run } = require("./command.cjs");
const { VmReference } = require("./VmReference.cjs");

class VirtualMachine extends VmReference {
	constructor(home, { exec, io }) {
		super(home, { exec });
		this.io = io;
	}

	async destroy() {
		if (this.backend === "qemu") {
			for (const signal of ["SIGTERM", "SIGKILL"]) {
				const pid = this.qemuPid();
				if (!pid) break;
				try {
					process.kill(pid, signal);
				} catch (error) {
					if (error.code !== "ESRCH") throw error;
				}
				const deadline = Date.now() + 15000;
				while ((await this.exists()) && Date.now() < deadline) await delay(100);
			}
			if (await this.exists())
				throw new Error("QEMU still exists after deletion");
		} else if (await this.exists()) {
			this.validateRuntime();
			if (!fs.existsSync(this.home)) throw new Error("VM runtime is absent");
			await run(this.exec, "limactl", ["delete", "--force", this.name], {
				env: { ...process.env, LIMA_HOME: this.home },
			});
			if (await this.exists())
				throw new Error("Disposable VM still exists after deletion");
		}
		await this.io.rmRF(this.home);
	}
}

module.exports = { VirtualMachine };
