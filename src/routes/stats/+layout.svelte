<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import ChartNoAxesCombined from '@lucide/svelte/icons/chart-no-axes-combined';
	import Gauge from '@lucide/svelte/icons/gauge';

	let { children } = $props();

	const tabs = [
		{ href: resolve('/stats'), label: 'Overview', icon: ChartNoAxesCombined },
		{ href: resolve('/stats/budgets'), label: 'Budgets', icon: Gauge }
	];
</script>

<div class="flex flex-col gap-4">
	<nav
		class="flex items-center gap-1 overflow-x-auto rounded-xl border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-800 dark:bg-zinc-950"
		aria-label="Stats sections"
	>
		{#each tabs as tab (tab.href)}
			<a
				href={tab.href}
				class="flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium {page.url
					.pathname === tab.href
					? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-100'
					: 'text-zinc-500 hover:bg-white/70 hover:text-zinc-700 dark:hover:bg-zinc-900 dark:hover:text-zinc-200'}"
			>
				<tab.icon size={14} />
				{tab.label}
			</a>
		{/each}
	</nav>
	{@render children()}
</div>
