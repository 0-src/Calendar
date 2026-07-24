import {
	addDays,
	differenceInCalendarDays,
	endOfMonth,
	format,
	parseISO,
	startOfMonth,
	startOfWeek
} from 'date-fns';
import { getBudgets, getBudgetSpending } from './repo/budgets';

export async function getCurrentBudgetProgress(
	settings: { weekStartDay: 0 | 1; payPeriodAnchorDate: string },
	now = new Date()
) {
	const today = format(now, 'yyyy-MM-dd');
	const budgets = (await getBudgets()).filter((budget) => budget.isActive);
	const starts = budgets.map((budget) => {
		if (budget.cadence === 'monthly') return format(startOfMonth(now), 'yyyy-MM-dd');
		if (budget.cadence === 'weekly') {
			return format(startOfWeek(now, { weekStartsOn: settings.weekStartDay }), 'yyyy-MM-dd');
		}
		const anchor = parseISO(settings.payPeriodAnchorDate);
		const periodIndex = Math.floor(differenceInCalendarDays(now, anchor) / 14);
		return format(addDays(anchor, periodIndex * 14), 'yyyy-MM-dd');
	});
	const rows = budgets.length ? await getBudgetSpending([...starts].sort()[0], today) : [];

	return budgets.map((budget, index) => {
		const periodStart = starts[index];
		const periodEnd =
			budget.cadence === 'monthly'
				? format(endOfMonth(now), 'yyyy-MM-dd')
				: format(
						addDays(parseISO(periodStart), budget.cadence === 'weekly' ? 6 : 13),
						'yyyy-MM-dd'
					);
		const transactions = rows.filter(
			(row) =>
				row.date >= periodStart &&
				((row.categoryId === budget.categoryId && budget.categoryId != null) ||
					(row.groupId === budget.groupId && budget.groupId != null))
		);
		const spent = Math.abs(transactions.reduce((sum, row) => sum + row.amount, 0));
		return { ...budget, periodStart, periodEnd, spent, transactionCount: transactions.length };
	});
}
