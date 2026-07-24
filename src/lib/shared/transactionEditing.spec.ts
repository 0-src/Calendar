import { describe, expect, it } from 'vitest';
import { detachedRecurringSeriesId } from './transactionEditing';

describe('transaction recurring membership', () => {
	it('detaches a renamed recurring transaction', () => {
		expect(detachedRecurringSeriesId('PAYPAL PAYMENT', 'Game subscription', 4, 4)).toBe(4);
	});

	it('detaches when the user explicitly removes recurring membership', () => {
		expect(detachedRecurringSeriesId('Netflix', 'Netflix', 4, null)).toBe(4);
	});

	it('keeps unchanged recurring transactions linked', () => {
		expect(detachedRecurringSeriesId('Netflix', 'Netflix', 4, 4)).toBeNull();
	});
});
