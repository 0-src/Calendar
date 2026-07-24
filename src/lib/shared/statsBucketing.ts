import {
	addDays,
	differenceInCalendarDays,
	endOfMonth,
	format,
	parseISO,
	startOfMonth,
	startOfWeek
} from 'date-fns';

export type Granularity = 'daily' | 'weekly' | 'biweekly' | 'monthly';

export interface RawTxn {
	date: string; // 'yyyy-MM-dd'
	amount: number;
	categoryId: number | null;
}

export interface PeriodTotal {
	periodStart: string;
	periodEnd: string;
	income: number;
	expense: number;
	net: number;
}

export interface BucketOptions {
	weekStartsOn?: 0 | 1;
	anchorDate?: string;
}

interface Bucket {
	start: Date;
	end: Date;
	income: number;
	expense: number;
}

function bucketBounds(
	date: Date,
	granularity: Granularity,
	rangeStart: string,
	options: BucketOptions
): { key: string; start: Date; end: Date } {
	if (granularity === 'daily') {
		const key = format(date, 'yyyy-MM-dd');
		return { key, start: date, end: date };
	}
	if (granularity === 'weekly') {
		const start = startOfWeek(date, { weekStartsOn: options.weekStartsOn ?? 0 });
		return { key: format(start, 'yyyy-MM-dd'), start, end: addDays(start, 6) };
	}
	if (granularity === 'monthly') {
		const start = startOfMonth(date);
		return { key: format(start, 'yyyy-MM'), start, end: endOfMonth(date) };
	}
	// biweekly: consecutive 14-day windows anchored to options.anchorDate (falls back to rangeStart)
	const anchor = parseISO(options.anchorDate ?? rangeStart);
	const idx = Math.floor(differenceInCalendarDays(date, anchor) / 14);
	const start = addDays(anchor, idx * 14);
	return { key: `biweekly:${idx}`, start, end: addDays(start, 13) };
}

/**
 * Buckets transactions into consecutive periods across [rangeStart, rangeEnd],
 * seeding an empty bucket for every period in range so charts have continuity
 * even when a period has no transactions.
 */
export function bucketTransactions(
	rows: RawTxn[],
	rangeStart: string,
	rangeEnd: string,
	granularity: Granularity,
	options: BucketOptions = {}
): PeriodTotal[] {
	const buckets = new Map<string, Bucket>();

	let cursor = parseISO(rangeStart);
	const end = parseISO(rangeEnd);
	while (cursor <= end) {
		const { key, start, end: bucketEnd } = bucketBounds(cursor, granularity, rangeStart, options);
		if (!buckets.has(key)) buckets.set(key, { start, end: bucketEnd, income: 0, expense: 0 });
		cursor = addDays(cursor, 1);
	}

	for (const row of rows) {
		const {
			key,
			start,
			end: bucketEnd
		} = bucketBounds(parseISO(row.date), granularity, rangeStart, options);
		const bucket = buckets.get(key) ?? { start, end: bucketEnd, income: 0, expense: 0 };
		if (row.amount >= 0) bucket.income += row.amount;
		else bucket.expense += row.amount;
		buckets.set(key, bucket);
	}

	return [...buckets.values()]
		.sort((a, b) => a.start.getTime() - b.start.getTime())
		.map((b) => ({
			periodStart: format(b.start, 'yyyy-MM-dd'),
			periodEnd: format(b.end, 'yyyy-MM-dd'),
			income: b.income,
			expense: b.expense,
			net: b.income + b.expense
		}));
}

export interface CategoryBreakdownEntry {
	categoryId: number | null;
	income: number;
	expense: number;
}

export function categoryBreakdown(rows: RawTxn[]): CategoryBreakdownEntry[] {
	const map = new Map<number | null, { income: number; expense: number }>();
	for (const row of rows) {
		const entry = map.get(row.categoryId) ?? { income: 0, expense: 0 };
		if (row.amount >= 0) entry.income += row.amount;
		else entry.expense += row.amount;
		map.set(row.categoryId, entry);
	}
	return [...map.entries()].map(([categoryId, v]) => ({ categoryId, ...v }));
}
