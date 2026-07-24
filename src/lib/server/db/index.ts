import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import Database from 'better-sqlite3';
import * as schema from './schema';
import { env } from '$env/dynamic/private';

if (!env.DATABASE_URL) throw new Error('DATABASE_URL is not set');

const client = new Database(env.DATABASE_URL);

export const db = drizzle(client, { schema });

// Packaged applications point this at the bundled migration directory. Keeping
// it opt-in avoids changing the existing development workflow, where migrations
// are run explicitly with `npm run db:migrate`.
if (env.MIGRATIONS_DIR) {
	migrate(db, { migrationsFolder: env.MIGRATIONS_DIR });
}
