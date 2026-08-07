import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import * as schema from './schema';
import { env } from '$env/dynamic/private';
import { APP_VERSION } from '../appInfo';

// Packaged builds receive an app-data path from Tauri. A fresh source checkout
// uses a local database so development and release validation do not require a
// private .env file.
const databaseUrl = env.DATABASE_URL || 'local.db';
const client = new Database(databaseUrl);

type ValueRow = { value: string };

const hasTable = (name: string) =>
	client.prepare("select 1 from sqlite_master where type = 'table' and name = ?").get(name) != null;

// The stable Tauri identifier keeps calendar.db in the same app-data folder
// across installer upgrades. Before a new app version runs migrations against
// an existing database, keep a SQLite-consistent copy beside it as a recovery
// point. Fresh installations have no user tables and do not need a backup.
let upgradeBackup: { path: string; fromVersion: string; createdAt: string } | null = null;
if (databaseUrl !== ':memory:' && hasTable('transactions')) {
	const storedVersion = hasTable('settings')
		? (
				client.prepare('select value from settings where key = ?').get('app_version') as
					ValueRow | undefined
			)?.value
		: undefined;
	if (storedVersion !== APP_VERSION) {
		const databasePath = resolve(databaseUrl);
		const backupDirectory = join(dirname(databasePath), 'backups');
		const extension = extname(databasePath) || '.db';
		const databaseName = basename(databasePath, extname(databasePath));
		const fromVersion = storedVersion ?? 'legacy';
		const safeVersion = fromVersion.replace(/[^a-zA-Z0-9._-]/g, '_');
		const createdAt = new Date().toISOString();
		const backupPath = join(
			backupDirectory,
			`${databaseName}-v${safeVersion}-${createdAt.replace(/[:.]/g, '-')}${extension}`
		);
		mkdirSync(backupDirectory, { recursive: true });
		await client.backup(backupPath);
		upgradeBackup = { path: backupPath, fromVersion, createdAt };
	}
}

export const db = drizzle(client, { schema });

// Tauri points packaged applications at their bundled migrations. In a source
// checkout, the repository's migration directory initializes the local database.
migrate(db, { migrationsFolder: env.MIGRATIONS_DIR || 'drizzle' });

const saveInternalSetting = client.prepare(
	'insert into settings (key, value) values (?, ?) on conflict(key) do update set value = excluded.value'
);
saveInternalSetting.run('app_version', APP_VERSION);
if (upgradeBackup) {
	saveInternalSetting.run('last_upgrade_backup_path', upgradeBackup.path);
	saveInternalSetting.run('last_upgrade_backup_at', upgradeBackup.createdAt);
	saveInternalSetting.run('last_upgrade_from_version', upgradeBackup.fromVersion);
}
