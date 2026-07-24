import { and, eq, gte, lte } from 'drizzle-orm';
import { db } from './db';
import { accounts, transactions } from './db/schema';
import {
	bucketTransactions,
	categoryBreakdown,
	type BucketOptions,
	type Granularity,
	type PeriodTotal
} from '$lib/shared/statsBucketing';
import { getCategories, type CategoryOption } from './repo/categories';
import { getActiveRecurringSeries } from './repo/recurringSeries';
import { projectOccurrences, type ProjectedOccurrence } from '$lib/shared/recurrence';

export interface CategoryBreakdownRow {
	category: CategoryOption | null;
	income: number;
	expense: number;
}

export interface StatsResult {
	periods: PeriodTotal[];
	breakdown: CategoryBreakdownRow[];
	totalIncome: number;
	totalExpense: number;
	transactions: StatsTransaction[];
}

export interface StatsTransaction {
	id: number;
	date: string;
	amount: number;
	description: string;
	originalDescription: string | null;
	merchant: string | null;
	accountName: string | null;
	category: CategoryOption | null;
	recurringSeriesId: number | null;
}

export async function getStatsForRange(
	rangeStart: string,
	rangeEnd: string,
	granularity: Granularity,
	options: BucketOptions = {}
): Promise<StatsResult> {
	const [rows, categories] = await Promise.all([
		db
			.select({
				id: transactions.id,
				date: transactions.date,
				amount: transactions.amount,
				description: transactions.description,
				originalDescription: transactions.originalDescription,
				merchant: transactions.merchant,
				categoryId: transactions.categoryId,
				accountName: accounts.name,
				recurringSeriesId: transactions.recurringSeriesId
			})
			.from(transactions)
			.leftJoin(accounts, eq(transactions.accountId, accounts.id))
			.where(and(gte(transactions.date, rangeStart), lte(transactions.date, rangeEnd))),
		getCategories()
	]);

	const categoryMap = new Map(categories.map((c) => [c.id, c]));
	const periods = bucketTransactions(rows, rangeStart, rangeEnd, granularity, options);
	const breakdown = categoryBreakdown(rows)
		.map((b) => ({
			category: b.categoryId != null ? (categoryMap.get(b.categoryId) ?? null) : null,
			income: b.income,
			expense: b.expense
		}))
		.sort((a, b) => Math.abs(b.expense) - Math.abs(a.expense));

	const totalIncome = rows.reduce((sum, r) => (r.amount >= 0 ? sum + r.amount : sum), 0);
	const totalExpense = rows.reduce((sum, r) => (r.amount < 0 ? sum + r.amount : sum), 0);

	const transactionDetails = rows
		.map((row) => ({
			id: row.id,
			date: row.date,
			amount: row.amount,
			description: row.description,
			originalDescription: row.originalDescription,
			merchant: row.merchant,
			accountName: row.accountName,
			category: row.categoryId != null ? (categoryMap.get(row.categoryId) ?? null) : null,
			recurringSeriesId: row.recurringSeriesId
		}))
		.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);

	return {
		periods,
		breakdown,
		totalIncome,
		totalExpense,
		transactions: transactionDetails
	};
}

export async function getUpcomingRecurring(
	fromDate: string,
	days: number
): Promise<ProjectedOccurrence[]> {
	const toDate = new Date(fromDate);
	toDate.setDate(toDate.getDate() + days);
	const toDateStr = toDate.toISOString().slice(0, 10);

	const activeSeries = await getActiveRecurringSeries();
	const occurrences: ProjectedOccurrence[] = [];

	for (const s of activeSeries) {
		const dates = projectOccurrences(s, fromDate, toDateStr);
		for (const date of dates) {
			occurrences.push({
				seriesId: s.id,
				date,
				name: s.name,
				amount: s.amount,
				accountId: s.accountId,
				category:
					s.categoryId != null
						? {
								id: s.categoryId,
								name: s.categoryName!,
								icon: s.categoryIcon!,
								color: s.categoryColor!,
								group:
									s.groupId != null
										? {
												id: s.groupId,
												name: s.groupName!,
												icon: s.groupIcon!,
												color: s.groupColor!
											}
										: null
							}
						: null
			});
		}
	}

	return occurrences.sort((a, b) => a.date.localeCompare(b.date));
}
