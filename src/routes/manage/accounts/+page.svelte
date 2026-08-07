<script lang="ts">
	import { resolve } from '$app/paths';
	import Banknote from '@lucide/svelte/icons/banknote';
	import CreditCard from '@lucide/svelte/icons/credit-card';
	import Landmark from '@lucide/svelte/icons/landmark';
	import Plus from '@lucide/svelte/icons/plus';
	import WalletCards from '@lucide/svelte/icons/wallet-cards';
	import AccountDialog from '$lib/components/AccountDialog.svelte';

	let { data }: { data: import('./$types').PageData } = $props();

	let dialog: ReturnType<typeof AccountDialog>;

	const typeLabels: Record<string, string> = {
		checking: 'Checking',
		savings: 'Savings',
		credit: 'Credit Card',
		cash: 'Cash',
		other: 'Other'
	};

	const typeIcons = {
		checking: Landmark,
		savings: Landmark,
		credit: CreditCard,
		cash: Banknote,
		other: WalletCards
	};
</script>

<div class="flex flex-col gap-4">
	<div class="flex items-center justify-between">
		<h1 class="text-lg font-semibold">Accounts</h1>
		<button
			type="button"
			class="flex items-center gap-1 rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white"
			onclick={() => dialog.openCreate()}
		>
			<Plus size={14} /> Add account
		</button>
	</div>

	{#if data.accounts.length === 0}
		<p
			class="rounded-lg border border-dashed border-zinc-200 bg-white p-6 text-center text-sm text-zinc-400"
		>
			No accounts yet. Accounts are optional — transactions can exist without one.
		</p>
	{:else}
		<div class="grid gap-3 sm:grid-cols-2">
			<!-- eslint-disable svelte/no-navigation-without-resolve -- query string is appended to a resolved route -->
			{#each data.accounts as a (a.id)}
				{@const AccountIcon = typeIcons[a.type]}
				<article
					class="group flex items-center gap-4 rounded-xl border border-zinc-200 bg-white p-4 transition-all hover:-translate-y-0.5 hover:shadow-sm"
				>
					<span
						class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
						style="background-color: {a.color ?? '#6b7280'}1A; color: {a.color ?? '#6b7280'};"
					>
						<AccountIcon size={20} />
					</span>
					<button type="button" class="min-w-0 flex-1 text-left" onclick={() => dialog.openEdit(a)}>
						<p class="truncate text-sm font-semibold text-zinc-900">{a.name}</p>
						<p class="truncate text-xs text-zinc-500">
							{a.institution ?? typeLabels[a.type]}
						</p>
						<p class="mt-1 text-[11px] font-medium tracking-wide text-zinc-400 uppercase">
							{typeLabels[a.type]}
						</p>
					</button>
					<a
						href={resolve('/manage/transactions') + `?account=${a.id}`}
						class="shrink-0 rounded-md border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-500 hover:bg-zinc-50 hover:text-zinc-700"
					>
						Transactions
					</a>
				</article>
			{/each}
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		</div>
	{/if}
</div>

<AccountDialog bind:this={dialog} />
