import { getSettings } from '$lib/server/repo/settings';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async () => {
	const settings = await getSettings();
	return {
		currency: settings.currency,
		weekStartDay: settings.weekStartDay,
		payPeriodAnchorDate: settings.payPeriodAnchorDate,
		theme: settings.theme,
		themePalette: settings.themePalette,
		calendarSurface: settings.calendarSurface,
		customAccentColor: settings.customAccentColor,
		customAppBackground: settings.customAppBackground,
		customCalendarBackground: settings.customCalendarBackground
	};
};
