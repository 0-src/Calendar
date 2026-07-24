<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import './layout.css';
	import logo from '$lib/assets/calendar-mark.svg';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { setDefaultCurrency } from '$lib/shared/format';
	import Toasts from '$lib/components/Toasts.svelte';
	import ConfirmDialog from '$lib/components/ConfirmDialog.svelte';
	import WindowControls from '$lib/components/WindowControls.svelte';

	let { data, children } = $props();

	// Runs during SSR render (and client init) so formatCurrency has the right
	// default before any child renders; the effect keeps it current after
	// settings changes.
	setDefaultCurrency(untrack(() => data.currency));
	$effect.pre(() => {
		setDefaultCurrency(data.currency);
	});

	$effect(() => {
		const theme = data.theme;
		const root = document.documentElement;
		const media = window.matchMedia('(prefers-color-scheme: dark)');
		const apply = () => {
			const dark = theme === 'dark' || (theme === 'system' && media.matches);
			root.classList.toggle('dark', dark);
		};
		apply();
		media.addEventListener('change', apply);
		return () => media.removeEventListener('change', apply);
	});

	$effect(() => {
		const root = document.documentElement;
		root.dataset.palette = data.themePalette;
		root.dataset.calendarSurface = data.calendarSurface;
		const overrides = {
			'--theme-accent': data.customAccentColor,
			'--app-background': data.customAppBackground,
			'--calendar-background': data.customCalendarBackground
		};
		for (const [property, value] of Object.entries(overrides)) {
			if (value) root.style.setProperty(property, value);
			else root.style.removeProperty(property);
		}
	});

	const navItems = [
		{ href: resolve('/calendar/[[year]]/[[month]]', {}), match: '/calendar', label: 'Calendar' },
		{ href: resolve('/manage/transactions'), match: '/manage', label: 'Manage' },
		{ href: resolve('/import'), match: '/import', label: 'Import' },
		{ href: resolve('/stats'), match: '/stats', label: 'Stats' }
	];

	onMount(async () => {
		if ('__TAURI_INTERNALS__' in window) {
			const { invoke } = await import('@tauri-apps/api/core');
			// Wait until layout, CSS, and the selected theme have reached the
			// compositor. Revealing on mount itself can expose an unpainted
			// webview for a frame (or longer on a cold development build).
			await document.fonts.ready;
			await new Promise<void>((resolveFrame) =>
				requestAnimationFrame(() => requestAnimationFrame(() => resolveFrame()))
			);
			await invoke('close_splashscreen');
		}
	});
</script>

<svelte:head>
	<title>Calendar</title>
	<link rel="icon" href={logo} />
</svelte:head>

<div
	class="app-shell flex h-screen flex-col overflow-hidden text-zinc-900 dark:text-zinc-100 {data.theme ===
	'dark'
		? 'dark'
		: ''}"
	data-palette={data.themePalette}
	data-calendar-surface={data.calendarSurface}
	style:--theme-accent={data.customAccentColor}
	style:--app-background={data.customAppBackground}
	style:--calendar-background={data.customCalendarBackground}
>
	<div class="z-50 shrink-0">
		<WindowControls />
		<header class="app-header border-b border-zinc-200 dark:border-zinc-800">
			<div class="mx-auto flex max-w-6xl items-center px-4 py-3 sm:px-6">
				<nav class="-mx-1 flex max-w-full gap-1 overflow-x-auto px-1">
					{#each navItems as item (item.href)}
						<a
							href={item.href}
							class="rounded-md px-3 py-1.5 text-sm font-medium transition-colors {page.url.pathname.startsWith(
								item.match
							)
								? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
								: 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'}"
						>
							{item.label}
						</a>
					{/each}
				</nav>
			</div>
		</header>
	</div>
	<div class="min-h-0 flex-1 overflow-y-auto overscroll-contain">
		<main class="mx-auto w-full max-w-6xl px-4 py-4 sm:px-6 sm:py-6">
			{@render children()}
		</main>
	</div>
</div>

<Toasts />
<ConfirmDialog />
