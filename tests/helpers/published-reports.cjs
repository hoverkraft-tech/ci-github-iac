const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");

// Inspect the actual retained bytes through the shared download action.
class PublishedReports {
	constructor(github, context) {
		Object.assign(this, { github, context });
	}
	async read(expectedCount) {
		const directory = process.env.EVIDENCE_DIRECTORY;
		const manifests = fs
			.readdirSync(directory, { recursive: true })
			.filter((file) => path.basename(file) === "result.json");
		assert.equal(manifests.length, expectedCount);
		const artifacts = await this.github.paginate(
			this.github.rest.actions.listWorkflowRunArtifacts,
			{ ...this.context.repo, run_id: this.context.runId, per_page: 100 },
		);
		return manifests.map((file) => {
			const root = path.dirname(path.join(directory, file));
			const result = JSON.parse(
				fs.readFileSync(path.join(root, "result.json"), "utf8"),
			);
			assert.equal(result.version, 2);
			assert.match(result.id, /^[a-f0-9-]{36}$/);
			const artifact = artifacts.find(
				(item) => item.name === `ci-report-v2-result-${result.id}`,
			);
			assert.ok(artifact);
			assert.equal(artifact.expired, false);
			const files = result.assets.map((asset) => path.join(root, asset.file));
			for (const asset of result.assets) {
				assert.match(asset.file, /^reports\/[^/]+\.xml$/);
				const bytes = fs.readFileSync(path.join(root, asset.file));
				assert.equal(
					createHash("sha256").update(bytes).digest("hex"),
					asset.sha256,
				);
			}
			const text = files
				.map((file) => fs.readFileSync(file, "utf8"))
				.join("\n");
			assert.equal(text.includes("synthetic-private-output"), false);
			assert.ok(
				files.length || result.errors.length,
				"Missing native evidence must remain an error",
			);
			const retained = fs
				.readdirSync(root, { recursive: true })
				.filter((file) => fs.statSync(path.join(root, file)).isFile())
				.sort();
			assert.deepEqual(
				retained,
				["result.json", ...result.assets.map((asset) => asset.file)].sort(),
			);
			return { directory: root, artifact, files, text, result };
		});
	}
	async discardFailures() {
		const directory = process.env.EVIDENCE_DIRECTORY;
		const count = fs
			.readdirSync(directory, { recursive: true })
			.filter((file) => path.basename(file) === "result.json").length;
		const reports = await this.read(count);
		const artifacts = await this.github.paginate(
			this.github.rest.actions.listWorkflowRunArtifacts,
			{ ...this.context.repo, run_id: this.context.runId, per_page: 100 },
		);
		for (const { result } of reports.filter(
			({ result }) => result.outcome !== "success" || result.errors.length,
		)) {
			const names = [
				`ci-report-v2-result-${result.id}`,
				`ci-report-v2-registration-${result.id}`,
			];
			const owned = artifacts.filter((artifact) =>
				names.includes(artifact.name),
			);
			assert.equal(owned.length, 2);
			for (const artifact of owned)
				await this.github.rest.actions.deleteArtifact({
					...this.context.repo,
					artifact_id: artifact.id,
				});
		}
	}
}
module.exports = { PublishedReports };
