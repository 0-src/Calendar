import { desc, eq, sql } from 'drizzle-orm';
import { db } from '../db';
import { accounts, categories, categoryGroups, recurringSeries } from '../db/schema';

export interface RecurringSeriesRow {
	id: number;
	name: string;
	displayIcon: string | null;
	displayColor: string | null;
	amount: number;
	categoryId: number | null;
	categoryName: string | null;
	categoryIcon: string | null;
	categoryColor: string | null;
	groupId: number | null;
	groupName: string | null;
	groupIcon: string | null;
	groupColor: string | null;
	accountId: number | null;
	accountName: string | null;
	cadence: 'weekly' | 'biweekly' | 'monthly' | 'custom_days';
	intervalDays: number | null;
	dayOfMonth: number | null;
	startDate: string;
	endDate: string | null;
	isActive: boolean;
	notes: string | null;
}

export async function getRecurringSeries(): Promise<RecurringSeriesRow[]> {
	return db
		.select({
			id: recurringSeries.id,
			name: recurringSeries.name,
			displayIcon: recurringSeries.displayIcon,
			displayColor: recurringSeries.displayColor,
			amount: recurringSeries.amount,
			categoryId: recurringSeries.categoryId,
			categoryName: categories.name,
			categoryIcon: categories.icon,
			categoryColor: categories.color,
			groupId: categoryGroups.id,
			groupName: categoryGroups.name,
			groupIcon: categoryGroups.icon,
			groupColor: categoryGroups.color,
			accountId: recurringSeries.accountId,
			accountName: accounts.name,
			cadence: recurringSeries.cadence,
			intervalDays: recurringSeries.intervalDays,
			dayOfMonth: recurringSeries.dayOfMonth,
			startDate: recurringSeries.startDate,
			endDate: recurringSeries.endDate,
			isActive: recurringSeries.isActive,
			notes: recurringSeries.notes
		})
		.from(recurringSeries)
		.leftJoin(categories, eq(recurringSeries.categoryId, categories.id))
		.leftJoin(categoryGroups, eq(categories.groupId, categoryGroups.id))
		.leftJoin(accounts, eq(recurringSeries.accountId, accounts.id))
		.orderBy(desc(recurringSeries.isActive), recurringSeries.name);
}

export interface ActiveRecurringSeries {
	id: number;
	name: string;
	displayIcon: string | null;
	displayColor: string | null;
	amount: number;
	categoryId: number | null;
	categoryName: string | null;
	categoryIcon: string | null;
	categoryColor: string | null;
	groupId: number | null;
	groupName: string | null;
	groupIcon: string | null;
	groupColor: string | null;
	accountId: number | null;
	cadence: 'weekly' | 'biweekly' | 'monthly' | 'custom_days';
	intervalDays: number | null;
	dayOfMonth: number | null;
	startDate: string;
	endDate: string | null;
	isActive: boolean;
}

export async function getActiveRecurringSeries(): Promise<ActiveRecurringSeries[]> {
	return db
		.select({
			id: recurringSeries.id,
			name: recurringSeries.name,
			displayIcon: recurringSeries.displayIcon,
			displayColor: recurringSeries.displayColor,
			amount: recurringSeries.amount,
			categoryId: recurringSeries.categoryId,
			categoryName: categories.name,
			categoryIcon: categories.icon,
			categoryColor: categories.color,
			groupId: categoryGroups.id,
			groupName: categoryGroups.name,
			groupIcon: categoryGroups.icon,
			groupColor: categoryGroups.color,
			accountId: recurringSeries.accountId,
			cadence: recurringSeries.cadence,
			intervalDays: recurringSeries.intervalDays,
			dayOfMonth: recurringSeries.dayOfMonth,
			startDate: recurringSeries.startDate,
			endDate: recurringSeries.endDate,
			isActive: recurringSeries.isActive
		})
		.from(recurringSeries)
		.leftJoin(categories, eq(recurringSeries.categoryId, categories.id))
		.leftJoin(categoryGroups, eq(categories.groupId, categoryGroups.id))
		.where(eq(recurringSeries.isActive, true));
}

export interface RecurringSeriesInput {
	name: string;
	displayIcon: string | null;
	displayColor: string | null;
	amount: number;
	categoryId: number | null;
	accountId: number | null;
	cadence: 'weekly' | 'biweekly' | 'monthly' | 'custom_days';
	intervalDays: number | null;
	dayOfMonth: number | null;
	startDate: string;
	endDate: string | null;
	isActive: boolean;
	notes: string | null;
}

export async function createRecurringSeries(input: RecurringSeriesInput): Promise<number> {
	const [row] = await db.insert(recurringSeries).values(input).returning().all();
	return row.id;
}

export async function updateRecurringSeries(
	id: number,
	input: RecurringSeriesInput
): Promise<void> {
	await db
		.update(recurringSeries)
		.set({ ...input, updatedAt: sql`(datetime('now'))` })
		.where(eq(recurringSeries.id, id));
}

export async function deleteRecurringSeries(id: number): Promise<void> {
	await db.delete(recurringSeries).where(eq(recurringSeries.id, id));
}
