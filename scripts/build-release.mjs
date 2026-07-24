import { spawnSync } from 'node:child_process';
import process from 'node:process';

const requested = process.argv[2];
const platforms = {
	linux: {
		host: 'linux',
		bundles: 'deb,appimage',
		output: 'src-tauri/target/release/bundle'
	},
	windows: {
		host: 'win32',
		bundles: 'nsis',
		output: 'src-tauri\\target\\release\\bundle\\nsis'
	}
};
const release = platforms[requested];

if (!release) throw new Error('Choose either "linux" or "windows".');
if (process.platform !== release.host) {
	throw new Error(
		`${requested} releases must be built on ${requested}. Use a local ${requested} installation or VM so native dependencies are packaged correctly.`
	);
}

for (const command of [
	['npm', ['run', 'audit:public']],
	['npm', ['run', 'check']],
	['npm', ['run', 'lint']],
	['npm', ['test']],
	['npm', ['run', 'tauri', 'build', '--', '--bundles', release.bundles]]
]) {
	const result = spawnSync(command[0], command[1], {
		stdio: 'inherit',
		shell: process.platform === 'win32'
	});
	if (result.status !== 0) process.exit(result.status ?? 1);
}

console.log(`Release complete. Artifacts are in ${release.output}.`);
