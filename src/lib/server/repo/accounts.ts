import { asc, eq } from 'drizzle-orm';
import { db } from '../db';
import { accounts, settings } from '../db/schema';

export interface AccountOption {
	id: number;
	name: string;
	type: 'checking' | 'savings' | 'credit' | 'cash' | 'other';
	institution: string | null;
	color: string | null;
}

export async function getAccounts(): Promise<AccountOption[]> {
	return db
		.select({
			id: accounts.id,
			name: accounts.name,
			type: accounts.type,
			institution: accounts.institution,
			color: accounts.color
		})
		.from(accounts)
		.where(eq(accounts.isArchived, false))
		.orderBy(asc(accounts.name));
}

export interface AccountInput {
	name: string;
	type: 'checking' | 'savings' | 'credit' | 'cash' | 'other';
	institution: string | null;
	color: string | null;
}

export async function createAccount(input: AccountInput): Promise<void> {
	await db.insert(accounts).values(input);
}

export async function updateAccount(id: number, input: AccountInput): Promise<void> {
	await db.update(accounts).set(input).where(eq(accounts.id, id));
}

export async function deleteAccount(id: number): Promise<void> {
	await db.delete(settings).where(eq(settings.key, `import_profile:${id}`));
	await db.delete(accounts).where(eq(accounts.id, id));
}
