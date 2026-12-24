const fs = require("node:fs");
const path = require("node:path");

class AnsibleInputs {
	constructor(core, env) {
		this.core = core;
		this.env = env;
		this.workspace = fs.realpathSync(env.GITHUB_WORKSPACE);
	}

	checkoutPath(value, directory = false) {
		const resolved = fs.realpathSync(path.resolve(this.workspace, value));
		const relative = path.relative(this.workspace, resolved);
		if (
			relative.startsWith("..") ||
			path.isAbsolute(relative) ||
			!/^[\w./-]+$/.test(resolved)
		) {
			throw new Error(
				"Inputs must stay inside the checkout and use paths without spaces or shell metacharacters.",
			);
		}
		const stat = fs.statSync(resolved);
		if (directory ? !stat.isDirectory() : !stat.isFile() || stat.size === 0) {
			throw new Error(
				`${value} must be a ${directory ? "directory" : "nonempty file"}.`,
			);
		}
		return resolved;
	}

	prepare() {
		const playbook = this.env.ANSIBLE_TEST_PLAYBOOK?.trim();
		const collection = this.env.ANSIBLE_COLLECTION?.trim();
		const targetPython = this.env.ANSIBLE_TARGET_PYTHON_VERSION?.trim() || "";
		const sanityImage = this.env.ANSIBLE_SANITY_IMAGE?.trim() || "";
		if (sanityImage && (!collection || !targetPython)) {
			throw new Error(
				"sanity-image requires a collection and target-python-version.",
			);
		}
		this.core.setOutput("sanity-image", sanityImage);
		if (targetPython && (!collection || !/^3\.[0-9]+$/.test(targetPython))) {
			throw new Error(
				"target-python-version requires a collection and a Python 3 major.minor version.",
			);
		}
		this.core.setOutput("target-python-version", targetPython);
		if ([playbook, collection].filter(Boolean).length !== 1) {
			throw new Error(
				"Provide exactly one test-playbook or collection. Use a matrix for multiple targets.",
			);
		}
		if (collection && this.env.ANSIBLE_PYTHON_VERSION_FILE) {
			throw new Error(
				"python-version-file applies to test-playbook only; collection sanity owns its runtime.",
			);
		}
		const requirements = this.checkoutPath(this.env.ANSIBLE_REQUIREMENTS);
		const pins = [
			...fs
				.readFileSync(requirements, "utf8")
				.matchAll(/^ansible-core==([0-9]+\.[0-9]+\.[0-9]+)\s*(?:#.*)?$/gm),
		];
		if (pins.length !== 1)
			throw new Error(
				"ansible-requirements must contain one exact stable ansible-core==X.Y.Z pin.",
			);
		const playbookPath = playbook ? this.checkoutPath(playbook) : "";
		this.core.setOutput("test-playbook", playbookPath);
		const collectionRoot = collection
			? this.checkoutPath(collection, true)
			: "";
		this.core.setOutput(
			"target",
			path.relative(this.workspace, playbookPath || collectionRoot) || ".",
		);
		if (collectionRoot)
			this.checkoutPath(path.join(collectionRoot, "galaxy.yml"));
		const optionalFiles = {
			config: this.env.ANSIBLE_CONFIG_FILE,
			"python-version-file": this.env.ANSIBLE_PYTHON_VERSION_FILE,
			galaxy: this.env.ANSIBLE_GALAXY_REQUIREMENTS,
		};
		for (const [name, value] of Object.entries(optionalFiles)) {
			this.core.setOutput(name, value ? this.checkoutPath(value) : "");
		}
		const reports = fs.mkdtempSync(
			path.join(this.env.RUNNER_TEMP, "ansible-reports-"),
		);
		const constraint = path.join(reports, "constraints.txt");
		fs.writeFileSync(constraint, `ansible-core==${pins[0][1]}\n`);
		this.core.setOutput("constraint", constraint);
		this.core.setOutput("ansible-core-ref", `v${pins[0][1]}`);
		this.core.setOutput("mode", collection ? "sanity" : "playbook");
		this.core.setOutput("collection", collectionRoot);
		this.core.setOutput(
			"collection-root",
			collectionRoot ? path.relative(this.workspace, collectionRoot) : "",
		);
		this.core.setOutput("report-directory", reports);
		this.core.setOutput("id", path.basename(reports));
	}
}

module.exports = { AnsibleInputs };
