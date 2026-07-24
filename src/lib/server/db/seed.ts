import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');

const client = new Database(process.env.DATABASE_URL);
const db = drizzle(client, { schema });

function today(): string {
	return new Date().toISOString().slice(0, 10);
}

async function seed() {
	const existingSettings = await db.select().from(schema.settings);
	if (existingSettings.length === 0) {
		await db.insert(schema.settings).values([
			{ key: 'currency', value: 'USD' },
			{ key: 'pay_period_anchor_date', value: today() },
			{ key: 'week_start_day', value: '0' }
		]);
		console.log('Seeded settings');
	}

	console.log('Initialization complete. Categories and groups were left blank.');
}

seed()
	.then(() => client.close())
	.catch((err) => {
		console.error(err);
		client.close();
		process.exit(1);
	});
