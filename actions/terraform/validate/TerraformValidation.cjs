const path = require("node:path");
const { discoverModules } = require("../_internal/modules.cjs");

class TerraformValidation {
	constructor(core, exec) {
		this.core = core;
		this.exec = exec;
		this.diagnostics = [];
	}

	async run(cwd) {
		const modules = await discoverModules(this.exec, cwd);
		await this.checkFormatting(cwd);
		for (const directory of modules) {
			await this.core.group(`Validate ${directory}`, () =>
				this.validateModule(cwd, directory),
			);
		}
	}

	async checkFormatting(cwd) {
		const { exitCode, stdout } = await this.exec.getExecOutput(
			"terraform",
			["fmt", "-check", "-recursive"],
			{ cwd, ignoreReturnCode: true },
		);
		if (exitCode === 0) return;
		if (exitCode === 3) {
			for (const file of stdout.trimEnd().split("\n").filter(Boolean)) {
				this.diagnostics.push({
					severity: "ERROR",
					message: "Run terraform fmt to format this file.",
					location: { path: file, range: { start: { line: 1 } } },
				});
			}
		}
		throw new Error("Terraform formatting check failed");
	}

	async validateModule(cwd, directory) {
		const options = { cwd: path.join(cwd, directory) };
		try {
			await this.exec.exec(
				"terraform",
				["init", "-backend=false", "-input=false", "-no-color"],
				options,
			);
		} catch (error) {
			this.diagnostics.push({
				severity: "ERROR",
				message: `Terraform init failed in ${directory}. See the job log.`,
			});
			throw error;
		}
		const { exitCode, stdout } = await this.exec.getExecOutput(
			"terraform",
			["validate", "-json"],
			{ ...options, silent: true, ignoreReturnCode: true },
		);
		const { diagnostics, valid } = JSON.parse(stdout);
		// Keep Terraform source snippets, expression values and details out of artifacts.
		for (const { severity, summary, range } of diagnostics) {
			this.diagnostics.push({
				severity: severity.toUpperCase(),
				message: summary,
				location: range && {
					path: path.join(directory, range.filename),
					range: {
						start: { line: range.start.line, column: range.start.column },
					},
				},
			});
		}
		if (exitCode !== 0 || !valid)
			this.core.setFailed(`Terraform validation failed in ${directory}`);
	}
}

module.exports = { TerraformValidation };
