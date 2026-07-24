import { format, subDays, subMonths, subWeeks } from 'date-fns';
import { getStatsForRange, getUpcomingRecurring } from '$lib/server/stats';
import type { Granularity } from '$lib/shared/statsBucketing';
import type { PageServerLoad } from './$types';

const GRANULARITIES: Granularity[] = ['daily', 'weekly', 'biweekly', 'monthly'];

export const load: PageServerLoad = async ({ url, parent }) => {
	const granularityParam = url.searchParams.get('granularity');
	const granularity: Granularity = GRANULARITIES.includes(granularityParam as Granularity)
		? (granularityParam as Granularity)
		: 'monthly';

	const now = new Date();
	const today = format(now, 'yyyy-MM-dd');

	const fromParam = url.searchParams.get('from');
	const toParam = url.searchParams.get('to');

	let rangeStart: string;
	let rangeEnd: string;

	if (fromParam && toParam) {
		rangeStart = fromParam;
		rangeEnd = toParam;
	} else {
		rangeEnd = today;
		switch (granularity) {
			case 'daily':
				rangeStart = format(subDays(now, 30), 'yyyy-MM-dd');
				break;
			case 'weekly':
				rangeStart = format(subWeeks(now, 12), 'yyyy-MM-dd');
				break;
			case 'biweekly':
				rangeStart = format(subDays(now, 14 * 6), 'yyyy-MM-dd');
				break;
			case 'monthly':
				rangeStart = format(subMonths(now, 12), 'yyyy-MM-dd');
				break;
		}
	}

	const settings = await parent();
	const [stats, upcoming] = await Promise.all([
		getStatsForRange(rangeStart, rangeEnd, granularity, {
			weekStartsOn: settings.weekStartDay,
			anchorDate: settings.payPeriodAnchorDate
		}),
		getUpcomingRecurring(today, 30)
	]);

	return {
		granularity,
		rangeStart,
		rangeEnd,
		currency: settings.currency,
		...stats,
		upcoming
	};
};
