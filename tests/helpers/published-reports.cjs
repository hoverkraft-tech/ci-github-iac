const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

// Inspect the bytes downloaded by the public artifact action.
class PublishedReports {
	constructor(github, context) {
		Object.assign(this, { github, context });
	}
	async read(expectedCount) {
		const directory = process.env.EVIDENCE_DIRECTORY;
		const manifests = fs
			.readdirSync(directory, { recursive: true })
			.filter((file) => path.basename(file) === "report.json");
		assert.equal(manifests.length, expectedCount);
		const artifacts = await this.github.paginate(
			this.github.rest.actions.listWorkflowRunArtifacts,
			{ ...this.context.repo, run_id: this.context.runId, per_page: 100 },
		);
		return manifests.map((file) => {
			const root = path.dirname(path.join(directory, file));
			const result = JSON.parse(
				fs.readFileSync(path.join(root, "report.json"), "utf8"),
			);
			assert.equal(result.version, 1);
			assert.equal(result.run, String(this.context.runId));
			const artifact = artifacts.find(
				(item) => item.name === result.artifactName,
			);
			assert.ok(artifact);
			assert.equal(artifact.expired, false);
			const files = fs.existsSync(path.join(root, "native"))
				? fs
						.readdirSync(path.join(root, "native"))
						.map((file) => path.join(root, "native", file))
				: [];
			const text = files
				.map((file) => fs.readFileSync(file, "utf8"))
				.join("\n");
			assert.equal(text.includes("synthetic-private-output"), false);
			assert.ok(
				files.length || result.errors.length,
				"Missing native evidence must remain an error",
			);
			return { directory: root, artifact, files, text, result };
		});
	}
	async negativeFixtures() {
		const count = fs
			.readdirSync(process.env.EVIDENCE_DIRECTORY, { recursive: true })
			.filter((file) => path.basename(file) === "report.json").length;
		return (await this.read(count))
			.filter(({ result }) => result.outcome !== "success")
			.map(({ artifact }) => artifact.id)
			.join(",");
	}
}
module.exports = { PublishedReports };
