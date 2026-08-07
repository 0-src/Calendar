<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { isTauri } from '@tauri-apps/api/core';
	import { openUrl } from '@tauri-apps/plugin-opener';
	import Monitor from '@lucide/svelte/icons/monitor';
	import Moon from '@lucide/svelte/icons/moon';
	import Palette from '@lucide/svelte/icons/palette';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Save from '@lucide/svelte/icons/save';
	import Sun from '@lucide/svelte/icons/sun';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import DatabaseBackup from '@lucide/svelte/icons/database-backup';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import { CALENDAR_SURFACES, THEME_PALETTES } from '$lib/shared/themes';
	import CustomSelect from '$lib/components/CustomSelect.svelte';
	import CustomSwitch from '$lib/components/CustomSwitch.svelte';
	import { postActionData } from '$lib/shared/actions';
	import { showToast } from '$lib/shared/toast.svelte';
	import { confirmAction } from '$lib/shared/confirm.svelte';
	import type { CustomTheme } from '$lib/shared/themes';

	let { data }: { data: import('./$types').PageData } = $props();

	let currency = $state(untrack(() => data.settings.currency));
	let payPeriodAnchorDate = $state(untrack(() => data.settings.payPeriodAnchorDate));
	let weekStartDay = $state(untrack(() => String(data.settings.weekStartDay)));
	let theme = $state(untrack(() => data.settings.theme));
	let themePalette = $state(untrack(() => data.settings.themePalette));
	let calendarSurface = $state(untrack(() => data.settings.calendarSurface));
	let customizeColors = $state(
		untrack(
			() =>
				data.settings.customAccentColor != null ||
				data.settings.customAppBackground != null ||
				data.settings.customCalendarBackground != null
		)
	);
	let customAccentColor = $state(untrack(() => data.settings.customAccentColor ?? '#52525b'));
	let customAppBackground = $state(untrack(() => data.settings.customAppBackground ?? '#fafafa'));
	let customCalendarBackground = $state(
		untrack(() => data.settings.customCalendarBackground ?? '#ffffff')
	);
	let submitting = $state(false);
	let saved = $state(false);
	let errorMessage = $state<string | null>(null);
	let customThemes = $state<CustomTheme[]>(untrack(() => [...data.settings.customThemes]));

	async function openReleases() {
		if (!isTauri()) {
			window.open(data.upgrade.releasesUrl, '_blank', 'noopener,noreferrer');
			return;
		}

		try {
			await openUrl(data.upgrade.releasesUrl);
		} catch {
			showToast('Could not open the Calendar releases page');
		}
	}
	let customThemeName = $state('');
	let savingTheme = $state(false);

	const currencies = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY'];
	const selectedPalette = $derived(
		THEME_PALETTES.find((palette) => palette.id === themePalette) ?? THEME_PALETTES[0]
	);
	const selectedSurface = $derived(
		CALENDAR_SURFACES.find((surface) => surface.id === calendarSurface) ?? CALENDAR_SURFACES[0]
	);
	const previewDark = $derived(
		theme === 'dark' ||
			(theme === 'system' &&
				typeof window !== 'undefined' &&
				window.matchMedia('(prefers-color-scheme: dark)').matches)
	);
	const previewBackground = $derived(
		customizeColors
			? customAppBackground
			: previewDark
				? selectedPalette.darkBackground
				: selectedPalette.lightBackground
	);
	const previewCalendarBase = $derived(
		customizeColors
			? customCalendarBackground
			: previewDark
				? selectedPalette.darkCalendar
				: selectedPalette.lightCalendar
	);
	const previewAccent = $derived(customizeColors ? customAccentColor : selectedPalette.accent);
	const customColorsValid = $derived(
		!customizeColors ||
			[customAccentColor, customAppBackground, customCalendarBackground].every((color) =>
				/^#[0-9a-f]{6}$/i.test(color)
			)
	);
	const inputClass =
		'rounded-md border border-zinc-200 px-3 py-2 text-sm font-normal text-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100';

	function resetCustomColors() {
		customAccentColor = selectedPalette.accent;
		customAppBackground = previewDark
			? selectedPalette.darkBackground
			: selectedPalette.lightBackground;
		customCalendarBackground = previewDark
			? selectedPalette.darkCalendar
			: selectedPalette.lightCalendar;
	}

	function selectCustomTheme(savedTheme: CustomTheme) {
		customizeColors = true;
		customAccentColor = savedTheme.accentColor;
		customAppBackground = savedTheme.appBackground;
		customCalendarBackground = savedTheme.calendarBackground;
	}

	async function saveCurrentTheme() {
		if (!customColorsValid || !customThemeName.trim()) return;
		savingTheme = true;
		const form = new FormData();
		form.set('name', customThemeName.trim());
		form.set('accentColor', customAccentColor);
		form.set('appBackground', customAppBackground);
		form.set('calendarBackground', customCalendarBackground);
		const result = await postActionData<{ theme: CustomTheme }>(
			'?/saveCustomTheme',
			form,
			'Could not save the theme'
		);
		savingTheme = false;
		if (!result) return;
		customThemes.push(result.theme);
		customThemeName = '';
		showToast(`Saved "${result.theme.name}"`);
	}

	async function removeCustomTheme(themeToRemove: CustomTheme) {
		const confirmed = await confirmAction({
			title: `Delete "${themeToRemove.name}"?`,
			message: 'Your currently applied colors will not change.',
			confirmLabel: 'Delete theme',
			danger: true
		});
		if (!confirmed) return;
		const form = new FormData();
		form.set('id', themeToRemove.id);
		const result = await postActionData<{ success: true }>(
			'?/deleteCustomTheme',
			form,
			'Could not delete the theme'
		);
		if (!result) return;
		customThemes = customThemes.filter((theme) => theme.id !== themeToRemove.id);
	}
</script>

<div class="flex flex-col gap-4">
	<div>
		<h1 class="text-lg font-semibold">Settings</h1>
		<p class="mt-0.5 text-sm text-zinc-500">Make the workspace feel like yours.</p>
	</div>

	<form
		method="POST"
		action="?/update"
		use:enhance={() => {
			submitting = true;
			saved = false;
			errorMessage = null;
			return async ({ result, update }) => {
				submitting = false;
				if (result.type === 'failure') {
					errorMessage = (result.data?.error as string) ?? 'Something went wrong';
				} else {
					saved = true;
					await update();
				}
			};
		}}
		class="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]"
	>
		<input type="hidden" name="theme" value={theme} />
		<input type="hidden" name="themePalette" value={themePalette} />
		<input type="hidden" name="calendarSurface" value={calendarSurface} />
		<input
			type="hidden"
			name="customAccentColor"
			value={customizeColors ? customAccentColor : ''}
		/>
		<input
			type="hidden"
			name="customAppBackground"
			value={customizeColors ? customAppBackground : ''}
		/>
		<input
			type="hidden"
			name="customCalendarBackground"
			value={customizeColors ? customCalendarBackground : ''}
		/>

		<div class="flex flex-col gap-4">
			{#if errorMessage}
				<p class="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">{errorMessage}</p>
			{/if}
			{#if saved}
				<p class="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700">Settings saved.</p>
			{/if}

			<section class="flex flex-col gap-4 rounded-xl border border-zinc-200 bg-white p-5">
				<div class="flex items-center gap-2">
					<Palette size={16} class="text-zinc-400" />
					<div>
						<h2 class="text-sm font-semibold text-zinc-900">Appearance</h2>
						<p class="text-xs text-zinc-500">Choose the mood and contrast of the app.</p>
					</div>
				</div>

				<div>
					<p class="mb-2 text-xs font-medium text-zinc-600">Brightness</p>
					<div class="grid grid-cols-3 gap-2">
						{#each [{ id: 'system', label: 'System', icon: Monitor }, { id: 'light', label: 'Light', icon: Sun }, { id: 'dark', label: 'Dark', icon: Moon }] as option (option.id)}
							<button
								type="button"
								class="flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium {theme ===
								option.id
									? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
									: 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800'}"
								onclick={() => (theme = option.id as typeof theme)}
							>
								<option.icon size={14} />
								{option.label}
							</button>
						{/each}
					</div>
				</div>

				<div>
					<p class="mb-2 text-xs font-medium text-zinc-600">Palette</p>
					<div class="grid gap-2 sm:grid-cols-2">
						{#each THEME_PALETTES as palette (palette.id)}
							<button
								type="button"
								class="flex items-center gap-3 rounded-xl border p-3 text-left {themePalette ===
								palette.id
									? 'border-zinc-900 ring-1 ring-zinc-900 dark:border-zinc-100 dark:ring-zinc-100'
									: 'border-zinc-200 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800'}"
								onclick={() => (themePalette = palette.id)}
							>
								<span
									class="h-8 w-8 shrink-0 rounded-lg shadow-inner"
									style="background: linear-gradient(135deg, {palette.lightBackground} 50%, {palette.accent} 50%);"
								></span>
								<span class="min-w-0 flex-1">
									<span class="block text-sm font-semibold text-zinc-900">{palette.name}</span>
									<span class="block text-xs text-zinc-500">{palette.description}</span>
								</span>
								<span
									class="h-2 w-2 shrink-0 rounded-full {themePalette === palette.id
										? 'bg-[var(--theme-accent)]'
										: 'bg-transparent'}"
								></span>
							</button>
						{/each}
					</div>
				</div>

				<div>
					<p class="mb-2 text-xs font-medium text-zinc-600">Calendar background</p>
					<div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
						{#each CALENDAR_SURFACES as surface (surface.id)}
							<button
								type="button"
								class="rounded-lg border px-2 py-2 text-left {calendarSurface === surface.id
									? 'border-zinc-900 ring-1 ring-zinc-900 dark:border-zinc-100 dark:ring-zinc-100'
									: 'border-zinc-200 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800'}"
								onclick={() => (calendarSurface = surface.id)}
							>
								<span class="block text-xs font-semibold text-zinc-900">{surface.name}</span>
								<span class="mt-0.5 block text-[10px] leading-tight text-zinc-400"
									>{surface.description}</span
								>
							</button>
						{/each}
					</div>
				</div>

				<div class="rounded-xl border border-zinc-200 p-3 dark:border-zinc-700">
					<div class="flex items-center justify-between gap-3">
						<div>
							<p class="text-xs font-semibold text-zinc-900">Fine-tune colors</p>
							<p class="text-[11px] text-zinc-500">Override the preset with exact values.</p>
						</div>
						<CustomSwitch bind:checked={customizeColors} label="Fine-tune theme colors" />
					</div>
					{#if customizeColors}
						<div class="mt-3 grid gap-3 sm:grid-cols-3">
							<label class="text-[11px] font-medium text-zinc-500">
								Accent
								<span
									class="mt-1 flex items-center gap-2 rounded-lg border border-zinc-200 bg-white p-1.5 dark:border-zinc-700 dark:bg-zinc-800"
								>
									<input
										type="color"
										bind:value={customAccentColor}
										class="h-7 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
										aria-label="Accent color"
									/>
									<input
										type="text"
										bind:value={customAccentColor}
										maxlength="7"
										class="min-w-0 flex-1 bg-transparent font-mono text-xs text-zinc-700 outline-none dark:text-zinc-200"
										aria-label="Accent hex value"
									/>
								</span>
							</label>
							<label class="text-[11px] font-medium text-zinc-500">
								App background
								<span
									class="mt-1 flex items-center gap-2 rounded-lg border border-zinc-200 bg-white p-1.5 dark:border-zinc-700 dark:bg-zinc-800"
								>
									<input
										type="color"
										bind:value={customAppBackground}
										class="h-7 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
										aria-label="App background color"
									/>
									<input
										type="text"
										bind:value={customAppBackground}
										maxlength="7"
										class="min-w-0 flex-1 bg-transparent font-mono text-xs text-zinc-700 outline-none dark:text-zinc-200"
										aria-label="App background hex value"
									/>
								</span>
							</label>
							<label class="text-[11px] font-medium text-zinc-500">
								Calendar
								<span
									class="mt-1 flex items-center gap-2 rounded-lg border border-zinc-200 bg-white p-1.5 dark:border-zinc-700 dark:bg-zinc-800"
								>
									<input
										type="color"
										bind:value={customCalendarBackground}
										class="h-7 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
										aria-label="Calendar background color"
									/>
									<input
										type="text"
										bind:value={customCalendarBackground}
										maxlength="7"
										class="min-w-0 flex-1 bg-transparent font-mono text-xs text-zinc-700 outline-none dark:text-zinc-200"
										aria-label="Calendar background hex value"
									/>
								</span>
							</label>
						</div>
						<button
							type="button"
							class="mt-3 flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
							onclick={resetCustomColors}
						>
							<RotateCcw size={12} /> Reset to {selectedPalette.name}
						</button>
						{#if !customColorsValid}
							<p class="mt-2 text-[11px] text-red-600">
								Use a six-digit value such as #3b82f6 for each color.
							</p>
						{/if}
					{/if}
				</div>

				<div>
					<div class="mb-2">
						<p class="text-xs font-semibold text-zinc-900">My themes</p>
						<p class="text-[11px] text-zinc-500">Save exact colors and return to them later.</p>
					</div>
					{#if customThemes.length > 0}
						<div class="mb-3 grid gap-2 sm:grid-cols-2">
							{#each customThemes as savedTheme (savedTheme.id)}
								<div
									class="flex items-center rounded-xl border border-zinc-200 dark:border-zinc-700"
								>
									<button
										type="button"
										class="flex min-w-0 flex-1 items-center gap-3 rounded-l-xl p-2.5 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800"
										onclick={() => selectCustomTheme(savedTheme)}
									>
										<span class="flex shrink-0 -space-x-1">
											<span
												class="h-6 w-6 rounded-full border-2 border-white dark:border-zinc-900"
												style="background-color: {savedTheme.appBackground};"
											></span>
											<span
												class="h-6 w-6 rounded-full border-2 border-white dark:border-zinc-900"
												style="background-color: {savedTheme.calendarBackground};"
											></span>
											<span
												class="h-6 w-6 rounded-full border-2 border-white dark:border-zinc-900"
												style="background-color: {savedTheme.accentColor};"
											></span>
										</span>
										<span class="truncate text-xs font-semibold text-zinc-800 dark:text-zinc-200">
											{savedTheme.name}
										</span>
									</button>
									<button
										type="button"
										class="mr-1 rounded-lg p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
										aria-label="Delete {savedTheme.name}"
										onclick={() => removeCustomTheme(savedTheme)}
									>
										<Trash2 size={13} />
									</button>
								</div>
							{/each}
						</div>
					{/if}
					<div class="flex gap-2">
						<input
							type="text"
							bind:value={customThemeName}
							maxlength="40"
							placeholder="Theme name"
							class="min-w-0 flex-1 rounded-lg border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
						/>
						<button
							type="button"
							disabled={!customizeColors ||
								!customColorsValid ||
								!customThemeName.trim() ||
								savingTheme}
							class="flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-2 text-xs font-medium text-white disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900"
							onclick={saveCurrentTheme}
						>
							<Save size={13} />
							{savingTheme ? 'Saving…' : 'Save theme'}
						</button>
					</div>
				</div>
			</section>

			<section class="grid gap-4 rounded-xl border border-zinc-200 bg-white p-5 sm:grid-cols-2">
				<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
					Currency
					<CustomSelect
						name="currency"
						bind:value={currency}
						label="Currency"
						options={currencies.map((item) => ({ value: item, label: item }))}
					/>
				</label>
				<div>
					<p class="mb-1 text-xs font-medium text-zinc-600">Week starts on</p>
					<div class="grid grid-cols-2 gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-zinc-800">
						{#each [{ value: '0', label: 'Sunday' }, { value: '1', label: 'Monday' }] as option (option.value)}
							<button
								type="button"
								class="rounded-md px-2 py-1.5 text-xs font-medium {weekStartDay === option.value
									? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-zinc-100'
									: 'text-zinc-500'}"
								onclick={() => (weekStartDay = option.value)}
							>
								{option.label}
							</button>
						{/each}
					</div>
					<input type="hidden" name="weekStartDay" value={weekStartDay} />
				</div>
				<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600 sm:col-span-2">
					Pay period anchor date
					<input
						type="date"
						name="payPeriodAnchorDate"
						bind:value={payPeriodAnchorDate}
						required
						class={inputClass}
					/>
					<span class="text-[11px] font-normal text-zinc-400">
						Any date that starts one of your pay periods.
					</span>
				</label>
			</section>

			<button
				type="submit"
				disabled={submitting || !customColorsValid}
				class="self-start rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
			>
				{submitting ? 'Saving…' : 'Save customization'}
			</button>
		</div>

		<aside class="sticky top-28 rounded-xl border border-zinc-200 bg-white p-4">
			<div class="mb-3">
				<p class="text-sm font-semibold text-zinc-900">Live preview</p>
				<p class="text-xs text-zinc-500">Changes appear here before you save.</p>
			</div>
			<div
				class="overflow-hidden rounded-xl border shadow-sm transition-colors"
				style="background-color: {previewBackground}; border-color: {previewAccent}33;"
			>
				<div
					class="flex items-center justify-between border-b px-3 py-2"
					style="background-color: {previewCalendarBase}; border-color: {previewAccent}22; color: {previewDark
						? '#f4f4f5'
						: '#18181b'};"
				>
					<span class="text-xs font-semibold">July 2026</span>
					<span class="h-2 w-12 rounded-full" style="background-color: {previewAccent};"></span>
				</div>
				<div class="grid grid-cols-3 gap-px p-3">
					{#each [21, 22, 23, 24, 25, 26] as day, index (day)}
						<div
							class="flex h-16 flex-col gap-1 rounded-md border p-1.5"
							style="background-color: color-mix(in srgb, {previewCalendarBase} {100 -
								selectedSurface.strength *
									14}%, {previewAccent}); border-color: {previewAccent}22; color: {previewDark
								? '#d4d4d8'
								: '#3f3f46'};"
						>
							<span class="text-[9px]">{day}</span>
							{#if index === 1 || index === 3}
								<span
									class="h-3 rounded-sm"
									style="background-color: {previewAccent}; opacity: 0.75;"
								></span>
							{/if}
							{#if index === 3}
								<span class="h-3 rounded-sm bg-violet-500/70"></span>
							{/if}
						</div>
					{/each}
				</div>
			</div>
			<div class="mt-3 flex items-center justify-between text-xs text-zinc-500">
				<span>{selectedPalette.name}</span>
				<span>{selectedSurface.name} calendar</span>
			</div>
		</aside>
	</form>
</div>

<section class="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-5">
	<div class="flex flex-wrap items-start justify-between gap-3">
		<div class="flex items-center gap-2">
			<DatabaseBackup size={16} class="text-zinc-400" />
			<div>
				<h2 class="text-sm font-semibold text-zinc-900">Updates and data safety</h2>
				<p class="text-xs text-zinc-500">Calendar version {data.upgrade.currentVersion}</p>
			</div>
		</div>
		<button
			type="button"
			onclick={openReleases}
			class="flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
		>
			Find updates <ExternalLink size={12} />
		</button>
	</div>
	<p class="text-xs leading-relaxed text-zinc-500">
		Installing a newer Calendar version keeps the database in the app-data folder. On the first
		launch of a new version, Calendar backs up the existing database before applying migrations.
	</p>
	{#if data.upgrade.lastBackupPath}
		<div class="rounded-lg bg-zinc-50 px-3 py-2 text-[11px] text-zinc-500 dark:bg-zinc-950">
			<p class="font-medium text-zinc-600 dark:text-zinc-300">
				Last upgrade backup
				{#if data.upgrade.lastUpgradeFromVersion}
					· from {data.upgrade.lastUpgradeFromVersion}
				{/if}
				{#if data.upgrade.lastBackupAt}
					· {new Date(data.upgrade.lastBackupAt).toLocaleString()}
				{/if}
			</p>
			<p class="mt-0.5 break-all">{data.upgrade.lastBackupPath}</p>
		</div>
	{/if}
</section>
