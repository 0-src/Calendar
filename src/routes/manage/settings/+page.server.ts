import { fail } from '@sveltejs/kit';
import {
	deleteCustomTheme,
	getSettings,
	getUpgradeInfo,
	saveCustomTheme,
	updateSettings,
	type CustomTheme,
	type Theme
} from '$lib/server/repo/settings';
import {
	parseCalendarSurface,
	parseThemePalette,
	THEME_PALETTES,
	CALENDAR_SURFACES
} from '$lib/shared/themes';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const [settings, upgrade] = await Promise.all([getSettings(), getUpgradeInfo()]);
	return { settings, upgrade };
};

const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY'];
const THEMES: Theme[] = ['light', 'dark', 'system'];

export const actions: Actions = {
	saveCustomTheme: async ({ request }) => {
		const form = await request.formData();
		const name = String(form.get('name') ?? '').trim();
		const accentColor = String(form.get('accentColor') ?? '').trim();
		const appBackground = String(form.get('appBackground') ?? '').trim();
		const calendarBackground = String(form.get('calendarBackground') ?? '').trim();
		if (!name || name.length > 40) return fail(400, { error: 'Enter a theme name' });
		if (
			![accentColor, appBackground, calendarBackground].every((color) =>
				/^#[0-9a-f]{6}$/i.test(color)
			)
		) {
			return fail(400, { error: 'Theme colors must use six-digit hex values' });
		}
		const theme: CustomTheme = {
			id: crypto.randomUUID(),
			name,
			accentColor,
			appBackground,
			calendarBackground
		};
		await saveCustomTheme(theme);
		return { theme };
	},
	deleteCustomTheme: async ({ request }) => {
		const id = String((await request.formData()).get('id') ?? '');
		if (!id) return fail(400, { error: 'Invalid theme' });
		await deleteCustomTheme(id);
		return { success: true };
	},
	update: async ({ request }) => {
		const form = await request.formData();
		const currency = String(form.get('currency') ?? 'USD');
		const payPeriodAnchorDate = String(form.get('payPeriodAnchorDate') ?? '');
		const weekStartDay = String(form.get('weekStartDay') ?? '0');
		const theme = String(form.get('theme') ?? 'system') as Theme;
		const themePaletteRaw = String(form.get('themePalette') ?? 'graphite');
		const calendarSurfaceRaw = String(form.get('calendarSurface') ?? 'plain');
		const customAccentColor = String(form.get('customAccentColor') ?? '').trim();
		const customAppBackground = String(form.get('customAppBackground') ?? '').trim();
		const customCalendarBackground = String(form.get('customCalendarBackground') ?? '').trim();

		if (!CURRENCIES.includes(currency)) return fail(400, { error: 'Invalid currency' });
		if (!payPeriodAnchorDate) return fail(400, { error: 'Pay period anchor date is required' });
		if (weekStartDay !== '0' && weekStartDay !== '1') {
			return fail(400, { error: 'Invalid week start day' });
		}
		if (!THEMES.includes(theme)) return fail(400, { error: 'Invalid theme' });
		if (!THEME_PALETTES.some((palette) => palette.id === themePaletteRaw)) {
			return fail(400, { error: 'Invalid theme palette' });
		}
		if (!CALENDAR_SURFACES.some((surface) => surface.id === calendarSurfaceRaw)) {
			return fail(400, { error: 'Invalid calendar background' });
		}
		const customColors = [customAccentColor, customAppBackground, customCalendarBackground];
		if (customColors.some((color) => color && !/^#[0-9a-f]{6}$/i.test(color))) {
			return fail(400, { error: 'Custom colors must use a six-digit hex value' });
		}

		const current = await getSettings();
		await updateSettings({
			currency,
			payPeriodAnchorDate,
			weekStartDay: weekStartDay === '1' ? 1 : 0,
			theme,
			themePalette: parseThemePalette(themePaletteRaw),
			calendarSurface: parseCalendarSurface(calendarSurfaceRaw),
			customAccentColor: customAccentColor || null,
			customAppBackground: customAppBackground || null,
			customCalendarBackground: customCalendarBackground || null,
			customThemes: current.customThemes
		});
		return { success: true };
	}
};
