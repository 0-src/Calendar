import { error, fail } from '@sveltejs/kit';
import { getMonthGrid } from '$lib/shared/calendarGrid';
import {
	isOccurrenceSuppressed,
	projectOccurrences,
	type ProjectedOccurrence
} from '$lib/shared/recurrence';
import {
	bulkUpdateCategory,
	createTransaction,
	deleteTransaction,
	getCategorySuggestion,
	getTransactionsInRange,
	updateTransaction,
	type TransactionInput
} from '$lib/server/repo/transactions';
import { createCategory, getCategories } from '$lib/server/repo/categories';
import { createCategoryGroup, getCategoryGroups } from '$lib/server/repo/categoryGroups';
import { getAccounts } from '$lib/server/repo/accounts';
import { getActiveRecurringSeries } from '$lib/server/repo/recurringSeries';
import { getSkippedOccurrences, skipOccurrence } from '$lib/server/repo/recurringSkips';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, parent }) => {
	const now = new Date();
	const year = params.year ? Number(params.year) : now.getFullYear();
	const month = params.month ? Number(params.month) : now.getMonth() + 1;

	if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
		error(400, 'Invalid calendar date');
	}

	const settings = await parent();
	const grid = getMonthGrid(year, month, settings.weekStartDay);
	const [txns, categories, groups, accounts, activeSeries, skips] = await Promise.all([
		getTransactionsInRange(grid.gridStart, grid.gridEnd),
		getCategories(),
		getCategoryGroups(),
		getAccounts(),
		getActiveRecurringSeries(),
		getSkippedOccurrences(grid.gridStart, grid.gridEnd)
	]);

	const skippedKeys = new Set(skips.map((s) => `${s.recurringSeriesId}:${s.occurrenceDate}`));

	const ghostsByDate = new Map<string, ProjectedOccurrence[]>();
	for (const s of activeSeries) {
		const occurrenceDates = projectOccurrences(s, grid.gridStart, grid.gridEnd);
		for (const date of occurrenceDates) {
			if (skippedKeys.has(`${s.id}:${date}`)) continue;
			if (isOccurrenceSuppressed(date, s.id, txns, s.cadence)) continue;
			const list = ghostsByDate.get(date) ?? [];
			list.push({
				seriesId: s.id,
				date,
				name: s.name,
				displayIcon: s.displayIcon,
				displayColor: s.displayColor,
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
			ghostsByDate.set(date, list);
		}
	}

	const byDate = new Map<string, typeof txns>();
	for (const t of txns) {
		const list = byDate.get(t.date) ?? [];
		list.push(t);
		byDate.set(t.date, list);
	}

	const days = grid.days.map((d) => ({
		...d,
		transactions: byDate.get(d.date) ?? [],
		ghosts: ghostsByDate.get(d.date) ?? []
	}));

	// Month summary: only transactions inside the actual month (the grid is
	// padded with adjacent-month days that shouldn't count).
	let monthIncome = 0;
	let monthExpense = 0;
	for (const t of txns) {
		if (t.date < grid.monthStart || t.date > grid.monthEnd) continue;
		if (t.amount >= 0) monthIncome += t.amount;
		else monthExpense += t.amount;
	}
	let upcomingTotal = 0;
	let upcomingCount = 0;
	for (const [date, ghosts] of ghostsByDate) {
		if (date < grid.monthStart || date > grid.monthEnd) continue;
		for (const g of ghosts) {
			upcomingTotal += g.amount;
			upcomingCount++;
		}
	}

	return {
		year: grid.year,
		month: grid.month,
		weekStartDay: settings.weekStartDay,
		prev: grid.prev,
		next: grid.next,
		days,
		categories,
		groups,
		accounts,
		monthSummary: {
			income: monthIncome,
			expense: monthExpense,
			net: monthIncome + monthExpense,
			upcomingTotal,
			upcomingCount
		}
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

		// Confirming a ghost occurrence: mark the originally-projected date as
		// skipped too, so a stray ghost doesn't linger there if the user saved
		// the actual charge under a different date.
		const originalProjectedDate = String(form.get('originalProjectedDate') ?? '');
		if (originalProjectedDate && parsed.value.recurringSeriesId != null) {
			await skipOccurrence(parsed.value.recurringSeriesId, originalProjectedDate);
		}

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
		const idsRaw = String(form.get('ids') ?? '');
		if (!Number.isInteger(categoryId)) return fail(400, { error: 'Invalid category' });
		const ids = idsRaw
			.split(',')
			.map((s) => Number(s))
			.filter((n) => Number.isInteger(n));
		await bulkUpdateCategory(ids, categoryId);
		return { success: true };
	},
	skipOccurrence: async ({ request }) => {
		const form = await request.formData();
		const seriesId = Number(form.get('seriesId'));
		const date = String(form.get('date') ?? '');
		if (!Number.isInteger(seriesId) || !date) {
			return fail(400, { error: 'Invalid occurrence' });
		}
		await skipOccurrence(seriesId, date);
		return { success: true };
	}
};
