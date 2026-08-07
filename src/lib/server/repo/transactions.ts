import { and, desc, eq, gte, inArray, like, lte, sql, isNull } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import { db } from '../db';
import { accounts, categories, categoryGroups, recurringSeries, transactions } from '../db/schema';
import { getCategoryById } from './categories';
import {
	findSimilarTransactionMatches,
	recommendationGroupKey,
	transactionSimilarity,
	type TransactionSimilarityMatch
} from '$lib/shared/transactionSimilarity';
import { detachedRecurringSeriesId } from '$lib/shared/transactionEditing';

const recurringCategories = alias(categories, 'recurring_categories');
const recurringCategoryGroups = alias(categoryGroups, 'recurring_category_groups');

export interface TransactionWithCategory {
	id: number;
	date: string;
	amount: number;
	description: string;
	originalDescription: string | null;
	merchant: string | null;
	notes: string | null;
	source: 'manual' | 'import';
	accountId: number | null;
	recurringSeriesId: number | null;
	recurringSeriesName?: string | null;
	recurringDisplayIcon?: string | null;
	recurringDisplayColor?: string | null;
	category: {
		id: number;
		name: string;
		icon: string;
		color: string;
		group: { id: number; name: string; icon: string; color: string } | null;
	} | null;
}

export async function getTransactionsInRange(
	startDate: string,
	endDate: string
): Promise<TransactionWithCategory[]> {
	const rows = await db
		.select({
			id: transactions.id,
			date: transactions.date,
			amount: transactions.amount,
			description: transactions.description,
			originalDescription: transactions.originalDescription,
			merchant: transactions.merchant,
			notes: transactions.notes,
			source: transactions.source,
			accountId: transactions.accountId,
			recurringSeriesId: transactions.recurringSeriesId,
			recurringSeriesName: recurringSeries.name,
			recurringDisplayIcon: recurringSeries.displayIcon,
			recurringDisplayColor: recurringSeries.displayColor,
			categoryId: categories.id,
			categoryName: categories.name,
			categoryIcon: categories.icon,
			categoryColor: categories.color,
			groupId: categoryGroups.id,
			groupName: categoryGroups.name,
			groupIcon: categoryGroups.icon,
			groupColor: categoryGroups.color,
			recurringCategoryId: recurringCategories.id,
			recurringCategoryName: recurringCategories.name,
			recurringCategoryIcon: recurringCategories.icon,
			recurringCategoryColor: recurringCategories.color,
			recurringGroupId: recurringCategoryGroups.id,
			recurringGroupName: recurringCategoryGroups.name,
			recurringGroupIcon: recurringCategoryGroups.icon,
			recurringGroupColor: recurringCategoryGroups.color
		})
		.from(transactions)
		.leftJoin(categories, eq(transactions.categoryId, categories.id))
		.leftJoin(categoryGroups, eq(categories.groupId, categoryGroups.id))
		.leftJoin(recurringSeries, eq(transactions.recurringSeriesId, recurringSeries.id))
		.leftJoin(recurringCategories, eq(recurringSeries.categoryId, recurringCategories.id))
		.leftJoin(recurringCategoryGroups, eq(recurringCategories.groupId, recurringCategoryGroups.id))
		.where(and(gte(transactions.date, startDate), lte(transactions.date, endDate)))
		.orderBy(transactions.date);

	return rows.map((r) => ({
		id: r.id,
		date: r.date,
		amount: r.amount,
		description: r.description,
		originalDescription: r.originalDescription,
		merchant: r.merchant,
		notes: r.notes,
		source: r.source,
		accountId: r.accountId,
		recurringSeriesId: r.recurringSeriesId,
		recurringSeriesName: r.recurringSeriesName,
		recurringDisplayIcon: r.recurringDisplayIcon,
		recurringDisplayColor: r.recurringDisplayColor,
		category:
			(r.categoryId ?? r.recurringCategoryId) != null
				? {
						id: (r.categoryId ?? r.recurringCategoryId)!,
						name: (r.categoryName ?? r.recurringCategoryName)!,
						icon: (r.categoryIcon ?? r.recurringCategoryIcon)!,
						color: (r.categoryColor ?? r.recurringCategoryColor)!,
						group:
							(r.groupId ?? r.recurringGroupId) != null
								? {
										id: (r.groupId ?? r.recurringGroupId)!,
										name: (r.groupName ?? r.recurringGroupName)!,
										icon: (r.groupIcon ?? r.recurringGroupIcon)!,
										color: (r.groupColor ?? r.recurringGroupColor)!
									}
								: null
					}
				: null
	}));
}

export interface TransactionInput {
	date: string;
	amount: number;
	description: string;
	categoryId: number | null;
	accountId: number | null;
	notes: string | null;
	recurringSeriesId: number | null;
}

export async function createTransaction(input: TransactionInput): Promise<number> {
	const [row] = await db
		.insert(transactions)
		.values({ ...input, source: 'manual' })
		.returning()
		.all();
	return row.id;
}

export async function updateTransaction(
	id: number,
	input: TransactionInput
): Promise<{ detachedSeriesId: number | null; occurrenceDate: string }> {
	const [current] = await db
		.select({
			date: transactions.date,
			description: transactions.description,
			originalDescription: transactions.originalDescription,
			recurringSeriesId: transactions.recurringSeriesId
		})
		.from(transactions)
		.where(eq(transactions.id, id))
		.limit(1);
	if (!current) return { detachedSeriesId: null, occurrenceDate: input.date };
	const renamed = current.description !== input.description;
	const detachedSeriesId = detachedRecurringSeriesId(
		current.description,
		input.description,
		current.recurringSeriesId,
		input.recurringSeriesId
	);
	await db
		.update(transactions)
		.set({
			...input,
			originalDescription: current.originalDescription ?? current.description,
			recurringSeriesId: renamed ? null : input.recurringSeriesId,
			updatedAt: sql`(datetime('now'))`
		})
		.where(eq(transactions.id, id));
	return { detachedSeriesId, occurrenceDate: current.date };
}

export async function deleteTransaction(id: number): Promise<void> {
	await db.delete(transactions).where(eq(transactions.id, id));
}

export interface TransactionListRow extends TransactionWithCategory {
	accountName: string | null;
	importBatchId: number | null;
	dedupeFingerprint: string | null;
}

export interface TransactionListFilters {
	search?: string;
	categoryId?: number | 'uncategorized';
	accountId?: number;
	startDate?: string;
	endDate?: string;
}

function buildFilterConditions(filters: TransactionListFilters) {
	const conditions = [];
	if (filters.search) {
		conditions.push(
			like(sql`lower(${transactions.description})`, `%${filters.search.toLowerCase()}%`)
		);
	}
	if (filters.categoryId === 'uncategorized') {
		conditions.push(and(isNull(transactions.categoryId), isNull(recurringSeries.categoryId)));
	} else if (typeof filters.categoryId === 'number') {
		conditions.push(
			eq(
				sql<number>`coalesce(${transactions.categoryId}, ${recurringSeries.categoryId})`,
				filters.categoryId
			)
		);
	}
	if (filters.accountId != null) {
		conditions.push(eq(transactions.accountId, filters.accountId));
	}
	if (filters.startDate) conditions.push(gte(transactions.date, filters.startDate));
	if (filters.endDate) conditions.push(lte(transactions.date, filters.endDate));
	return conditions;
}

export async function getTransactionsList(
	filters: TransactionListFilters,
	limit: number,
	offset: number
): Promise<{ rows: TransactionListRow[]; total: number }> {
	const conditions = buildFilterConditions(filters);
	const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

	const [rows, countResult] = await Promise.all([
		db
			.select({
				id: transactions.id,
				date: transactions.date,
				amount: transactions.amount,
				description: transactions.description,
				originalDescription: transactions.originalDescription,
				merchant: transactions.merchant,
				notes: transactions.notes,
				source: transactions.source,
				accountId: transactions.accountId,
				accountName: accounts.name,
				recurringSeriesId: transactions.recurringSeriesId,
				recurringSeriesName: recurringSeries.name,
				recurringDisplayIcon: recurringSeries.displayIcon,
				recurringDisplayColor: recurringSeries.displayColor,
				importBatchId: transactions.importBatchId,
				dedupeFingerprint: transactions.dedupeFingerprint,
				categoryId: categories.id,
				categoryName: categories.name,
				categoryIcon: categories.icon,
				categoryColor: categories.color,
				groupId: categoryGroups.id,
				groupName: categoryGroups.name,
				groupIcon: categoryGroups.icon,
				groupColor: categoryGroups.color,
				recurringCategoryId: recurringCategories.id,
				recurringCategoryName: recurringCategories.name,
				recurringCategoryIcon: recurringCategories.icon,
				recurringCategoryColor: recurringCategories.color,
				recurringGroupId: recurringCategoryGroups.id,
				recurringGroupName: recurringCategoryGroups.name,
				recurringGroupIcon: recurringCategoryGroups.icon,
				recurringGroupColor: recurringCategoryGroups.color
			})
			.from(transactions)
			.leftJoin(categories, eq(transactions.categoryId, categories.id))
			.leftJoin(categoryGroups, eq(categories.groupId, categoryGroups.id))
			.leftJoin(accounts, eq(transactions.accountId, accounts.id))
			.leftJoin(recurringSeries, eq(transactions.recurringSeriesId, recurringSeries.id))
			.leftJoin(recurringCategories, eq(recurringSeries.categoryId, recurringCategories.id))
			.leftJoin(
				recurringCategoryGroups,
				eq(recurringCategories.groupId, recurringCategoryGroups.id)
			)
			.where(whereClause)
			.orderBy(desc(transactions.date), desc(transactions.id))
			.limit(limit)
			.offset(offset),
		db
			.select({ count: sql<number>`count(*)` })
			.from(transactions)
			.leftJoin(recurringSeries, eq(transactions.recurringSeriesId, recurringSeries.id))
			.where(whereClause)
	]);

	return {
		rows: rows.map((r) => ({
			id: r.id,
			date: r.date,
			amount: r.amount,
			description: r.description,
			originalDescription: r.originalDescription,
			merchant: r.merchant,
			notes: r.notes,
			source: r.source,
			accountId: r.accountId,
			accountName: r.accountName,
			recurringSeriesId: r.recurringSeriesId,
			recurringSeriesName: r.recurringSeriesName,
			recurringDisplayIcon: r.recurringDisplayIcon,
			recurringDisplayColor: r.recurringDisplayColor,
			importBatchId: r.importBatchId,
			dedupeFingerprint: r.dedupeFingerprint,
			category:
				(r.categoryId ?? r.recurringCategoryId) != null
					? {
							id: (r.categoryId ?? r.recurringCategoryId)!,
							name: (r.categoryName ?? r.recurringCategoryName)!,
							icon: (r.categoryIcon ?? r.recurringCategoryIcon)!,
							color: (r.categoryColor ?? r.recurringCategoryColor)!,
							group:
								(r.groupId ?? r.recurringGroupId) != null
									? {
											id: (r.groupId ?? r.recurringGroupId)!,
											name: (r.groupName ?? r.recurringGroupName)!,
											icon: (r.groupIcon ?? r.recurringGroupIcon)!,
											color: (r.groupColor ?? r.recurringGroupColor)!
										}
									: null
						}
					: null
		})),
		total: countResult[0]?.count ?? 0
	};
}

export async function bulkUpdateCategory(ids: number[], categoryId: number | null): Promise<void> {
	if (ids.length === 0) return;
	await db
		.update(transactions)
		.set({ categoryId, updatedAt: sql`(datetime('now'))` })
		.where(inArray(transactions.id, ids));
}

export async function bulkUpdateAccount(ids: number[], accountId: number | null): Promise<void> {
	if (ids.length === 0) return;
	await db
		.update(transactions)
		.set({ accountId, updatedAt: sql`(datetime('now'))` })
		.where(inArray(transactions.id, ids));
}

export async function bulkDeleteTransactions(ids: number[]): Promise<void> {
	if (ids.length === 0) return;
	await db.delete(transactions).where(inArray(transactions.id, ids));
}

export interface RestorableTransaction {
	date: string;
	amount: number;
	description: string;
	originalDescription: string | null;
	merchant: string | null;
	notes: string | null;
	source: 'manual' | 'import';
	accountId: number | null;
	categoryId: number | null;
	recurringSeriesId: number | null;
	importBatchId: number | null;
	dedupeFingerprint: string | null;
}

/** Re-inserts previously deleted rows (new ids) — powers bulk-delete Undo. */
export async function restoreTransactions(rows: RestorableTransaction[]): Promise<void> {
	if (rows.length === 0) return;
	await db.insert(transactions).values(
		rows.map((r) => ({
			date: r.date,
			amount: r.amount,
			description: r.description,
			originalDescription: r.originalDescription,
			merchant: r.merchant,
			notes: r.notes,
			source: r.source,
			accountId: r.accountId,
			categoryId: r.categoryId,
			recurringSeriesId: r.recurringSeriesId,
			importBatchId: r.importBatchId,
			dedupeFingerprint: r.dedupeFingerprint
		}))
	);
}

/** Applies per-id category values — powers bulk-recategorize Undo. */
export async function setCategoriesById(
	pairs: { id: number; categoryId: number | null }[]
): Promise<void> {
	for (const { id, categoryId } of pairs) {
		await db
			.update(transactions)
			.set({ categoryId, updatedAt: sql`(datetime('now'))` })
			.where(eq(transactions.id, id));
	}
}

/** Applies per-id account values — powers bulk account reassignment Undo. */
export async function setAccountsById(
	pairs: { id: number; accountId: number | null }[]
): Promise<void> {
	for (const { id, accountId } of pairs) {
		await db
			.update(transactions)
			.set({ accountId, updatedAt: sql`(datetime('now'))` })
			.where(eq(transactions.id, id));
	}
}

export async function getTransactionsForRecurrenceDetection(): Promise<
	import('$lib/shared/recurrenceDetection').DetectionTransaction[]
> {
	return db
		.select({
			id: transactions.id,
			accountId: transactions.accountId,
			date: transactions.date,
			amount: transactions.amount,
			description: transactions.description,
			recurringSeriesId: transactions.recurringSeriesId
		})
		.from(transactions);
}

export async function linkTransactionsToRecurringSeries(
	ids: number[],
	seriesId: number
): Promise<void> {
	if (ids.length === 0) return;
	await db
		.update(transactions)
		.set({ recurringSeriesId: seriesId, updatedAt: sql`(datetime('now'))` })
		.where(inArray(transactions.id, ids));
}

export interface SimilarTransaction {
	id: number;
	categoryId: number | null;
	description: string;
	score: number;
	reason: string;
}

/**
 * Finds other transactions with the same normalized description as `description`,
 * excluding `excludeId` and any already matching `differentFromCategoryId` —
 * used to power the "apply this category to similar transactions?" prompt.
 */
export async function findSimilarTransactions(
	description: string,
	amount: number,
	excludeId: number,
	differentFromCategoryId: number | null
): Promise<SimilarTransaction[]> {
	const rows = await db
		.select({
			id: transactions.id,
			description: transactions.description,
			merchant: transactions.merchant,
			amount: transactions.amount,
			categoryId: transactions.categoryId
		})
		.from(transactions);

	const matches: TransactionSimilarityMatch[] = findSimilarTransactionMatches(
		{
			id: excludeId,
			description,
			merchant: null,
			amount,
			categoryId: differentFromCategoryId
		},
		rows,
		differentFromCategoryId
	);
	return matches;
}

export interface CategorySuggestion {
	categoryId: number;
	categoryName: string;
	ids: number[];
	examples: string[];
	confidence: 'high' | 'medium';
	reason: string;
}

export interface ProactiveCategoryRecommendation {
	key: string;
	transactionIds: number[];
	description: string;
	categoryId: number;
	categoryName: string;
	categoryIcon: string;
	categoryColor: string;
	groupName: string | null;
	score: number;
	matchedDescription: string;
}

export async function getCategoryRecommendations(
	limit = 6
): Promise<ProactiveCategoryRecommendation[]> {
	const rows = await db
		.select({
			id: transactions.id,
			description: transactions.description,
			merchant: transactions.merchant,
			amount: transactions.amount,
			categoryId: transactions.categoryId,
			categoryName: categories.name,
			categoryIcon: categories.icon,
			categoryColor: categories.color,
			groupName: categoryGroups.name,
			date: transactions.date
		})
		.from(transactions)
		.leftJoin(categories, eq(transactions.categoryId, categories.id))
		.leftJoin(categoryGroups, eq(categories.groupId, categoryGroups.id))
		.orderBy(desc(transactions.date), desc(transactions.id));

	const categorized = rows.filter((row) => row.categoryId != null);
	const individual = rows
		.filter((row) => row.categoryId == null)
		.map((target) => {
			const best = categorized
				.map((candidate) => ({
					candidate,
					score: transactionSimilarity(target, candidate)
				}))
				.sort((a, b) => b.score - a.score)[0];
			if (!best || best.score < 0.82 || best.candidate.categoryId == null) return null;
			return {
				key: '',
				transactionIds: [target.id],
				description: target.description,
				categoryId: best.candidate.categoryId,
				categoryName: best.candidate.categoryName!,
				categoryIcon: best.candidate.categoryIcon!,
				categoryColor: best.candidate.categoryColor!,
				groupName: best.candidate.groupName,
				score: best.score,
				matchedDescription: best.candidate.description
			};
		})
		.filter((item): item is ProactiveCategoryRecommendation => item != null);

	const grouped = new Map<string, ProactiveCategoryRecommendation>();
	for (const recommendation of individual) {
		const target = rows.find((row) => row.id === recommendation.transactionIds[0])!;
		const key = recommendationGroupKey(recommendation.categoryId, target);
		const existing = grouped.get(key);
		if (existing) {
			existing.transactionIds.push(...recommendation.transactionIds);
			existing.score = Math.min(existing.score, recommendation.score);
		} else {
			grouped.set(key, { ...recommendation, key });
		}
	}
	return [...grouped.values()].slice(0, limit);
}

/**
 * After a transaction is categorized, checks whether other transactions share
 * its description and don't already have that category — surfaced as a
 * "apply to N similar transactions?" prompt in the UI.
 */
export async function getCategorySuggestion(
	description: string,
	amount: number,
	excludeId: number,
	categoryId: number | null
): Promise<CategorySuggestion | null> {
	if (categoryId == null) return null;
	const category = await getCategoryById(categoryId);
	if (!category) return null;
	const similar = await findSimilarTransactions(description, amount, excludeId, categoryId);
	if (similar.length === 0) return null;
	return {
		categoryId,
		categoryName: category.name,
		ids: similar.map((s) => s.id),
		examples: [...new Set(similar.map((match) => match.description))].slice(0, 3),
		confidence: similar.every((match) => match.score >= 0.9) ? 'high' : 'medium',
		reason: similar.every((match) => match.reason === 'Same merchant')
			? 'same merchant'
			: 'similar merchant names'
	};
}
