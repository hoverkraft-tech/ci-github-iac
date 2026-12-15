import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { AnsibleInputs } from "../AnsibleInputs.cjs";
import { AnsibleReports } from "../AnsibleReports.cjs";

function fixture(t) {
	const root = fs.mkdtempSync(
		path.join(os.tmpdir(), "ansible-composition-test-"),
	);
	t.after(() => fs.rmSync(root, { recursive: true, force: true }));
	const workspace = path.join(root, "checkout");
	const temp = path.join(root, "temp");
	fs.mkdirSync(workspace);
	fs.mkdirSync(temp);
	fs.writeFileSync(
		path.join(workspace, "requirements.txt"),
		"ansible-core==2.99.1\n",
	);
	fs.writeFileSync(path.join(workspace, "playbook.yml"), "---\n");
	const outputs = {};
	const env = {
		GITHUB_WORKSPACE: workspace,
		RUNNER_TEMP: temp,
		ANSIBLE_REQUIREMENTS: "requirements.txt",
		ANSIBLE_TEST_PLAYBOOK: "playbook.yml",
	};
	const core = {
		setOutput: (key, value) => {
			outputs[key] = value;
		},
	};
	return { root, workspace, temp, outputs, env, core };
}

describe("ansible/test", () => {
	it("playbook tests keep the consumer's exact Ansible pin and explicit test target", async (t) => {
		// Arrange
		const f = fixture(t);

		// Act
		new AnsibleInputs(f.core, f.env).prepare();

		// Assert
		assert.equal(f.outputs.mode, "playbook");
		assert.equal(f.outputs["python-version-file"], "");
		assert.equal(f.outputs["target-python-version"], "");
		assert.equal(f.outputs["sanity-image"], "");
		assert.equal(f.outputs["ansible-core-ref"], "v2.99.1");
		assert.equal(
			fs.readFileSync(f.outputs.constraint, "utf8"),
			"ansible-core==2.99.1\n",
		);
		assert.equal(f.outputs["test-playbook"], `${f.workspace}/playbook.yml`);
		assert.equal(path.dirname(f.outputs["report-directory"]), f.temp);
	});

	it("controller selection validates the consumer's Python version file", (t) => {
		// Arrange
		const f = fixture(t);
		fs.writeFileSync(path.join(f.workspace, ".python-version"), "3.99.1\n");

		// Act
		new AnsibleInputs(f.core, {
			...f.env,
			ANSIBLE_PYTHON_VERSION_FILE: ".python-version",
		}).prepare();

		// Assert
		assert.equal(
			f.outputs["python-version-file"],
			path.join(f.workspace, ".python-version"),
		);
	});

	it("collection inputs select a single checked-out source with Galaxy metadata", async (t) => {
		// Arrange
		const f = fixture(t);
		const collection = "ansible_collections/example/smoke";
		fs.mkdirSync(path.join(f.workspace, collection), { recursive: true });
		fs.writeFileSync(
			path.join(f.workspace, collection, "galaxy.yml"),
			"namespace: example\nname: smoke\n",
		);

		// Act
		new AnsibleInputs(f.core, {
			...f.env,
			ANSIBLE_TEST_PLAYBOOK: "",
			ANSIBLE_COLLECTION: collection,
			ANSIBLE_TARGET_PYTHON_VERSION: "3.99",
			ANSIBLE_SANITY_IMAGE: "example.invalid/ansible-test:v99",
		}).prepare();

		// Assert
		assert.equal(f.outputs.mode, "sanity");
		assert.equal(f.outputs["collection-root"], collection);
		assert.equal(f.outputs["target-python-version"], "3.99");
		assert.equal(f.outputs["sanity-image"], "example.invalid/ansible-test:v99");
	});

	it("ambiguous selections, missing targets, non-pinned versions and escaping paths fail", async (t) => {
		// Arrange
		const f = fixture(t);
		fs.writeFileSync(
			path.join(f.workspace, "galaxy.yml"),
			"namespace: example\nname: smoke\n",
		);
		fs.symlinkSync(f.temp, path.join(f.workspace, "outside"));
		fs.writeFileSync(
			path.join(f.workspace, "floating.txt"),
			"ansible-core>=2.99\n",
		);
		for (const inputs of [
			{ ANSIBLE_TEST_PLAYBOOK: "" },
			{ ANSIBLE_COLLECTION: "." },
			{ ANSIBLE_TEST_PLAYBOOK: "missing.yml" },
			{ ANSIBLE_PYTHON_VERSION_FILE: "missing" },
			{ ANSIBLE_PYTHON_VERSION_FILE: "outside" },
			{
				ANSIBLE_TEST_PLAYBOOK: "",
				ANSIBLE_COLLECTION: ".",
				ANSIBLE_PYTHON_VERSION_FILE: "playbook.yml",
			},
			{ ANSIBLE_TEST_PLAYBOOK: "outside" },
			{ ANSIBLE_TEST_PLAYBOOK: "../temp" },
			{ ANSIBLE_REQUIREMENTS: "floating.txt" },
			{ ANSIBLE_TARGET_PYTHON_VERSION: "3.99" },
			{ ANSIBLE_SANITY_IMAGE: "example.invalid/ansible-test:v99" },
			{
				ANSIBLE_TEST_PLAYBOOK: "",
				ANSIBLE_COLLECTION: ".",
				ANSIBLE_SANITY_IMAGE: "example.invalid/ansible-test:v99",
			},
			{
				ANSIBLE_TEST_PLAYBOOK: "",
				ANSIBLE_COLLECTION: ".",
				ANSIBLE_TARGET_PYTHON_VERSION: "3.99; false",
			},
		]) {
			// Act
			const prepare = () =>
				new AnsibleInputs(f.core, { ...f.env, ...inputs }).prepare();

			// Assert
			assert.throws(prepare, JSON.stringify(inputs));
		}
	});

	it("native reports are retained verbatim even when the upstream action has failed", async (t) => {
		// Arrange
		const f = fixture(t);
		new AnsibleInputs(f.core, f.env).prepare();
		const source = path.join(f.workspace, "collection/tests/output/junit");
		fs.mkdirSync(source, { recursive: true });
		const junit =
			'<testsuite tests="1" failures="1"><testcase name="sanity"><failure message="Synthetic invalid module"/></testcase></testsuite>';
		fs.writeFileSync(path.join(source, "sanity.xml"), junit);
		fs.mkdirSync(path.join(source, "nested.xml"));
		fs.writeFileSync(path.join(source, "nested.xml", "ignored.xml"), junit);
		fs.symlinkSync("sanity.xml", path.join(source, "redirect.xml"));

		// Act
		await new AnsibleReports(f.core, {
			...f.env,
			ANSIBLE_COLLECTION_ROOT: "collection",
			ANSIBLE_REPORT_DIRECTORY: f.outputs["report-directory"],
		}).collect();

		// Assert
		assert.equal(fs.readFileSync(f.outputs["report-files"], "utf8"), junit);
	});

	it("missing reports and redirected report directories cannot be reported as success", async (t) => {
		// Arrange
		const f = fixture(t);
		new AnsibleInputs(f.core, f.env).prepare();
		const env = {
			...f.env,
			ANSIBLE_REPORT_DIRECTORY: f.outputs["report-directory"],
		};

		// Act
		const collectMissing = () => new AnsibleReports(f.core, env).collect();

		// Assert
		await assert.rejects(collectMissing, /no reports/);

		// Arrange
		fs.mkdirSync(path.join(f.workspace, "collection/tests/output"), {
			recursive: true,
		});
		fs.symlinkSync(
			f.temp,
			path.join(f.workspace, "collection/tests/output/junit"),
		);

		// Act
		const collectRedirected = () =>
			new AnsibleReports(f.core, {
				...env,
				ANSIBLE_COLLECTION_ROOT: "collection",
			}).collect();

		// Assert
		await assert.rejects(collectRedirected, /symbolic links/);
		assert.equal(f.outputs["report-files"], undefined);
	});
});
