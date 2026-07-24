import { asc, eq, sql } from 'drizzle-orm';
import { db } from '../db';
import { categoryGroups } from '../db/schema';

export interface CategoryGroupRow {
	id: number;
	name: string;
	icon: string;
	color: string;
	sortOrder: number;
}

export async function getCategoryGroups(): Promise<CategoryGroupRow[]> {
	return db.select().from(categoryGroups).orderBy(asc(categoryGroups.sortOrder));
}

export interface CategoryGroupInput {
	name: string;
	icon: string;
	color: string;
}

export async function createCategoryGroup(input: CategoryGroupInput): Promise<number> {
	const [{ maxOrder } = { maxOrder: -1 }] = await db
		.select({ maxOrder: sql<number>`coalesce(max(${categoryGroups.sortOrder}), -1)` })
		.from(categoryGroups);
	const [created] = await db
		.insert(categoryGroups)
		.values({ ...input, sortOrder: maxOrder + 1 })
		.returning({ id: categoryGroups.id })
		.all();
	return created.id;
}

export async function updateCategoryGroup(id: number, input: CategoryGroupInput): Promise<void> {
	await db.update(categoryGroups).set(input).where(eq(categoryGroups.id, id));
}

export async function deleteCategoryGroup(id: number): Promise<void> {
	await db.delete(categoryGroups).where(eq(categoryGroups.id, id));
}

export async function moveCategoryGroup(id: number, direction: 'up' | 'down'): Promise<void> {
	const groups = await getCategoryGroups();
	const index = groups.findIndex((g) => g.id === id);
	if (index === -1) return;
	const swapIndex = direction === 'up' ? index - 1 : index + 1;
	if (swapIndex < 0 || swapIndex >= groups.length) return;

	const current = groups[index];
	const swap = groups[swapIndex];
	await db
		.update(categoryGroups)
		.set({ sortOrder: swap.sortOrder })
		.where(eq(categoryGroups.id, current.id));
	await db
		.update(categoryGroups)
		.set({ sortOrder: current.sortOrder })
		.where(eq(categoryGroups.id, swap.id));
}
