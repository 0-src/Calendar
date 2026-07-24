import { describe, expect, it } from 'vitest';
import { bucketTransactions, categoryBreakdown, type RawTxn } from './statsBucketing';

describe('bucketTransactions', () => {
	it('buckets daily with a zero-filled bucket for every day in range', () => {
		const rows: RawTxn[] = [
			{ date: '2026-01-01', amount: 100, categoryId: null },
			{ date: '2026-01-03', amount: -20, categoryId: null }
		];
		const result = bucketTransactions(rows, '2026-01-01', '2026-01-03', 'daily');
		expect(result).toEqual([
			{ periodStart: '2026-01-01', periodEnd: '2026-01-01', income: 100, expense: 0, net: 100 },
			{ periodStart: '2026-01-02', periodEnd: '2026-01-02', income: 0, expense: 0, net: 0 },
			{ periodStart: '2026-01-03', periodEnd: '2026-01-03', income: 0, expense: -20, net: -20 }
		]);
	});

	it('buckets weekly starting on the configured week-start day', () => {
		const rows: RawTxn[] = [
			{ date: '2026-01-05', amount: 50, categoryId: null }, // Monday
			{ date: '2026-01-11', amount: -30, categoryId: null } // Sunday, same week if weekStartsOn=1
		];
		const result = bucketTransactions(rows, '2026-01-05', '2026-01-11', 'weekly', {
			weekStartsOn: 1
		});
		expect(result).toHaveLength(1);
		expect(result[0]).toMatchObject({
			periodStart: '2026-01-05',
			income: 50,
			expense: -30,
			net: 20
		});
	});

	it('buckets monthly with correct period bounds', () => {
		const rows: RawTxn[] = [{ date: '2026-02-14', amount: 200, categoryId: null }];
		const result = bucketTransactions(rows, '2026-01-15', '2026-02-28', 'monthly');
		expect(result).toEqual([
			{ periodStart: '2026-01-01', periodEnd: '2026-01-31', income: 0, expense: 0, net: 0 },
			{ periodStart: '2026-02-01', periodEnd: '2026-02-28', income: 200, expense: 0, net: 200 }
		]);
	});

	it('buckets biweekly anchored to a configurable pay-period date', () => {
		const rows: RawTxn[] = [
			{ date: '2026-01-01', amount: 1000, categoryId: null }, // in the anchor period
			{ date: '2026-01-14', amount: -100, categoryId: null }, // still in the anchor period (days 0-13)
			{ date: '2026-01-15', amount: 1000, categoryId: null } // next period
		];
		const result = bucketTransactions(rows, '2026-01-01', '2026-01-28', 'biweekly', {
			anchorDate: '2026-01-01'
		});
		expect(result).toEqual([
			{ periodStart: '2026-01-01', periodEnd: '2026-01-14', income: 1000, expense: -100, net: 900 },
			{ periodStart: '2026-01-15', periodEnd: '2026-01-28', income: 1000, expense: 0, net: 1000 }
		]);
	});

	it('shifts biweekly bucket boundaries when the anchor date changes', () => {
		const rows: RawTxn[] = [{ date: '2026-01-08', amount: 500, categoryId: null }];
		const withJan1Anchor = bucketTransactions(rows, '2026-01-01', '2026-01-14', 'biweekly', {
			anchorDate: '2026-01-01'
		});
		const withJan5Anchor = bucketTransactions(rows, '2026-01-01', '2026-01-14', 'biweekly', {
			anchorDate: '2026-01-05'
		});
		// same transaction lands in different bucket windows depending on the anchor
		expect(withJan1Anchor.find((p) => p.income === 500)?.periodStart).toBe('2026-01-01');
		expect(withJan5Anchor.find((p) => p.income === 500)?.periodStart).toBe('2026-01-05');
	});
});

describe('categoryBreakdown', () => {
	it('sums income and expense per category, including null (uncategorized)', () => {
		const rows: RawTxn[] = [
			{ date: '2026-01-01', amount: 100, categoryId: 1 },
			{ date: '2026-01-02', amount: -50, categoryId: 1 },
			{ date: '2026-01-03', amount: -20, categoryId: null }
		];
		const result = categoryBreakdown(rows);
		expect(result).toEqual(
			expect.arrayContaining([
				{ categoryId: 1, income: 100, expense: -50 },
				{ categoryId: null, income: 0, expense: -20 }
			])
		);
	});
});
