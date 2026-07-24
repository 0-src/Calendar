import { format } from 'date-fns';
import { getCurrentBudgetProgress } from '$lib/server/budgetStats';
import { getStatsForRange } from '$lib/server/stats';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent }) => {
	const settings = await parent();
	const progress = await getCurrentBudgetProgress(settings);
	const today = format(new Date(), 'yyyy-MM-dd');
	const earliestStart = progress.length
		? progress.map((budget) => budget.periodStart).sort()[0]
		: today;
	const stats = await getStatsForRange(earliestStart, today, 'daily');

	return {
		currency: settings.currency,
		today,
		progress,
		transactions: stats.transactions
	};
};
