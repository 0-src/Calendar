import { eq, sql } from 'drizzle-orm';
import { db } from '../db';
import { recurrenceCandidateFeedback } from '../db/schema';
import type { RecurrenceCandidate } from '$lib/shared/recurrenceDetection';

export async function getRecurrenceCandidateFeedback(): Promise<
	Map<string, 'accepted' | 'rejected'>
> {
	const rows = await db.select().from(recurrenceCandidateFeedback);
	return new Map(rows.map((row) => [row.candidateKey, row.status]));
}

export async function saveRecurrenceCandidateFeedback(
	candidate: RecurrenceCandidate,
	status: 'accepted' | 'rejected'
): Promise<void> {
	await db
		.insert(recurrenceCandidateFeedback)
		.values({
			candidateKey: candidate.key,
			status,
			snapshotJson: JSON.stringify(candidate)
		})
		.onConflictDoUpdate({
			target: recurrenceCandidateFeedback.candidateKey,
			set: {
				status,
				snapshotJson: JSON.stringify(candidate),
				updatedAt: sql`(datetime('now'))`
			}
		});
}

export async function clearRejectedRecurrenceCandidates(): Promise<void> {
	await db
		.delete(recurrenceCandidateFeedback)
		.where(eq(recurrenceCandidateFeedback.status, 'rejected'));
}
