import { fail } from '@sveltejs/kit';
import {
	createCategoryGroup,
	deleteCategoryGroup,
	getCategoryGroups,
	moveCategoryGroup,
	updateCategoryGroup,
	type CategoryGroupInput
} from '$lib/server/repo/categoryGroups';
import {
	createCategory,
	deleteCategory,
	getCategories,
	moveCategory,
	updateCategory,
	type CategoryInput
} from '$lib/server/repo/categories';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const [groups, categories] = await Promise.all([getCategoryGroups(), getCategories()]);
	return { groups, categories };
};

function parseDirection(form: FormData): 'up' | 'down' | null {
	const direction = String(form.get('direction') ?? '');
	return direction === 'up' || direction === 'down' ? direction : null;
}

function parseGroupForm(form: FormData): { error: string } | { value: CategoryGroupInput } {
	const name = String(form.get('name') ?? '').trim();
	const icon = String(form.get('icon') ?? '').trim();
	const color = String(form.get('color') ?? '').trim();
	if (!name) return { error: 'Group name is required' };
	if (!icon || !color) return { error: 'Choose an icon and color' };
	return { value: { name, icon, color } };
}

function parseCategoryForm(form: FormData): { error: string } | { value: CategoryInput } {
	const name = String(form.get('name') ?? '').trim();
	const icon = String(form.get('icon') ?? '').trim();
	const color = String(form.get('color') ?? '').trim();
	const kind = String(form.get('kind') ?? 'expense');
	const groupIdRaw = String(form.get('groupId') ?? '');

	if (!name) return { error: 'Name is required' };
	if (!icon) return { error: 'Icon is required' };
	if (!color) return { error: 'Color is required' };
	if (kind !== 'expense' && kind !== 'income') return { error: 'Invalid kind' };

	return {
		value: {
			name,
			icon,
			color,
			kind,
			groupId: groupIdRaw ? Number(groupIdRaw) : null
		}
	};
}

export const actions: Actions = {
	createGroup: async ({ request }) => {
		const parsed = parseGroupForm(await request.formData());
		if ('error' in parsed) return fail(400, { error: parsed.error });
		await createCategoryGroup(parsed.value);
		return { success: true };
	},
	updateGroup: async ({ request }) => {
		const form = await request.formData();
		const id = Number(form.get('id'));
		if (!Number.isInteger(id)) return fail(400, { error: 'Invalid group' });
		const parsed = parseGroupForm(form);
		if ('error' in parsed) return fail(400, { error: parsed.error });
		await updateCategoryGroup(id, parsed.value);
		return { success: true };
	},
	deleteGroup: async ({ request }) => {
		const form = await request.formData();
		const id = Number(form.get('id'));
		if (!Number.isInteger(id)) return fail(400, { error: 'Invalid group' });
		await deleteCategoryGroup(id);
		return { success: true };
	},
	moveGroup: async ({ request }) => {
		const form = await request.formData();
		const id = Number(form.get('id'));
		const direction = parseDirection(form);
		if (!Number.isInteger(id) || !direction) return fail(400, { error: 'Invalid request' });
		await moveCategoryGroup(id, direction);
		return { success: true };
	},
	createCategory: async ({ request }) => {
		const parsed = parseCategoryForm(await request.formData());
		if ('error' in parsed) return fail(400, { error: parsed.error });
		await createCategory(parsed.value);
		return { success: true };
	},
	updateCategory: async ({ request }) => {
		const form = await request.formData();
		const id = Number(form.get('id'));
		if (!Number.isInteger(id)) return fail(400, { error: 'Invalid category' });
		const parsed = parseCategoryForm(form);
		if ('error' in parsed) return fail(400, { error: parsed.error });
		await updateCategory(id, parsed.value);
		return { success: true };
	},
	deleteCategory: async ({ request }) => {
		const form = await request.formData();
		const id = Number(form.get('id'));
		if (!Number.isInteger(id)) return fail(400, { error: 'Invalid category' });
		await deleteCategory(id);
		return { success: true };
	},
	moveCategory: async ({ request }) => {
		const form = await request.formData();
		const id = Number(form.get('id'));
		const direction = parseDirection(form);
		if (!Number.isInteger(id) || !direction) return fail(400, { error: 'Invalid request' });
		await moveCategory(id, direction);
		return { success: true };
	}
};
