import { fail } from '@sveltejs/kit';
import { getCategoryGroups } from '$lib/server/repo/categoryGroups';
import {
	createBudget,
	deleteBudget,
	getBudgets,
	setBudgetActive,
	updateBudget,
	type BudgetCadence,
	type BudgetInput
} from '$lib/server/repo/budgets';
import type { Actions, PageServerLoad } from './$types';

const CADENCES: BudgetCadence[] = ['weekly', 'biweekly', 'monthly'];

export const load: PageServerLoad = async () => {
	const [budgets, groups] = await Promise.all([getBudgets(), getCategoryGroups()]);
	return { budgets, groups };
};

function parseBudget(form: FormData): { error: string } | { value: BudgetInput } {
	const groupId = Number(form.get('groupId'));
	const amount = Number(form.get('amount'));
	const cadence = String(form.get('cadence') ?? '') as BudgetCadence;
	const name = String(form.get('name') ?? '').trim() || null;

	if (!Number.isFinite(amount) || amount <= 0) return { error: 'Enter a budget greater than zero' };
	if (!CADENCES.includes(cadence)) return { error: 'Choose a valid budget period' };
	if (!Number.isInteger(groupId)) return { error: 'Choose a category group' };

	return {
		value: {
			name,
			amount,
			cadence,
			categoryId: null,
			groupId,
			isActive: String(form.get('isActive') ?? '1') === '1'
		}
	};
}

export const actions: Actions = {
	create: async ({ request }) => {
		const parsed = parseBudget(await request.formData());
		if ('error' in parsed) return fail(400, { error: parsed.error });
		await createBudget(parsed.value);
		return { success: true };
	},
	update: async ({ request }) => {
		const form = await request.formData();
		const id = Number(form.get('id'));
		if (!Number.isInteger(id)) return fail(400, { error: 'Invalid budget' });
		const parsed = parseBudget(form);
		if ('error' in parsed) return fail(400, { error: parsed.error });
		await updateBudget(id, parsed.value);
		return { success: true };
	},
	toggle: async ({ request }) => {
		const form = await request.formData();
		const id = Number(form.get('id'));
		if (!Number.isInteger(id)) return fail(400, { error: 'Invalid budget' });
		await setBudgetActive(id, String(form.get('isActive')) === '1');
		return { success: true };
	},
	delete: async ({ request }) => {
		const id = Number((await request.formData()).get('id'));
		if (!Number.isInteger(id)) return fail(400, { error: 'Invalid budget' });
		await deleteBudget(id);
		return { success: true };
	}
};
