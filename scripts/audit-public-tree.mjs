import { readFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const paths = (
	await new Promise((resolve) => {
		let input = '';
		process.stdin.setEncoding('utf8');
		process.stdin.on('data', (chunk) => (input += chunk));
		process.stdin.on('end', () => resolve(input));
	})
)
	.split('\0')
	.filter(Boolean);

const forbiddenFiles = [
	/(^|\/)\.env($|\.)/i,
	/\.(db|sqlite|sqlite3)(-.+)?$/i,
	/\.(csv|ofx|qfx|qbo)$/i,
	/^(data|exports?|samples?|fixtures?)\/.+/i
];
const secretPatterns = [
	/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
	/\bgh[opusr]_[A-Za-z0-9_]{30,}\b/,
	/\bgithub_pat_[A-Za-z0-9_]{30,}\b/,
	/\bAKIA[0-9A-Z]{16}\b/
];
const allowedEnvironmentFiles = new Set(['.env.example', '.env.test']);
const failures = [];

for (const file of paths) {
	if (!allowedEnvironmentFiles.has(file) && forbiddenFiles.some((pattern) => pattern.test(file))) {
		failures.push(`${file}: sensitive data file type must not be tracked`);
		continue;
	}

	const extension = path.extname(file).toLowerCase();
	if (['.png', '.ico', '.icns', '.lock'].includes(extension)) continue;

	try {
		const contents = await readFile(file, 'utf8');
		for (const pattern of secretPatterns) {
			if (pattern.test(contents)) failures.push(`${file}: resembles a credential or private key`);
		}
	} catch {
		// Binary and platform-generated files are handled by the filename rules.
	}
}

if (failures.length) {
	console.error(`Public-tree audit failed:\n${failures.map((item) => `- ${item}`).join('\n')}`);
	process.exit(1);
}

console.log(`Public-tree audit passed for ${paths.length} tracked files.`);
