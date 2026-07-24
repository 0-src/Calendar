export interface SimilarityTransaction {
	id: number;
	description: string;
	merchant?: string | null;
	amount: number;
	categoryId: number | null;
}

export interface TransactionSimilarityMatch {
	id: number;
	description: string;
	categoryId: number | null;
	score: number;
	reason: string;
}

const NOISE_WORDS = new Set([
	'ACH',
	'AUTH',
	'CARD',
	'CHECKCARD',
	'DEBIT',
	'ONLINE',
	'PAYMENT',
	'PENDING',
	'POS',
	'PURCHASE',
	'RECURRING',
	'TRANSACTION',
	'VISA'
]);

function normalize(value: string): string {
	return value
		.normalize('NFKD')
		.replace(/\p{Diacritic}/gu, '')
		.toUpperCase()
		.replace(/\bWAL[\s-]*MART\b/g, 'WALMART')
		.replace(/\b(?:STORE|LOCATION|TERM(?:INAL)?|REF|TRACE)\s*[#:]?\s*\d+\b/g, ' ')
		.replace(/\b\d{3,}\b/g, ' ')
		.replace(/[^A-Z0-9]+/g, ' ')
		.trim();
}

export function merchantTokens(value: string): string[] {
	return [
		...new Set(
			normalize(value)
				.split(' ')
				.filter((token) => token.length >= 2 && !NOISE_WORDS.has(token))
		)
	];
}

export function merchantKey(transaction: Pick<SimilarityTransaction, 'description' | 'merchant'>) {
	return merchantTokens(transaction.merchant?.trim() || transaction.description).join(' ');
}

export function recommendationGroupKey(
	categoryId: number,
	transaction: Pick<SimilarityTransaction, 'description' | 'merchant' | 'amount'>
) {
	const merchant = merchantKey(transaction) || transaction.description.toUpperCase();
	const processorAmount = /\b(PAYPAL|VENMO|ZELLE|CASH APP|SQUARE)\b/.test(merchant)
		? `:${Math.abs(transaction.amount).toFixed(2)}`
		: '';
	return `${categoryId}:${merchant}${processorAmount}`;
}

function diceCoefficient(a: string, b: string): number {
	if (a === b) return 1;
	if (a.length < 2 || b.length < 2) return 0;
	const pairs = new Map<string, number>();
	for (let index = 0; index < a.length - 1; index++) {
		const pair = a.slice(index, index + 2);
		pairs.set(pair, (pairs.get(pair) ?? 0) + 1);
	}
	let overlap = 0;
	for (let index = 0; index < b.length - 1; index++) {
		const pair = b.slice(index, index + 2);
		const count = pairs.get(pair) ?? 0;
		if (count > 0) {
			overlap++;
			pairs.set(pair, count - 1);
		}
	}
	return (2 * overlap) / (a.length + b.length - 2);
}

export function transactionSimilarity(
	left: SimilarityTransaction,
	right: SimilarityTransaction
): number {
	if (Math.sign(left.amount) !== Math.sign(right.amount)) return 0;
	const leftKey = merchantKey(left);
	const rightKey = merchantKey(right);
	if (!leftKey || !rightKey) return 0;
	const paymentProcessorPattern = /\b(PAYPAL|VENMO|ZELLE|CASH APP|SQUARE)\b/;
	if (paymentProcessorPattern.test(leftKey) || paymentProcessorPattern.test(rightKey)) {
		const amountDifference = Math.abs(Math.abs(left.amount) - Math.abs(right.amount));
		const amountTolerance = Math.max(0.01, Math.abs(left.amount) * 0.02);
		if (amountDifference > amountTolerance) return 0;
	}
	if (leftKey === rightKey) return 1;

	const leftTokens = new Set(leftKey.split(' '));
	const rightTokens = new Set(rightKey.split(' '));
	const intersection = [...leftTokens].filter((token) => rightTokens.has(token)).length;
	const union = new Set([...leftTokens, ...rightTokens]).size;
	const tokenScore = union === 0 ? 0 : intersection / union;
	const containedMerchantScore =
		intersection === Math.min(leftTokens.size, rightTokens.size) &&
		[...leftTokens].some((token) => rightTokens.has(token) && token.length >= 4)
			? 0.86
			: 0;
	const characterScore = diceCoefficient(leftKey.replaceAll(' ', ''), rightKey.replaceAll(' ', ''));

	return Math.max(tokenScore, containedMerchantScore, characterScore * 0.92);
}

export function findSimilarTransactionMatches(
	target: SimilarityTransaction,
	candidates: SimilarityTransaction[],
	differentFromCategoryId: number | null,
	threshold = 0.72
): TransactionSimilarityMatch[] {
	return candidates
		.filter(
			(candidate) => candidate.id !== target.id && candidate.categoryId !== differentFromCategoryId
		)
		.map((candidate) => {
			const score = transactionSimilarity(target, candidate);
			return {
				id: candidate.id,
				description: candidate.description,
				categoryId: candidate.categoryId,
				score,
				reason: score === 1 ? 'Same merchant' : 'Similar merchant name'
			};
		})
		.filter((candidate) => candidate.score >= threshold)
		.sort((a, b) => b.score - a.score || a.description.localeCompare(b.description));
}
