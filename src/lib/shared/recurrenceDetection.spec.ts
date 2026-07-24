import { describe, expect, it } from 'vitest';
import {
	canonicalMerchantKey,
	detectRecurrenceCandidates,
	type DetectionTransaction
} from './recurrenceDetection';

let id = 1;
function transaction(
	description: string,
	date: string,
	amount: number,
	overrides: Partial<DetectionTransaction> = {}
): DetectionTransaction {
	return {
		id: id++,
		accountId: 1,
		description,
		date,
		amount,
		recurringSeriesId: null,
		...overrides
	};
}

describe('canonicalMerchantKey', () => {
	it('normalizes processor punctuation, whitespace, and status markers', () => {
		expect(canonicalMerchantKey('  UBER   * EATS pending  ')).toBe('UBER EATS');
	});
});

describe('detectRecurrenceCandidates', () => {
	it('detects a stable monthly subscription with high confidence', () => {
		const rows = ['01', '02', '03', '04', '05', '06'].map((month) =>
			transaction('OPENAI *CHATGPT SUBSCR', `2026-${month}-04`, -21.8)
		);
		const [candidate] = detectRecurrenceCandidates(rows);
		expect(candidate).toMatchObject({
			cadence: 'monthly',
			confidence: 'high',
			expectedAmount: -21.8,
			expectedDayOfMonth: 4,
			amountVaries: false
		});
	});

	it('recognizes month-end recurrence even when the day number changes', () => {
		const rows = [
			transaction('Interest earned', '2026-01-31', 0.15),
			transaction('Interest earned', '2026-02-28', 0.09),
			transaction('Interest earned', '2026-03-31', 0.19),
			transaction('Interest earned', '2026-04-30', 0.18),
			transaction('Interest earned', '2026-05-31', 0.42),
			transaction('Interest earned', '2026-06-30', 0.47)
		];
		const [candidate] = detectRecurrenceCandidates(rows);
		expect(candidate.monthEnd).toBe(true);
		expect(candidate.expectedDayOfMonth).toBe(31);
		expect(candidate.amountVaries).toBe(true);
	});

	it('detects variable monthly income from timing and coverage', () => {
		const amounts = [996.87, 1574, 1206.73, 1574, 1259.2];
		const rows = amounts.map((amount, index) =>
			transaction('VAED TREAS 310', `2026-0${index + 2}-0${[3, 3, 2, 4, 2][index]}`, amount)
		);
		const [candidate] = detectRecurrenceCandidates(rows);
		expect(candidate).toMatchObject({ cadence: 'monthly', amountVaries: true });
		expect(candidate.score).toBeGreaterThanOrEqual(0.8);
	});

	it('splits two monthly PAYPAL tracks and leaves refund/outliers ambiguous', () => {
		const rows: DetectionTransaction[] = [];
		for (let month = 1; month <= 7; month++) {
			const mm = String(month).padStart(2, '0');
			rows.push(transaction('PAYPAL', `2026-${mm}-${month < 4 ? '12' : '13'}`, -14.69));
			rows.push(transaction('PAYPAL', `2026-${mm}-20`, month === 7 ? -7.99 : -8.71));
		}
		const refund = transaction('PAYPAL', '2026-03-08', 5);
		rows.push(refund);

		const candidates = detectRecurrenceCandidates(rows);
		expect(candidates).toHaveLength(2);
		expect(candidates.map((candidate) => candidate.expectedAmount).sort((a, b) => a - b)).toEqual([
			-14.69, -8.71
		]);
		expect(
			candidates.every((candidate) => !candidate.matchedTransactionIds.includes(refund.id))
		).toBe(true);
	});

	it('rejects frequent but irregular credit-card payments', () => {
		const rows = [
			['2026-01-06', -505.46],
			['2026-01-09', -500],
			['2026-01-13', -300],
			['2026-02-04', -592.02],
			['2026-02-19', -80],
			['2026-03-05', -166],
			['2026-03-26', -283.53],
			['2026-04-06', -265.22],
			['2026-05-05', -403.83],
			['2026-06-04', -353.26],
			['2026-06-16', -250],
			['2026-07-03', -161.02]
		].map(([date, amount]) => transaction('DISCOVER', String(date), Number(amount)));
		expect(detectRecurrenceCandidates(rows)).toEqual([]);
	});

	it('ignores transactions already linked to a recurring series', () => {
		const rows = [1, 2, 3].map((month) =>
			transaction('Existing', `2026-0${month}-04`, -10, { recurringSeriesId: 9 })
		);
		expect(detectRecurrenceCandidates(rows)).toEqual([]);
	});
});
