import { fail } from '@sveltejs/kit';
import {
	bulkDeleteTransactions,
	bulkUpdateAccount,
	bulkUpdateCategory,
	createTransaction,
	deleteTransaction,
	getCategorySuggestion,
	getCategoryRecommendations,
	getTransactionsList,
	restoreTransactions,
	setAccountsById,
	setCategoriesById,
	updateTransaction,
	type RestorableTransaction,
	type TransactionInput
} from '$lib/server/repo/transactions';
import { createCategory, getCategories } from '$lib/server/repo/categories';
import { createCategoryGroup, getCategoryGroups } from '$lib/server/repo/categoryGroups';
import { getAccounts } from '$lib/server/repo/accounts';
import { skipOccurrence } from '$lib/server/repo/recurringSkips';
import type { Actions, PageServerLoad } from './$types';

const PAGE_SIZE = 50;

export const load: PageServerLoad = async ({ url }) => {
	const search = url.searchParams.get('search') ?? '';
	const categoryParam = url.searchParams.get('category');
	const accountParam = url.searchParams.get('account');
	const startDate = url.searchParams.get('from') ?? '';
	const endDate = url.searchParams.get('to') ?? '';
	const page = Math.max(1, Number(url.searchParams.get('page') ?? '1') || 1);

	const categoryId: number | 'uncategorized' | undefined =
		categoryParam === 'uncategorized'
			? 'uncategorized'
			: categoryParam
				? Number(categoryParam)
				: undefined;

	const [{ rows, total }, categories, groups, accounts, recommendations] = await Promise.all([
		getTransactionsList(
			{
				search: search || undefined,
				categoryId,
				accountId: accountParam ? Number(accountParam) : undefined,
				startDate: startDate || undefined,
				endDate: endDate || undefined
			},
			PAGE_SIZE,
			(page - 1) * PAGE_SIZE
		),
		getCategories(),
		getCategoryGroups(),
		getAccounts(),
		getCategoryRecommendations()
	]);

	return {
		transactions: rows,
		total,
		page,
		pageSize: PAGE_SIZE,
		filters: {
			search,
			category: categoryParam ?? '',
			account: accountParam ?? '',
			startDate,
			endDate
		},
		categories,
		groups,
		accounts,
		recommendations
	};
};

function parseTransactionForm(form: FormData): { error: string } | { value: TransactionInput } {
	const date = String(form.get('date') ?? '');
	const kind = String(form.get('kind') ?? 'expense');
	const rawAmount = Number(form.get('amount'));
	const description = String(form.get('description') ?? '').trim();
	const categoryIdRaw = String(form.get('categoryId') ?? '');
	const accountIdRaw = String(form.get('accountId') ?? '');
	const notesRaw = String(form.get('notes') ?? '').trim();
	const recurringSeriesIdRaw = String(form.get('recurringSeriesId') ?? '');

	if (!date) return { error: 'Date is required' };
	if (!description) return { error: 'Description is required' };
	if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
		return { error: 'Amount must be a positive number' };
	}

	const amount = kind === 'income' ? Math.abs(rawAmount) : -Math.abs(rawAmount);

	return {
		value: {
			date,
			amount,
			description,
			categoryId: categoryIdRaw ? Number(categoryIdRaw) : null,
			accountId: accountIdRaw ? Number(accountIdRaw) : null,
			notes: notesRaw || null,
			recurringSeriesId: recurringSeriesIdRaw ? Number(recurringSeriesIdRaw) : null
		}
	};
}

function parseIds(raw: string): number[] {
	return raw
		.split(',')
		.map((s) => Number(s))
		.filter((n) => Number.isInteger(n));
}

export const actions: Actions = {
	createCategoryGroup: async ({ request }) => {
		const form = await request.formData();
		const name = String(form.get('name') ?? '').trim();
		const icon = String(form.get('icon') ?? 'Layers3');
		const color = String(form.get('color') ?? '#6b7280');
		if (!name) return fail(400, { error: 'Group name is required' });
		const id = await createCategoryGroup({ name, icon, color });
		return { id, name, icon, color };
	},
	createCategory: async ({ request }) => {
		const form = await request.formData();
		const name = String(form.get('name') ?? '').trim();
		const icon = String(form.get('icon') ?? 'CircleDashed');
		const color = String(form.get('color') ?? '#6b7280');
		const kind = String(form.get('kind') ?? 'expense');
		const groupIdRaw = String(form.get('groupId') ?? '');
		if (!name) return fail(400, { error: 'Category name is required' });
		if (kind !== 'income' && kind !== 'expense') {
			return fail(400, { error: 'Invalid category type' });
		}
		const groupId = groupIdRaw ? Number(groupIdRaw) : null;
		const id = await createCategory({ name, icon, color, kind, groupId });
		const group =
			groupId == null ? null : (await getCategoryGroups()).find((item) => item.id === groupId);
		return {
			id,
			name,
			icon,
			color,
			kind,
			groupId,
			groupName: group?.name ?? null,
			groupIcon: group?.icon ?? null,
			groupColor: group?.color ?? null,
			isSystem: false
		};
	},
	create: async ({ request }) => {
		const form = await request.formData();
		const parsed = parseTransactionForm(form);
		if ('error' in parsed) return fail(400, { error: parsed.error });
		const id = await createTransaction(parsed.value);
		const suggestion = await getCategorySuggestion(
			parsed.value.description,
			parsed.value.amount,
			id,
			parsed.value.categoryId
		);
		return { success: true, suggestion };
	},
	update: async ({ request }) => {
		const form = await request.formData();
		const id = Number(form.get('id'));
		if (!Number.isInteger(id)) return fail(400, { error: 'Invalid transaction id' });
		const parsed = parseTransactionForm(form);
		if ('error' in parsed) return fail(400, { error: parsed.error });
		if (form.get('detachRecurring') != null) parsed.value.recurringSeriesId = null;
		const update = await updateTransaction(id, parsed.value);
		if (update.detachedSeriesId != null) {
			await skipOccurrence(update.detachedSeriesId, update.occurrenceDate);
		}
		const suggestion = await getCategorySuggestion(
			parsed.value.description,
			parsed.value.amount,
			id,
			parsed.value.categoryId
		);
		return { success: true, suggestion };
	},
	delete: async ({ request }) => {
		const form = await request.formData();
		const id = Number(form.get('id'));
		if (!Number.isInteger(id)) return fail(400, { error: 'Invalid transaction id' });
		await deleteTransaction(id);
		return { success: true };
	},
	applySimilarCategory: async ({ request }) => {
		const form = await request.formData();
		const categoryId = Number(form.get('categoryId'));
		if (!Number.isInteger(categoryId)) return fail(400, { error: 'Invalid category' });
		await bulkUpdateCategory(parseIds(String(form.get('ids') ?? '')), categoryId);
		return { success: true };
	},
	bulkDelete: async ({ request }) => {
		const form = await request.formData();
		const ids = parseIds(String(form.get('ids') ?? ''));
		if (ids.length === 0) return fail(400, { error: 'No transactions selected' });
		await bulkDeleteTransactions(ids);
		return { success: true };
	},
	bulkRecategorize: async ({ request }) => {
		const form = await request.formData();
		const ids = parseIds(String(form.get('ids') ?? ''));
		const categoryIdRaw = String(form.get('categoryId') ?? '');
		if (ids.length === 0) return fail(400, { error: 'No transactions selected' });
		const categoryId = categoryIdRaw ? Number(categoryIdRaw) : null;
		await bulkUpdateCategory(ids, categoryId);
		const description = String(form.get('description') ?? '');
		const amount = Number(form.get('amount'));
		const suggestion =
			ids.length === 1 && description && Number.isFinite(amount)
				? await getCategorySuggestion(description, amount, ids[0], categoryId)
				: null;
		return { success: true, suggestion };
	},
	bulkReassignAccount: async ({ request }) => {
		const form = await request.formData();
		const ids = parseIds(String(form.get('ids') ?? ''));
		const accountIdRaw = String(form.get('accountId') ?? '');
		if (ids.length === 0) return fail(400, { error: 'No transactions selected' });
		const accountId = accountIdRaw ? Number(accountIdRaw) : null;
		if (accountId != null) {
			const accounts = await getAccounts();
			if (!Number.isInteger(accountId) || !accounts.some((account) => account.id === accountId)) {
				return fail(400, { error: 'Choose a valid account' });
			}
		}
		await bulkUpdateAccount(ids, accountId);
		return { success: true };
	},
	bulkRestore: async ({ request }) => {
		const form = await request.formData();
		let rows: RestorableTransaction[];
		try {
			rows = JSON.parse(String(form.get('rowsJson') ?? ''));
		} catch {
			return fail(400, { error: 'Nothing to restore' });
		}
		await restoreTransactions(rows);
		return { success: true };
	},
	restoreCategories: async ({ request }) => {
		const form = await request.formData();
		let pairs: { id: number; categoryId: number | null }[];
		try {
			pairs = JSON.parse(String(form.get('pairsJson') ?? ''));
		} catch {
			return fail(400, { error: 'Nothing to restore' });
		}
		await setCategoriesById(pairs);
		return { success: true };
	},
	restoreAccounts: async ({ request }) => {
		const form = await request.formData();
		let pairs: { id: number; accountId: number | null }[];
		try {
			pairs = JSON.parse(String(form.get('pairsJson') ?? ''));
		} catch {
			return fail(400, { error: 'Nothing to restore' });
		}
		await setAccountsById(pairs);
		return { success: true };
	}
};
