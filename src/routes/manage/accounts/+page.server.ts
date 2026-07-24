import { fail } from '@sveltejs/kit';
import {
	createAccount,
	deleteAccount,
	getAccounts,
	updateAccount,
	type AccountInput
} from '$lib/server/repo/accounts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const accounts = await getAccounts();
	return { accounts };
};

const ACCOUNT_TYPES = ['checking', 'savings', 'credit', 'cash', 'other'] as const;

function parseAccountForm(form: FormData): { error: string } | { value: AccountInput } {
	const name = String(form.get('name') ?? '').trim();
	const type = String(form.get('type') ?? '');
	const institution = String(form.get('institution') ?? '').trim();
	const color = String(form.get('color') ?? '').trim();

	if (!name) return { error: 'Name is required' };
	if (!ACCOUNT_TYPES.includes(type as (typeof ACCOUNT_TYPES)[number])) {
		return { error: 'Invalid account type' };
	}

	return {
		value: {
			name,
			type: type as AccountInput['type'],
			institution: institution || null,
			color: color || null
		}
	};
}

export const actions: Actions = {
	createAccount: async ({ request }) => {
		const parsed = parseAccountForm(await request.formData());
		if ('error' in parsed) return fail(400, { error: parsed.error });
		await createAccount(parsed.value);
		return { success: true };
	},
	updateAccount: async ({ request }) => {
		const form = await request.formData();
		const id = Number(form.get('id'));
		if (!Number.isInteger(id)) return fail(400, { error: 'Invalid account' });
		const parsed = parseAccountForm(form);
		if ('error' in parsed) return fail(400, { error: parsed.error });
		await updateAccount(id, parsed.value);
		return { success: true };
	},
	deleteAccount: async ({ request }) => {
		const form = await request.formData();
		const id = Number(form.get('id'));
		if (!Number.isInteger(id)) return fail(400, { error: 'Invalid account' });
		await deleteAccount(id);
		return { success: true };
	}
};
