import { describe, expect, it } from 'vitest';
import { getMonthGrid } from './calendarGrid';

describe('getMonthGrid', () => {
	it('uses Sunday boundaries by default', () => {
		const grid = getMonthGrid(2026, 7);
		expect(grid.gridStart).toBe('2026-06-28');
		expect(grid.gridEnd).toBe('2026-08-01');
	});

	it('uses Monday boundaries when configured', () => {
		const grid = getMonthGrid(2026, 7, 1);
		expect(grid.gridStart).toBe('2026-06-29');
		expect(grid.gridEnd).toBe('2026-08-02');
	});

	it('returns adjacent-month navigation across a year boundary', () => {
		const grid = getMonthGrid(2026, 1);
		expect(grid.prev).toEqual({ year: 2025, month: 12 });
		expect(grid.next).toEqual({ year: 2026, month: 2 });
	});
});
