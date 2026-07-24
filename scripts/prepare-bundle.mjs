import { access, chmod, copyFile, cp, mkdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const root = path.resolve(import.meta.dirname, '..');
const releaseDir = path.join(root, '.release');
const binariesDir = path.join(root, 'src-tauri', 'binaries');
const runtimeModulesDir = path.join(releaseDir, 'node_modules');
const hostTriples = {
	'linux-x64': 'x86_64-unknown-linux-gnu',
	'win32-x64': 'x86_64-pc-windows-msvc'
};
const triple =
	process.env.TAURI_ENV_TARGET_TRIPLE ?? hostTriples[`${process.platform}-${process.arch}`];
if (!triple) {
	throw new Error(
		`Unsupported bundle host ${process.platform}-${process.arch}. Set TAURI_ENV_TARGET_TRIPLE explicitly.`
	);
}
const targetPlatform = triple.includes('windows')
	? 'win32'
	: triple.includes('linux')
		? 'linux'
		: null;
if (targetPlatform !== process.platform) {
	throw new Error(
		`Cannot prepare a ${triple} runtime on ${process.platform}. Build Windows releases on Windows and Linux releases on Linux.`
	);
}
const extension = triple.includes('windows') ? '.exe' : '';
const sidecarPath = path.join(binariesDir, `calendar-node-${triple}${extension}`);
const nodeBinary = process.env.CALENDAR_NODE_BINARY
	? path.resolve(process.env.CALENDAR_NODE_BINARY)
	: process.execPath;
const runtimePackages = ['better-sqlite3', 'bindings', 'file-uri-to-path'];

await rm(releaseDir, { recursive: true, force: true });
await mkdir(runtimeModulesDir, { recursive: true });
await mkdir(binariesDir, { recursive: true });

await copyFile(nodeBinary, sidecarPath);
if (!extension) await chmod(sidecarPath, 0o755);

const nodeLicenseCandidates = [
	path.join(path.dirname(nodeBinary), 'LICENSE'),
	path.join(path.dirname(nodeBinary), '..', 'LICENSE'),
	'/usr/share/doc/nodejs/copyright'
];
let copiedNodeLicense = false;
for (const candidate of nodeLicenseCandidates) {
	try {
		await access(candidate);
		await copyFile(candidate, path.join(releaseDir, 'NODE_LICENSE'));
		copiedNodeLicense = true;
		break;
	} catch {
		// Continue to the next installation layout.
	}
}
if (!copiedNodeLicense) {
	await writeFile(
		path.join(releaseDir, 'NODE_LICENSE'),
		'Node.js is distributed under the MIT license and additional dependency licenses. See https://github.com/nodejs/node/blob/main/LICENSE.\\n'
	);
}

for (const packageName of runtimePackages) {
	await cp(
		path.join(root, 'node_modules', packageName),
		path.join(runtimeModulesDir, packageName),
		{
			recursive: true
		}
	);
}

const nodeSize = (await stat(sidecarPath)).size;
if (nodeSize < 1_000_000) {
	throw new Error(
		`${nodeBinary} is a small system launcher, not a portable Node runtime. Set CALENDAR_NODE_BINARY to the executable from an official Node.js distribution.`
	);
}

console.log(`Prepared ${triple} runtime at ${path.relative(root, sidecarPath)}.`);
