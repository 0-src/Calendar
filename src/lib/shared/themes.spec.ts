import { describe, expect, it } from 'vitest';
import { parseCalendarSurface, parseCustomThemes, parseThemePalette } from './themes';

describe('theme preferences', () => {
	it('accepts known palette and calendar values', () => {
		expect(parseThemePalette('ocean')).toBe('ocean');
		expect(parseCalendarSurface('soft')).toBe('soft');
	});

	it('falls back safely when saved values are unknown', () => {
		expect(parseThemePalette('neon')).toBe('graphite');
		expect(parseCalendarSurface('transparent')).toBe('plain');
	});

	it('keeps valid saved themes and discards malformed entries', () => {
		const themes = parseCustomThemes(
			JSON.stringify([
				{
					id: 'mine',
					name: 'Mine',
					accentColor: '#123456',
					appBackground: '#abcdef',
					calendarBackground: '#fedcba'
				},
				{ id: 'broken', name: 'Broken', accentColor: 'red' }
			])
		);
		expect(themes.map((theme) => theme.id)).toEqual(['mine']);
		expect(parseCustomThemes('not json')).toEqual([]);
	});
});
