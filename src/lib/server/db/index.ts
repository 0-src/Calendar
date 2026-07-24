import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import Database from 'better-sqlite3';
import * as schema from './schema';
import { env } from '$env/dynamic/private';

// Packaged builds receive an app-data path from Tauri. A fresh source checkout
// uses a local database so development and release validation do not require a
// private .env file.
const client = new Database(env.DATABASE_URL || 'local.db');

export const db = drizzle(client, { schema });

// Tauri points packaged applications at their bundled migrations. In a source
// checkout, the repository's migration directory initializes the local database.
migrate(db, { migrationsFolder: env.MIGRATIONS_DIR || 'drizzle' });
