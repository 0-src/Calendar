import {
	addDays,
	addMonths,
	differenceInCalendarDays,
	format,
	getDaysInMonth,
	isSameMonth,
	parseISO,
	setDate,
	startOfMonth
} from 'date-fns';

export interface ProjectedOccurrence {
	seriesId: number;
	date: string;
	name: string;
	displayIcon?: string | null;
	displayColor?: string | null;
	amount: number;
	accountId: number | null;
	category: {
		id: number;
		name: string;
		icon: string;
		color: string;
		group: { id: number; name: string; icon: string; color: string } | null;
	} | null;
}

export interface RecurringSeriesLike {
	startDate: string; // 'yyyy-MM-dd'
	endDate: string | null;
	cadence: 'weekly' | 'biweekly' | 'monthly' | 'custom_days';
	intervalDays: number | null;
	dayOfMonth: number | null;
	isActive: boolean;
}

/**
 * Computes the calendar-day occurrences of a recurring series that fall within
 * [rangeStart, rangeEnd] (inclusive, 'yyyy-MM-dd' strings). Pure and DB-free so
 * it can be unit tested and reused by both the calendar view and stats.
 */
export function projectOccurrences(
	series: RecurringSeriesLike,
	rangeStart: string,
	rangeEnd: string
): string[] {
	if (!series.isActive) return [];

	const start = parseISO(series.startDate);
	const rStart = parseISO(rangeStart);
	const rEnd = parseISO(rangeEnd);
	const seriesEnd = series.endDate ? parseISO(series.endDate) : null;
	const effectiveEnd = seriesEnd && seriesEnd < rEnd ? seriesEnd : rEnd;

	if (effectiveEnd < rStart || start > effectiveEnd) return [];

	if (series.cadence === 'monthly') {
		return projectMonthly(series, start, rStart, effectiveEnd);
	}

	const intervalDays =
		series.cadence === 'weekly'
			? 7
			: series.cadence === 'biweekly'
				? 14
				: (series.intervalDays ?? 1);

	const dates: string[] = [];
	const diffDays = differenceInCalendarDays(rStart, start);
	const n = Math.max(0, Math.ceil(diffDays / intervalDays));
	let occurrence = addDays(start, n * intervalDays);

	while (occurrence <= effectiveEnd) {
		if (occurrence >= rStart) {
			dates.push(format(occurrence, 'yyyy-MM-dd'));
		}
		occurrence = addDays(occurrence, intervalDays);
	}

	return dates;
}

/**
 * A projected occurrence is suppressed once a real transaction already exists
 * for that series close to the theoretical date. For weekly/biweekly this is
 * a day-count tolerance (charges typically post within a few days of the
 * expected date). For monthly, "close" means "the same calendar month" rather
 * than a fixed day-count window — a monthly income/bill can legitimately land
 * anywhere from the start to the end of the month (salary deposits, variable
 * billing dates), and pinning suppression to a narrow day range around a
 * single "day of month" would leave a stray duplicate-looking ghost next to
 * the real transaction whenever the actual date drifts more than a few days.
 */
export function isOccurrenceSuppressed(
	occurrenceDate: string,
	seriesId: number,
	realTransactions: { date: string; recurringSeriesId: number | null }[],
	cadence: 'weekly' | 'biweekly' | 'monthly' | 'custom_days' = 'monthly',
	toleranceDays = 3
): boolean {
	const occurrence = parseISO(occurrenceDate);
	if (cadence === 'monthly') {
		return realTransactions.some(
			(t) => t.recurringSeriesId === seriesId && isSameMonth(parseISO(t.date), occurrence)
		);
	}
	return realTransactions.some(
		(t) =>
			t.recurringSeriesId === seriesId &&
			Math.abs(differenceInCalendarDays(parseISO(t.date), occurrence)) <= toleranceDays
	);
}

function projectMonthly(
	series: RecurringSeriesLike,
	start: Date,
	rangeStart: Date,
	effectiveEnd: Date
): string[] {
	const dates: string[] = [];
	const targetDayOfMonth = series.dayOfMonth ?? start.getDate();
	let cursor = startOfMonth(start > rangeStart ? start : rangeStart);
	const lastMonth = startOfMonth(effectiveEnd);

	while (cursor <= lastMonth) {
		const clampedDay = Math.min(targetDayOfMonth, getDaysInMonth(cursor));
		const occurrence = setDate(cursor, clampedDay);
		if (occurrence >= start && occurrence >= rangeStart && occurrence <= effectiveEnd) {
			dates.push(format(occurrence, 'yyyy-MM-dd'));
		}
		cursor = addMonths(cursor, 1);
	}

	return dates;
}
