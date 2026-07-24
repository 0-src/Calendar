import { fail } from '@sveltejs/kit';
import {
	createRecurringSeries,
	deleteRecurringSeries,
	getRecurringSeries,
	updateRecurringSeries,
	type RecurringSeriesInput
} from '$lib/server/repo/recurringSeries';
import { getCategories } from '$lib/server/repo/categories';
import { getAccounts } from '$lib/server/repo/accounts';
import { getAllSkips, unskipOccurrence } from '$lib/server/repo/recurringSkips';
import {
	getTransactionsForRecurrenceDetection,
	linkTransactionsToRecurringSeries
} from '$lib/server/repo/transactions';
import { detectRecurrenceCandidates } from '$lib/shared/recurrenceDetection';
import {
	clearRejectedRecurrenceCandidates,
	getRecurrenceCandidateFeedback,
	saveRecurrenceCandidateFeedback
} from '$lib/server/repo/recurrenceCandidateFeedback';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const [series, categories, accounts, skips, transactions, feedback] = await Promise.all([
		getRecurringSeries(),
		getCategories(),
		getAccounts(),
		getAllSkips(),
		getTransactionsForRecurrenceDetection(),
		getRecurrenceCandidateFeedback()
	]);

	const candidates = detectRecurrenceCandidates(transactions).filter(
		(candidate) => feedback.get(candidate.key) !== 'rejected'
	);
	const rejectedCount = [...feedback.values()].filter((status) => status === 'rejected').length;

	return { series, categories, accounts, skips, candidates, rejectedCount };
};

const CADENCES = ['weekly', 'biweekly', 'monthly', 'custom_days'] as const;

function parseRecurringForm(form: FormData): { error: string } | { value: RecurringSeriesInput } {
	const name = String(form.get('name') ?? '').trim();
	const displayIconRaw = String(form.get('displayIcon') ?? '').trim();
	const displayColorRaw = String(form.get('displayColor') ?? '').trim();
	const kind = String(form.get('kind') ?? 'expense');
	const rawAmount = Number(form.get('amount'));
	const categoryIdRaw = String(form.get('categoryId') ?? '');
	const accountIdRaw = String(form.get('accountId') ?? '');
	const cadence = String(form.get('cadence') ?? '');
	const intervalDaysRaw = String(form.get('intervalDays') ?? '');
	const dayOfMonthRaw = String(form.get('dayOfMonth') ?? '');
	const startDate = String(form.get('startDate') ?? '');
	const endDateRaw = String(form.get('endDate') ?? '').trim();
	const isActive = form.get('isActive') != null;
	const notesRaw = String(form.get('notes') ?? '').trim();

	if (!name) return { error: 'Name is required' };
	if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
		return { error: 'Amount must be a positive number' };
	}
	if (!CADENCES.includes(cadence as (typeof CADENCES)[number])) {
		return { error: 'Invalid cadence' };
	}
	if (!startDate) return { error: 'Start date is required' };

	let intervalDays: number | null = null;
	if (cadence === 'custom_days') {
		intervalDays = Number(intervalDaysRaw);
		if (!Number.isInteger(intervalDays) || intervalDays < 1) {
			return { error: 'Enter a valid number of days' };
		}
	}

	let dayOfMonth: number | null = null;
	if (cadence === 'monthly') {
		dayOfMonth = Number(dayOfMonthRaw);
		if (!Number.isInteger(dayOfMonth) || dayOfMonth < 1 || dayOfMonth > 31) {
			return { error: 'Day of month must be between 1 and 31' };
		}
	}

	if (endDateRaw && endDateRaw < startDate) {
		return { error: 'End date must be after the start date' };
	}

	const amount = kind === 'income' ? Math.abs(rawAmount) : -Math.abs(rawAmount);

	return {
		value: {
			name,
			displayIcon: displayIconRaw || null,
			displayColor: displayColorRaw || null,
			amount,
			categoryId: categoryIdRaw ? Number(categoryIdRaw) : null,
			accountId: accountIdRaw ? Number(accountIdRaw) : null,
			cadence: cadence as RecurringSeriesInput['cadence'],
			intervalDays,
			dayOfMonth,
			startDate,
			endDate: endDateRaw || null,
			isActive,
			notes: notesRaw || null
		}
	};
}

export const actions: Actions = {
	createRecurring: async ({ request }) => {
		const form = await request.formData();
		const parsed = parseRecurringForm(form);
		if ('error' in parsed) return fail(400, { error: parsed.error });
		const candidateKey = String(form.get('candidateKey') ?? '');
		const candidate = candidateKey
			? detectRecurrenceCandidates(await getTransactionsForRecurrenceDetection()).find(
					(item) => item.key === candidateKey
				)
			: null;
		if (candidateKey && !candidate) {
			return fail(400, { error: 'This suggestion is no longer current' });
		}
		const seriesId = await createRecurringSeries(parsed.value);
		if (candidate) {
			await linkTransactionsToRecurringSeries(candidate.matchedTransactionIds, seriesId);
			await saveRecurrenceCandidateFeedback(candidate, 'accepted');
		}
		return { success: true };
	},
	updateRecurring: async ({ request }) => {
		const form = await request.formData();
		const id = Number(form.get('id'));
		if (!Number.isInteger(id)) return fail(400, { error: 'Invalid recurring charge' });
		const parsed = parseRecurringForm(form);
		if ('error' in parsed) return fail(400, { error: parsed.error });
		await updateRecurringSeries(id, parsed.value);
		return { success: true };
	},
	deleteRecurring: async ({ request }) => {
		const form = await request.formData();
		const id = Number(form.get('id'));
		if (!Number.isInteger(id)) return fail(400, { error: 'Invalid recurring charge' });
		await deleteRecurringSeries(id);
		return { success: true };
	},
	rejectCandidate: async ({ request }) => {
		const form = await request.formData();
		const key = String(form.get('key') ?? '');
		const candidate = detectRecurrenceCandidates(
			await getTransactionsForRecurrenceDetection()
		).find((item) => item.key === key);
		if (!candidate) return fail(400, { error: 'This suggestion is no longer current' });
		await saveRecurrenceCandidateFeedback(candidate, 'rejected');
		return { success: true };
	},
	restoreRejectedCandidates: async () => {
		await clearRejectedRecurrenceCandidates();
		return { success: true };
	},
	unskip: async ({ request }) => {
		const form = await request.formData();
		const seriesId = Number(form.get('seriesId'));
		const date = String(form.get('date') ?? '');
		if (!Number.isInteger(seriesId) || !date) return fail(400, { error: 'Invalid skip' });
		await unskipOccurrence(seriesId, date);
		return { success: true };
	}
};
