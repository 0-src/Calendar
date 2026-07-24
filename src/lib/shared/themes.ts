export type ThemePalette = 'graphite' | 'ocean' | 'forest' | 'sunset' | 'plum';
export type CalendarSurface = 'plain' | 'tinted' | 'soft' | 'contrast';

export interface CustomTheme {
	id: string;
	name: string;
	accentColor: string;
	appBackground: string;
	calendarBackground: string;
}

export const THEME_PALETTES: {
	id: ThemePalette;
	name: string;
	description: string;
	accent: string;
	lightBackground: string;
	darkBackground: string;
	lightCalendar: string;
	darkCalendar: string;
}[] = [
	{
		id: 'graphite',
		name: 'Graphite',
		description: 'Quiet and neutral',
		accent: '#52525b',
		lightBackground: '#fafafa',
		darkBackground: '#09090b',
		lightCalendar: '#ffffff',
		darkCalendar: '#18181b'
	},
	{
		id: 'ocean',
		name: 'Ocean',
		description: 'Cool and focused',
		accent: '#0284c7',
		lightBackground: '#f0f9ff',
		darkBackground: '#07151f',
		lightCalendar: '#f8fcff',
		darkCalendar: '#0c1c28'
	},
	{
		id: 'forest',
		name: 'Forest',
		description: 'Calm and grounded',
		accent: '#15803d',
		lightBackground: '#f3faf5',
		darkBackground: '#08150d',
		lightCalendar: '#fbfefb',
		darkCalendar: '#102018'
	},
	{
		id: 'sunset',
		name: 'Sunset',
		description: 'Warm and comfortable',
		accent: '#ea580c',
		lightBackground: '#fff8f1',
		darkBackground: '#1c100a',
		lightCalendar: '#fffcf8',
		darkCalendar: '#26170f'
	},
	{
		id: 'plum',
		name: 'Plum',
		description: 'Rich and expressive',
		accent: '#9333ea',
		lightBackground: '#faf5ff',
		darkBackground: '#160b1d',
		lightCalendar: '#fdfaff',
		darkCalendar: '#21112b'
	}
];

export const CALENDAR_SURFACES: {
	id: CalendarSurface;
	name: string;
	description: string;
	strength: number;
}[] = [
	{ id: 'plain', name: 'Plain', description: 'Clean white or charcoal', strength: 0 },
	{ id: 'tinted', name: 'Tinted', description: 'A hint of your palette', strength: 0.35 },
	{ id: 'soft', name: 'Soft', description: 'More relaxed color', strength: 0.65 },
	{ id: 'contrast', name: 'Contrast', description: 'Strong calendar separation', strength: 1 }
];

export function parseThemePalette(value: string | undefined): ThemePalette {
	return THEME_PALETTES.some((palette) => palette.id === value)
		? (value as ThemePalette)
		: 'graphite';
}

export function parseCalendarSurface(value: string | undefined): CalendarSurface {
	return CALENDAR_SURFACES.some((surface) => surface.id === value)
		? (value as CalendarSurface)
		: 'plain';
}

export function parseCustomThemes(value: string | undefined): CustomTheme[] {
	if (!value) return [];
	try {
		const parsed = JSON.parse(value);
		if (!Array.isArray(parsed)) return [];
		return parsed.filter(
			(theme): theme is CustomTheme =>
				typeof theme?.id === 'string' &&
				typeof theme?.name === 'string' &&
				[theme.accentColor, theme.appBackground, theme.calendarBackground].every(
					(color) => typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)
				)
		);
	} catch {
		return [];
	}
}
