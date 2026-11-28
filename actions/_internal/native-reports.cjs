const fs = require("node:fs");
const path = require("node:path");

// Copy only verified native files into the recorder's fresh private directory.
// Runtime environments, VM state and raw command logs are never staged.
function stageNativeReports(files, destination) {
	const root = fs.realpathSync(destination);
	if (!fs.statSync(root).isDirectory() || fs.readdirSync(root).length)
		throw new Error("Native report destination must be an empty directory.");
	for (const source of [...new Set(files)]) {
		const info = fs.lstatSync(source);
		if (
			!info.isFile() ||
			fs.realpathSync(source) !== source ||
			!source.endsWith(".xml") ||
			info.size > 20 * 1024 * 1024
		)
			throw new Error(
				"Only regular native XML reports up to 20 MiB may be retained.",
			);
		fs.copyFileSync(
			source,
			path.join(root, path.basename(source)),
			fs.constants.COPYFILE_EXCL,
		);
	}
}
module.exports = { stageNativeReports };
