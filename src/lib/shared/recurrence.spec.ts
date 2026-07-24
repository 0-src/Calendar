import { describe, expect, it } from 'vitest';
import { isOccurrenceSuppressed, projectOccurrences, type RecurringSeriesLike } from './recurrence';

function series(overrides: Partial<RecurringSeriesLike>): RecurringSeriesLike {
	return {
		startDate: '2026-01-01',
		endDate: null,
		cadence: 'monthly',
		intervalDays: null,
		dayOfMonth: 1,
		isActive: true,
		...overrides
	};
}

describe('projectOccurrences', () => {
	it('returns nothing for an inactive series', () => {
		const s = series({ isActive: false });
		expect(projectOccurrences(s, '2026-01-01', '2026-12-31')).toEqual([]);
	});

	it('returns nothing when the range is entirely before the start date', () => {
		const s = series({ startDate: '2026-06-01' });
		expect(projectOccurrences(s, '2026-01-01', '2026-05-31')).toEqual([]);
	});

	it('returns nothing when the range is entirely after the end date', () => {
		const s = series({ startDate: '2026-01-01', endDate: '2026-03-01' });
		expect(projectOccurrences(s, '2026-04-01', '2026-04-30')).toEqual([]);
	});

	it('projects weekly occurrences anchored to the start date', () => {
		const s = series({ cadence: 'weekly', startDate: '2026-01-05' });
		expect(projectOccurrences(s, '2026-01-01', '2026-01-31')).toEqual([
			'2026-01-05',
			'2026-01-12',
			'2026-01-19',
			'2026-01-26'
		]);
	});

	it('projects biweekly occurrences anchored to the start date', () => {
		const s = series({ cadence: 'biweekly', startDate: '2026-01-05' });
		expect(projectOccurrences(s, '2026-01-01', '2026-02-28')).toEqual([
			'2026-01-05',
			'2026-01-19',
			'2026-02-02',
			'2026-02-16'
		]);
	});

	it('projects custom-interval occurrences', () => {
		const s = series({ cadence: 'custom_days', intervalDays: 10, startDate: '2026-01-01' });
		expect(projectOccurrences(s, '2026-01-01', '2026-01-25')).toEqual([
			'2026-01-01',
			'2026-01-11',
			'2026-01-21'
		]);
	});

	it('starts weekly/biweekly/custom occurrences at the first one on or after a mid-range window', () => {
		const s = series({ cadence: 'weekly', startDate: '2026-01-01' });
		// range starts mid-cycle; first occurrence should be Jan 15 (not Jan 8, which is before rangeStart)
		expect(projectOccurrences(s, '2026-01-10', '2026-01-20')).toEqual(['2026-01-15']);
	});

	it('clamps a 31st-of-month bill onto shorter months', () => {
		const s = series({ cadence: 'monthly', dayOfMonth: 31, startDate: '2026-01-31' });
		expect(projectOccurrences(s, '2026-01-01', '2026-04-30')).toEqual([
			'2026-01-31',
			'2026-02-28', // clamped, 2026 is not a leap year
			'2026-03-31',
			'2026-04-30' // clamped
		]);
	});

	it('clamps onto Feb 29 in a leap year', () => {
		const s = series({ cadence: 'monthly', dayOfMonth: 31, startDate: '2028-01-31' });
		expect(projectOccurrences(s, '2028-01-01', '2028-02-29')).toEqual(['2028-01-31', '2028-02-29']);
	});

	it('respects an end date partway through the range', () => {
		const s = series({
			cadence: 'monthly',
			dayOfMonth: 15,
			startDate: '2026-01-15',
			endDate: '2026-03-15'
		});
		expect(projectOccurrences(s, '2026-01-01', '2026-06-30')).toEqual([
			'2026-01-15',
			'2026-02-15',
			'2026-03-15'
		]);
	});

	it('does not project a monthly occurrence before the series start within the first month', () => {
		const s = series({ cadence: 'monthly', dayOfMonth: 5, startDate: '2026-01-20' });
		// day-of-month 5 in January is before the Jan 20 start, so the first occurrence should be Feb 5
		expect(projectOccurrences(s, '2026-01-01', '2026-02-28')).toEqual(['2026-02-05']);
	});
});

describe('isOccurrenceSuppressed', () => {
	describe('monthly cadence (default) — suppresses by calendar month, not day proximity', () => {
		it('suppresses a linked transaction anywhere in the same calendar month, even far from the projected day', () => {
			// projected on the 4th, real deposit landed on the 18th — a genuinely
			// variable-timing monthly income/bill should still suppress the ghost
			const real = [{ date: '2026-07-18', recurringSeriesId: 1 }];
			expect(isOccurrenceSuppressed('2026-07-04', 1, real, 'monthly')).toBe(true);
		});

		it('does not suppress when the linked transaction is in a different calendar month', () => {
			const real = [{ date: '2026-08-01', recurringSeriesId: 1 }];
			expect(isOccurrenceSuppressed('2026-07-31', 1, real, 'monthly')).toBe(false);
		});

		it('does not suppress when the nearby transaction belongs to a different series', () => {
			const real = [{ date: '2026-01-15', recurringSeriesId: 2 }];
			expect(isOccurrenceSuppressed('2026-01-15', 1, real, 'monthly')).toBe(false);
		});
	});

	describe('weekly/biweekly cadence — suppresses by a day-count tolerance window', () => {
		it('suppresses when a linked transaction falls within the tolerance window', () => {
			const real = [{ date: '2026-01-17', recurringSeriesId: 1 }];
			expect(isOccurrenceSuppressed('2026-01-15', 1, real, 'weekly')).toBe(true);
		});

		it('does not suppress when the linked transaction is outside the tolerance window', () => {
			const real = [{ date: '2026-01-25', recurringSeriesId: 1 }];
			expect(isOccurrenceSuppressed('2026-01-15', 1, real, 'weekly')).toBe(false);
		});
	});
});
