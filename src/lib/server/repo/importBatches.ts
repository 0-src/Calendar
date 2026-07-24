import { and, desc, eq, isNotNull } from 'drizzle-orm';
import { db } from '../db';
import { accounts, importBatches, transactions } from '../db/schema';
import type { CsvColumnMapping, ParsedImportRow } from '../importParsing';

export interface ImportBatchRow {
	id: number;
	filename: string;
	fileType: 'csv' | 'ofx';
	accountId: number | null;
	accountName: string | null;
	importedAt: string;
	rowCount: number;
}

export async function getImportBatches(): Promise<ImportBatchRow[]> {
	return db
		.select({
			id: importBatches.id,
			filename: importBatches.filename,
			fileType: importBatches.fileType,
			accountId: importBatches.accountId,
			accountName: accounts.name,
			importedAt: importBatches.importedAt,
			rowCount: importBatches.rowCount
		})
		.from(importBatches)
		.leftJoin(accounts, eq(importBatches.accountId, accounts.id))
		.orderBy(desc(importBatches.importedAt));
}

export interface CommitImportInput {
	filename: string;
	fileType: 'csv' | 'ofx';
	accountId: number;
	rows: ParsedImportRow[];
	columnMappingJson?: string | null;
}

export function commitImport(input: CommitImportInput): { batchId: number; count: number } {
	return db.transaction((tx) => {
		const [batch] = tx
			.insert(importBatches)
			.values({
				filename: input.filename,
				fileType: input.fileType,
				accountId: input.accountId,
				rowCount: input.rows.length,
				columnMappingJson: input.columnMappingJson ?? null
			})
			.returning()
			.all();

		if (input.rows.length > 0) {
			tx.insert(transactions)
				.values(
					input.rows.map((r) => ({
						date: r.date,
						amount: r.amount,
						description: r.description,
						originalDescription: r.description,
						accountId: input.accountId,
						categoryId: null,
						recurringSeriesId: null,
						notes: null,
						source: 'import' as const,
						importBatchId: batch.id,
						dedupeFingerprint: r.fingerprint
					}))
				)
				.run();
		}

		return { batchId: batch.id, count: input.rows.length };
	});
}

export async function deleteImportBatch(id: number): Promise<void> {
	await db.delete(transactions).where(eq(transactions.importBatchId, id));
	await db.delete(importBatches).where(eq(importBatches.id, id));
}

/** Most recently saved CSV column mapping for an account, if any. */
export async function getSavedMapping(accountId: number): Promise<CsvColumnMapping | null> {
	const rows = await db
		.select({ columnMappingJson: importBatches.columnMappingJson })
		.from(importBatches)
		.where(and(eq(importBatches.accountId, accountId), isNotNull(importBatches.columnMappingJson)))
		.orderBy(desc(importBatches.importedAt))
		.limit(1);
	if (rows.length === 0 || !rows[0].columnMappingJson) return null;
	try {
		return JSON.parse(rows[0].columnMappingJson) as CsvColumnMapping;
	} catch {
		return null;
	}
}
