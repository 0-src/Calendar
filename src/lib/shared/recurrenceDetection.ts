export interface DetectionTransaction {
	id: number;
	accountId: number | null;
	date: string;
	amount: number;
	description: string;
	recurringSeriesId: number | null;
}

export type DetectedCadence = 'weekly' | 'biweekly' | 'monthly';
export type DetectionConfidence = 'high' | 'medium' | 'low';

export interface RecurrenceCandidate {
	key: string;
	accountId: number | null;
	merchantKey: string;
	name: string;
	cadence: DetectedCadence;
	confidence: DetectionConfidence;
	score: number;
	expectedAmount: number;
	minAmount: number;
	maxAmount: number;
	amountVaries: boolean;
	expectedDayOfMonth: number | null;
	monthEnd: boolean;
	startDate: string;
	matchedTransactionIds: number[];
	ambiguousTransactionIds: number[];
	reasons: string[];
}

interface CandidateMetrics {
	coverage: number;
	timing: number;
	amount: number;
	purity: number;
	history: number;
	penalty: number;
}

const DAY_MS = 86_400_000;

export function canonicalMerchantKey(description: string): string {
	return description
		.normalize('NFKD')
		.replace(/\p{Diacritic}/gu, '')
		.toUpperCase()
		.replace(/\b(PENDING|PROCESSING|POS PURCHASE|DEBIT CARD)\b/g, ' ')
		.replace(/[®™*#]/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
}

function median(values: number[]): number {
	const sorted = [...values].sort((a, b) => a - b);
	const middle = Math.floor(sorted.length / 2);
	return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
}

function medianAbsoluteDeviation(values: number[], center = median(values)): number {
	return median(values.map((value) => Math.abs(value - center)));
}

function roundMoney(value: number): number {
	return Math.round(value * 100) / 100;
}

function parseDate(date: string): Date {
	return new Date(`${date}T00:00:00Z`);
}

function monthIndex(date: string): number {
	const [year, month] = date.split('-').map(Number);
	return year * 12 + month - 1;
}

function dayOfMonth(date: string): number {
	return Number(date.slice(8, 10));
}

function isMonthEnd(date: string): boolean {
	const parsed = parseDate(date);
	const next = new Date(parsed);
	next.setUTCDate(parsed.getUTCDate() + 1);
	return next.getUTCMonth() !== parsed.getUTCMonth();
}

function dayDifference(a: string, b: string): number {
	return Math.round((parseDate(a).getTime() - parseDate(b).getTime()) / DAY_MS);
}

function transferPenalty(merchantKey: string): number {
	let penalty = 0;
	if (/\b(ZELLE|CASH APP|PAYPAL)\b/.test(merchantKey)) penalty += 0.05;
	if (/\b(TO|FROM)\b.*\b(SAVINGS|VAULT)\b/.test(merchantKey)) penalty += 0.1;
	if (/\b(DISCOVER|CAPITAL ONE)\b/.test(merchantKey)) penalty += 0.13;
	return penalty;
}

function confidenceFor(score: number): DetectionConfidence {
	if (score >= 0.82) return 'high';
	if (score >= 0.64) return 'medium';
	return 'low';
}

function stableAmountClusters(items: DetectionTransaction[]): DetectionTransaction[][] {
	const sorted = [...items].sort((a, b) => Math.abs(a.amount) - Math.abs(b.amount));
	const clusters: DetectionTransaction[][] = [];

	for (const item of sorted) {
		const amount = Math.abs(item.amount);
		const cluster = clusters.find((candidate) => {
			const center = median(candidate.map((transaction) => Math.abs(transaction.amount)));
			return Math.abs(amount - center) <= Math.max(1, center * 0.12);
		});
		if (cluster) cluster.push(item);
		else clusters.push([item]);
	}

	return clusters;
}

function monthlyMetrics(items: DetectionTransaction[], merchantKey: string): CandidateMetrics {
	const months = items.map((item) => monthIndex(item.date));
	const firstMonth = Math.min(...months);
	const lastMonth = Math.max(...months);
	const span = lastMonth - firstMonth + 1;
	const distinctMonths = new Set(months).size;
	const coverage = distinctMonths / span;
	const purity = Math.min(1, distinctMonths / items.length);

	const monthEndRatio = items.filter((item) => isMonthEnd(item.date)).length / items.length;
	const days = items.map((item) => dayOfMonth(item.date));
	const expectedDay = median(days);
	const dayDeviation = medianAbsoluteDeviation(days, expectedDay);
	const timing = monthEndRatio >= 0.8 ? monthEndRatio : Math.max(0, 1 - dayDeviation / 10);

	const magnitudes = items.map((item) => Math.abs(item.amount));
	const expectedAmount = median(magnitudes);
	const amountDeviation = medianAbsoluteDeviation(magnitudes, expectedAmount);
	const amountTolerance = Math.max(1, expectedAmount * 0.2);
	const amount = Math.max(0, 1 - amountDeviation / amountTolerance);
	const history = Math.min(1, items.length / 5);

	return {
		coverage,
		timing,
		amount,
		purity,
		history,
		penalty: transferPenalty(merchantKey)
	};
}

function intervalMetrics(
	items: DetectionTransaction[],
	merchantKey: string,
	expectedGap: number
): CandidateMetrics {
	const sorted = [...items].sort((a, b) => a.date.localeCompare(b.date));
	const gaps = sorted.slice(1).map((item, index) => dayDifference(item.date, sorted[index].date));
	const gapDeviation = medianAbsoluteDeviation(gaps, expectedGap);
	const timing = Math.max(0, 1 - gapDeviation / Math.max(3, expectedGap * 0.3));
	const expectedOccurrences = Math.max(
		1,
		Math.round(dayDifference(sorted.at(-1)!.date, sorted[0].date) / expectedGap) + 1
	);
	const coverage = Math.min(1, items.length / expectedOccurrences);
	const magnitudes = items.map((item) => Math.abs(item.amount));
	const expectedAmount = median(magnitudes);
	const amountDeviation = medianAbsoluteDeviation(magnitudes, expectedAmount);

	return {
		coverage,
		timing,
		amount: Math.max(0, 1 - amountDeviation / Math.max(1, expectedAmount * 0.2)),
		purity: Math.min(1, expectedOccurrences / items.length),
		history: Math.min(1, items.length / 5),
		penalty: transferPenalty(merchantKey)
	};
}

function scoreMetrics(metrics: CandidateMetrics): number {
	return Math.max(
		0,
		Math.min(
			1,
			metrics.coverage * 0.35 +
				metrics.timing * 0.3 +
				metrics.history * 0.15 +
				metrics.amount * 0.15 +
				metrics.purity * 0.05 -
				metrics.penalty
		)
	);
}

function bestCadence(
	items: DetectionTransaction[],
	merchantKey: string
): { cadence: DetectedCadence; metrics: CandidateMetrics } {
	const options = [
		{ cadence: 'weekly' as const, metrics: intervalMetrics(items, merchantKey, 7) },
		{ cadence: 'biweekly' as const, metrics: intervalMetrics(items, merchantKey, 14) },
		{ cadence: 'monthly' as const, metrics: monthlyMetrics(items, merchantKey) }
	];
	return options.sort((a, b) => scoreMetrics(b.metrics) - scoreMetrics(a.metrics))[0];
}

function candidateFromItems(
	items: DetectionTransaction[],
	merchantKey: string,
	ambiguousTransactionIds: number[] = []
): RecurrenceCandidate | null {
	if (items.length < 3) return null;
	const { cadence, metrics } = bestCadence(items, merchantKey);
	const score = scoreMetrics(metrics);
	if (score < 0.64 || metrics.coverage < 0.55 || metrics.timing < 0.45) return null;

	const amounts = items.map((item) => item.amount);
	const expectedAmount = roundMoney(median(amounts));
	const minAmount = Math.min(...amounts);
	const maxAmount = Math.max(...amounts);
	const magnitudes = amounts.map(Math.abs);
	const amountVaries =
		Math.max(...magnitudes) - Math.min(...magnitudes) >
		Math.max(0.02, Math.abs(expectedAmount) * 0.12);
	const monthEnd =
		cadence === 'monthly' &&
		items.filter((item) => isMonthEnd(item.date)).length / items.length >= 0.8;
	const expectedDayOfMonth =
		cadence === 'monthly'
			? monthEnd
				? 31
				: Math.round(median(items.map((item) => dayOfMonth(item.date))))
			: null;

	const reasons = [
		`appears in ${new Set(items.map((item) => monthIndex(item.date))).size} calendar periods`,
		metrics.timing >= 0.85 ? 'timing is highly consistent' : 'timing is reasonably consistent',
		amountVaries ? 'amount varies' : 'amount is stable'
	];
	if (monthEnd) reasons.push('occurs at month end');
	if (metrics.penalty > 0) reasons.push('payment or transfer description lowers confidence');

	const amountKey = Math.round(Math.abs(expectedAmount) * 100);
	return {
		key: `${items[0].accountId ?? 'none'}:${merchantKey}:${cadence}:${amountKey}:${expectedDayOfMonth ?? 0}`,
		accountId: items[0].accountId,
		merchantKey,
		name: items.at(-1)!.description,
		cadence,
		confidence: confidenceFor(score),
		score: Math.round(score * 1000) / 1000,
		expectedAmount,
		minAmount: roundMoney(minAmount),
		maxAmount: roundMoney(maxAmount),
		amountVaries,
		expectedDayOfMonth,
		monthEnd,
		startDate: [...items].sort((a, b) => a.date.localeCompare(b.date))[0].date,
		matchedTransactionIds: items.map((item) => item.id),
		ambiguousTransactionIds,
		reasons
	};
}

export function detectRecurrenceCandidates(
	transactions: DetectionTransaction[]
): RecurrenceCandidate[] {
	const partitions = new Map<string, DetectionTransaction[]>();
	for (const transaction of transactions) {
		if (transaction.recurringSeriesId != null || transaction.amount === 0) continue;
		const merchantKey = canonicalMerchantKey(transaction.description);
		const sign = transaction.amount > 0 ? 'income' : 'expense';
		const key = `${transaction.accountId ?? 'none'}:${sign}:${merchantKey}`;
		const partition = partitions.get(key) ?? [];
		partition.push(transaction);
		partitions.set(key, partition);
	}

	const candidates: RecurrenceCandidate[] = [];
	for (const items of partitions.values()) {
		if (items.length < 3) continue;
		const merchantKey = canonicalMerchantKey(items[0].description);
		const clusters = stableAmountClusters(items);
		const clusterCandidates = clusters
			.map((cluster) => candidateFromItems(cluster, merchantKey))
			.filter((candidate): candidate is RecurrenceCandidate => candidate != null);

		if (clusterCandidates.length >= 2) {
			const matched = new Set(
				clusterCandidates.flatMap((candidate) => candidate.matchedTransactionIds)
			);
			const ambiguous = items.filter((item) => !matched.has(item.id)).map((item) => item.id);
			for (const candidate of clusterCandidates) {
				candidate.ambiguousTransactionIds = ambiguous;
				candidate.name = `${candidate.name} (${Math.abs(candidate.expectedAmount).toFixed(2)})`;
			}
			candidates.push(...clusterCandidates);
			continue;
		}

		const wholeCandidate = candidateFromItems(items, merchantKey);
		if (wholeCandidate) candidates.push(wholeCandidate);
	}

	return candidates.sort((a, b) => b.score - a.score);
}
