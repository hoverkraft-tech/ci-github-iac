const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { suite, test } = require("node:test");
const { stageNativeReports } = require("../../../_internal/native-reports.cjs");

suite("native report staging", () => {
	test("preserves bytes and rejects private files, symlinks and reused destinations", (t) => {
		// Arrange
		const root = fs.mkdtempSync(path.join(os.tmpdir(), "native-staging-"));
		t.after(() => fs.rmSync(root, { recursive: true, force: true }));
		const output = path.join(root, "output");
		fs.mkdirSync(output);
		const source = path.join(root, "result.xml");
		fs.writeFileSync(source, "<testsuite/>");
		const privateFile = path.join(root, "state.json");
		fs.writeFileSync(privateFile, "private");
		const link = path.join(root, "linked.xml");
		fs.symlinkSync(source, link);
		// Act
		const stage = (files) => () => stageNativeReports(files, output);
		// Assert
		assert.throws(stage([privateFile]), /Only regular native XML/);
		assert.throws(stage([link]), /Only regular native XML/);
		// Act
		stage([source])();
		// Assert
		assert.deepEqual(
			fs.readFileSync(path.join(output, "result.xml")),
			fs.readFileSync(source),
		);
		assert.throws(stage([source]), /empty directory/);
	});
});
