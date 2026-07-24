import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import { db } from '../db';
import { categories, categoryGroups } from '../db/schema';

export interface CategoryOption {
	id: number;
	name: string;
	icon: string;
	color: string;
	kind: 'income' | 'expense';
	groupId: number | null;
	groupName: string | null;
	groupIcon: string | null;
	groupColor: string | null;
	isSystem: boolean;
}

export async function getCategories(): Promise<CategoryOption[]> {
	return db
		.select({
			id: categories.id,
			name: categories.name,
			icon: categories.icon,
			color: categories.color,
			kind: categories.kind,
			groupId: categories.groupId,
			groupName: categoryGroups.name,
			groupIcon: categoryGroups.icon,
			groupColor: categoryGroups.color,
			isSystem: categories.isSystem
		})
		.from(categories)
		.leftJoin(categoryGroups, eq(categories.groupId, categoryGroups.id))
		.where(eq(categories.isArchived, false))
		.orderBy(asc(categoryGroups.sortOrder), asc(categories.sortOrder));
}

export async function getCategoryById(id: number): Promise<CategoryOption | null> {
	const rows = await db
		.select({
			id: categories.id,
			name: categories.name,
			icon: categories.icon,
			color: categories.color,
			kind: categories.kind,
			groupId: categories.groupId,
			groupName: categoryGroups.name,
			groupIcon: categoryGroups.icon,
			groupColor: categoryGroups.color,
			isSystem: categories.isSystem
		})
		.from(categories)
		.leftJoin(categoryGroups, eq(categories.groupId, categoryGroups.id))
		.where(eq(categories.id, id))
		.limit(1);
	return rows[0] ?? null;
}

export interface CategoryInput {
	name: string;
	icon: string;
	color: string;
	kind: 'income' | 'expense';
	groupId: number | null;
}

export async function createCategory(input: CategoryInput): Promise<number> {
	const groupFilter =
		input.groupId == null ? isNull(categories.groupId) : eq(categories.groupId, input.groupId);
	const [{ maxOrder } = { maxOrder: -1 }] = await db
		.select({ maxOrder: sql<number>`coalesce(max(${categories.sortOrder}), -1)` })
		.from(categories)
		.where(groupFilter);
	const [created] = await db
		.insert(categories)
		.values({ ...input, sortOrder: maxOrder + 1 })
		.returning({ id: categories.id })
		.all();
	return created.id;
}

export async function updateCategory(id: number, input: CategoryInput): Promise<void> {
	await db.update(categories).set(input).where(eq(categories.id, id));
}

export async function deleteCategory(id: number): Promise<void> {
	await db.delete(categories).where(and(eq(categories.id, id), eq(categories.isSystem, false)));
}

export async function moveCategory(id: number, direction: 'up' | 'down'): Promise<void> {
	const target = await db.select().from(categories).where(eq(categories.id, id));
	if (target.length === 0) return;
	const groupFilter =
		target[0].groupId == null
			? isNull(categories.groupId)
			: eq(categories.groupId, target[0].groupId);

	const siblings = await db
		.select()
		.from(categories)
		.where(groupFilter)
		.orderBy(asc(categories.sortOrder));

	const index = siblings.findIndex((c) => c.id === id);
	if (index === -1) return;
	const swapIndex = direction === 'up' ? index - 1 : index + 1;
	if (swapIndex < 0 || swapIndex >= siblings.length) return;

	const current = siblings[index];
	const swap = siblings[swapIndex];
	await db
		.update(categories)
		.set({ sortOrder: swap.sortOrder })
		.where(eq(categories.id, current.id));
	await db
		.update(categories)
		.set({ sortOrder: current.sortOrder })
		.where(eq(categories.id, swap.id));
}
