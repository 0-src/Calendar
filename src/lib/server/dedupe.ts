import { createHash } from 'node:crypto';
import { isNotNull } from 'drizzle-orm';
import { db } from './db';
import { transactions } from './db/schema';
import { normalizeDescription } from '$lib/shared/text';

export function fingerprintFromFitid(accountId: number, fitid: string): string {
	return createHash('sha256').update(`${accountId}:fitid:${fitid}`).digest('hex');
}

export function fingerprintFromFields(
	accountId: number,
	date: string,
	amount: number,
	description: string
): string {
	return createHash('sha256')
		.update(`${accountId}:${date}:${amount.toFixed(2)}:${normalizeDescription(description)}`)
		.digest('hex');
}

export async function getExistingFingerprints(): Promise<Set<string>> {
	const rows = await db
		.select({ fingerprint: transactions.dedupeFingerprint })
		.from(transactions)
		.where(isNotNull(transactions.dedupeFingerprint));
	return new Set(rows.map((r) => r.fingerprint as string));
}
