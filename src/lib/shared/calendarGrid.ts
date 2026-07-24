import {
	endOfMonth,
	startOfWeek,
	endOfWeek,
	eachDayOfInterval,
	isSameMonth,
	isSameDay,
	format,
	addMonths
} from 'date-fns';

export interface CalendarDay {
	date: string; // 'yyyy-MM-dd'
	inCurrentMonth: boolean;
	isToday: boolean;
}

export interface MonthGrid {
	year: number;
	month: number; // 1-indexed
	monthStart: string;
	monthEnd: string;
	gridStart: string;
	gridEnd: string;
	days: CalendarDay[];
	prev: { year: number; month: number };
	next: { year: number; month: number };
}

export function getMonthGrid(year: number, month: number, weekStartsOn: 0 | 1 = 0): MonthGrid {
	const monthStartDate = new Date(year, month - 1, 1);
	const monthEndDate = endOfMonth(monthStartDate);
	const gridStartDate = startOfWeek(monthStartDate, { weekStartsOn });
	const gridEndDate = endOfWeek(monthEndDate, { weekStartsOn });
	const today = new Date();

	const days = eachDayOfInterval({ start: gridStartDate, end: gridEndDate }).map((d) => ({
		date: format(d, 'yyyy-MM-dd'),
		inCurrentMonth: isSameMonth(d, monthStartDate),
		isToday: isSameDay(d, today)
	}));

	const prevMonth = addMonths(monthStartDate, -1);
	const nextMonth = addMonths(monthStartDate, 1);

	return {
		year,
		month,
		monthStart: format(monthStartDate, 'yyyy-MM-dd'),
		monthEnd: format(monthEndDate, 'yyyy-MM-dd'),
		gridStart: format(gridStartDate, 'yyyy-MM-dd'),
		gridEnd: format(gridEndDate, 'yyyy-MM-dd'),
		days,
		prev: { year: prevMonth.getFullYear(), month: prevMonth.getMonth() + 1 },
		next: { year: nextMonth.getFullYear(), month: nextMonth.getMonth() + 1 }
	};
}
