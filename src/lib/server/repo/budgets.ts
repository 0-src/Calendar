import { desc, eq, sql } from 'drizzle-orm';
import { db } from '../db';
import { budgets, categories, categoryGroups, transactions } from '../db/schema';

export type BudgetCadence = 'weekly' | 'biweekly' | 'monthly';

export interface BudgetInput {
	name: string | null;
	amount: number;
	cadence: BudgetCadence;
	categoryId: number | null;
	groupId: number | null;
	isActive: boolean;
}

export interface BudgetRow extends BudgetInput {
	id: number;
	categoryName: string | null;
	categoryIcon: string | null;
	categoryColor: string | null;
	groupName: string | null;
	groupIcon: string | null;
	groupColor: string | null;
}

export async function getBudgets(): Promise<BudgetRow[]> {
	return db
		.select({
			id: budgets.id,
			name: budgets.name,
			amount: budgets.amount,
			cadence: budgets.cadence,
			categoryId: budgets.categoryId,
			groupId: budgets.groupId,
			isActive: budgets.isActive,
			categoryName: categories.name,
			categoryIcon: categories.icon,
			categoryColor: categories.color,
			groupName: categoryGroups.name,
			groupIcon: categoryGroups.icon,
			groupColor: categoryGroups.color
		})
		.from(budgets)
		.leftJoin(categories, eq(budgets.categoryId, categories.id))
		.leftJoin(categoryGroups, eq(budgets.groupId, categoryGroups.id))
		.orderBy(desc(budgets.isActive), desc(budgets.id));
}

export async function createBudget(input: BudgetInput): Promise<void> {
	await db.insert(budgets).values(input);
}

export async function updateBudget(id: number, input: BudgetInput): Promise<void> {
	await db
		.update(budgets)
		.set({ ...input, updatedAt: sql`datetime('now')` })
		.where(eq(budgets.id, id));
}

export async function deleteBudget(id: number): Promise<void> {
	await db.delete(budgets).where(eq(budgets.id, id));
}

export async function setBudgetActive(id: number, isActive: boolean): Promise<void> {
	await db
		.update(budgets)
		.set({ isActive, updatedAt: sql`datetime('now')` })
		.where(eq(budgets.id, id));
}

export async function getBudgetSpending(rangeStart: string, rangeEnd: string) {
	return db
		.select({
			date: transactions.date,
			amount: transactions.amount,
			categoryId: transactions.categoryId,
			groupId: categories.groupId
		})
		.from(transactions)
		.leftJoin(categories, eq(transactions.categoryId, categories.id))
		.where(
			sql`${transactions.date} >= ${rangeStart} and ${transactions.date} <= ${rangeEnd} and ${transactions.amount} < 0`
		);
}
