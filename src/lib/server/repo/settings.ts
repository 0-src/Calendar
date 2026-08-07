import { db } from '../db';
import { settings } from '../db/schema';
import {
	parseCalendarSurface,
	parseCustomThemes,
	parseThemePalette,
	type CalendarSurface,
	type CustomTheme,
	type ThemePalette
} from '$lib/shared/themes';
import { APP_VERSION, RELEASES_URL } from '$lib/server/appInfo';

export type Theme = 'light' | 'dark' | 'system';

export type { CustomTheme } from '$lib/shared/themes';

export interface AppSettings {
	currency: string;
	payPeriodAnchorDate: string;
	weekStartDay: 0 | 1;
	theme: Theme;
	themePalette: ThemePalette;
	calendarSurface: CalendarSurface;
	customAccentColor: string | null;
	customAppBackground: string | null;
	customCalendarBackground: string | null;
	customThemes: CustomTheme[];
}

export interface UpgradeInfo {
	currentVersion: string;
	lastBackupPath: string | null;
	lastBackupAt: string | null;
	lastUpgradeFromVersion: string | null;
	releasesUrl: string;
}

function parseTheme(value: string | undefined): Theme {
	return value === 'light' || value === 'dark' ? value : 'system';
}

export async function getSettings(): Promise<AppSettings> {
	const rows = await db.select().from(settings);
	const map = new Map(rows.map((r) => [r.key, r.value]));
	return {
		currency: map.get('currency') ?? 'USD',
		payPeriodAnchorDate: map.get('pay_period_anchor_date') ?? new Date().toISOString().slice(0, 10),
		weekStartDay: map.get('week_start_day') === '1' ? 1 : 0,
		theme: parseTheme(map.get('theme')),
		themePalette: parseThemePalette(map.get('theme_palette')),
		calendarSurface: parseCalendarSurface(map.get('calendar_surface')),
		customAccentColor: map.get('custom_accent_color') || null,
		customAppBackground: map.get('custom_app_background') || null,
		customCalendarBackground: map.get('custom_calendar_background') || null,
		customThemes: parseCustomThemes(map.get('custom_themes'))
	};
}

export async function getUpgradeInfo(): Promise<UpgradeInfo> {
	const rows = await db.select().from(settings);
	const map = new Map(rows.map((row) => [row.key, row.value]));
	return {
		currentVersion: APP_VERSION,
		lastBackupPath: map.get('last_upgrade_backup_path') ?? null,
		lastBackupAt: map.get('last_upgrade_backup_at') ?? null,
		lastUpgradeFromVersion: map.get('last_upgrade_from_version') ?? null,
		releasesUrl: RELEASES_URL
	};
}

export async function updateSettings(input: AppSettings): Promise<void> {
	const entries: [string, string][] = [
		['currency', input.currency],
		['pay_period_anchor_date', input.payPeriodAnchorDate],
		['week_start_day', String(input.weekStartDay)],
		['theme', input.theme],
		['theme_palette', input.themePalette],
		['calendar_surface', input.calendarSurface],
		['custom_accent_color', input.customAccentColor ?? ''],
		['custom_app_background', input.customAppBackground ?? ''],
		['custom_calendar_background', input.customCalendarBackground ?? ''],
		['custom_themes', JSON.stringify(input.customThemes)]
	];

	for (const [key, value] of entries) {
		await db
			.insert(settings)
			.values({ key, value })
			.onConflictDoUpdate({ target: settings.key, set: { value } });
	}
}

export async function saveCustomTheme(theme: CustomTheme): Promise<void> {
	const current = await getSettings();
	const customThemes = [...current.customThemes.filter((item) => item.id !== theme.id), theme];
	await updateSettings({ ...current, customThemes });
}

export async function deleteCustomTheme(id: string): Promise<void> {
	const current = await getSettings();
	await updateSettings({
		...current,
		customThemes: current.customThemes.filter((theme) => theme.id !== id)
	});
}
