import { describe, expect, it } from 'vitest';
import {
	findSimilarTransactionMatches,
	merchantKey,
	recommendationGroupKey,
	transactionSimilarity,
	type SimilarityTransaction
} from './transactionSimilarity';

function transaction(
	id: number,
	description: string,
	amount = -20,
	categoryId: number | null = null
): SimilarityTransaction {
	return { id, description, amount, categoryId };
}

describe('transaction similarity', () => {
	it('removes terminal noise and store numbers', () => {
		expect(merchantKey(transaction(1, 'POS PURCHASE KROGER STORE #00421'))).toBe('KROGER');
	});

	it('matches merchant variants without requiring identical descriptions', () => {
		expect(
			transactionSimilarity(
				transaction(1, 'CHECKCARD KROGER #421 CINCINNATI OH'),
				transaction(2, 'KROGER STORE 421')
			)
		).toBeGreaterThanOrEqual(0.72);
	});

	it('matches common punctuation variants', () => {
		expect(
			transactionSimilarity(transaction(1, 'WAL-MART #1234'), transaction(2, 'WALMART STORE 7788'))
		).toBe(1);
	});

	it('does not mix income and expenses', () => {
		expect(
			transactionSimilarity(transaction(1, 'ACME PAYROLL', 1000), transaction(2, 'ACME', -20))
		).toBe(0);
	});

	it('excludes transactions that already use the selected category', () => {
		const matches = findSimilarTransactionMatches(
			transaction(1, 'SHELL OIL 001', -40, 3),
			[transaction(2, 'SHELL 9281', -45, null), transaction(3, 'SHELL OIL', -42, 3)],
			3
		);
		expect(matches.map((match) => match.id)).toEqual([2]);
	});

	it('does not recommend unrelated merchants', () => {
		const matches = findSimilarTransactionMatches(
			transaction(1, 'WHOLE FOODS MARKET 102', -40, 3),
			[transaction(2, 'SHELL GAS 9281', -45, null)],
			3
		);
		expect(matches).toHaveLength(0);
	});

	it('keeps payment-processor matches separated by amount', () => {
		expect(
			transactionSimilarity(
				transaction(1, 'PAYPAL PURCHASE', -14.89),
				transaction(2, 'PAYPAL PURCHASE', -8.45)
			)
		).toBe(0);
		expect(
			transactionSimilarity(
				transaction(1, 'PAYPAL PURCHASE', -14.89),
				transaction(2, 'PAYPAL PURCHASE', -14.89)
			)
		).toBe(1);
	});

	it('uses one recommendation key for duplicate merchants', () => {
		expect(recommendationGroupKey(3, transaction(1, 'KROGER STORE 123', -20))).toBe(
			recommendationGroupKey(3, transaction(2, 'KROGER STORE 456', -55))
		);
		expect(recommendationGroupKey(3, transaction(3, 'PAYPAL PURCHASE', -14.89))).not.toBe(
			recommendationGroupKey(3, transaction(4, 'PAYPAL PURCHASE', -8.45))
		);
	});
});
