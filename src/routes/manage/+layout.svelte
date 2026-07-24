<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import ArrowLeftRight from '@lucide/svelte/icons/arrow-left-right';
	import CreditCard from '@lucide/svelte/icons/credit-card';
	import FolderTree from '@lucide/svelte/icons/folder-tree';
	import Gauge from '@lucide/svelte/icons/gauge';
	import Repeat2 from '@lucide/svelte/icons/repeat-2';
	import Settings2 from '@lucide/svelte/icons/settings-2';

	let { children } = $props();

	const tabs = [
		{ href: resolve('/manage/transactions'), label: 'Transactions', icon: ArrowLeftRight },
		{ href: resolve('/manage/categories'), label: 'Categories', icon: FolderTree },
		{ href: resolve('/manage/budgets'), label: 'Budgets', icon: Gauge },
		{ href: resolve('/manage/recurring'), label: 'Recurring', icon: Repeat2 },
		{ href: resolve('/manage/accounts'), label: 'Accounts', icon: CreditCard },
		{ href: resolve('/manage/settings'), label: 'Settings', icon: Settings2 }
	];
</script>

<div class="flex flex-col gap-4">
	<div
		class="flex items-center gap-1 overflow-x-auto rounded-xl border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-800 dark:bg-zinc-950"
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
	</div>
	{@render children()}
</div>
