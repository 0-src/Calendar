import { and, eq, gte, lte } from 'drizzle-orm';
import { db } from '../db';
import { recurringSeries, recurringSkips } from '../db/schema';

export async function skipOccurrence(seriesId: number, date: string): Promise<void> {
	await db
		.insert(recurringSkips)
		.values({ recurringSeriesId: seriesId, occurrenceDate: date })
		.onConflictDoNothing();
}

export interface SkippedOccurrence {
	recurringSeriesId: number;
	occurrenceDate: string;
}

export async function getSkippedOccurrences(
	rangeStart: string,
	rangeEnd: string
): Promise<SkippedOccurrence[]> {
	return db
		.select({
			recurringSeriesId: recurringSkips.recurringSeriesId,
			occurrenceDate: recurringSkips.occurrenceDate
		})
		.from(recurringSkips)
		.where(
			and(
				gte(recurringSkips.occurrenceDate, rangeStart),
				lte(recurringSkips.occurrenceDate, rangeEnd)
			)
		);
}

export interface SkipWithSeriesName extends SkippedOccurrence {
	seriesName: string;
}

export async function getAllSkips(): Promise<SkipWithSeriesName[]> {
	return db
		.select({
			recurringSeriesId: recurringSkips.recurringSeriesId,
			occurrenceDate: recurringSkips.occurrenceDate,
			seriesName: recurringSeries.name
		})
		.from(recurringSkips)
		.innerJoin(recurringSeries, eq(recurringSkips.recurringSeriesId, recurringSeries.id))
		.orderBy(recurringSkips.occurrenceDate);
}

export async function unskipOccurrence(seriesId: number, date: string): Promise<void> {
	await db
		.delete(recurringSkips)
		.where(
			and(eq(recurringSkips.recurringSeriesId, seriesId), eq(recurringSkips.occurrenceDate, date))
		);
}
