<script lang="ts">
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
			{#each data.accounts as a (a.id)}
				{@const AccountIcon = typeIcons[a.type]}
				<button
					type="button"
					class="group flex items-center gap-4 rounded-xl border border-zinc-200 bg-white p-4 text-left transition-all hover:-translate-y-0.5 hover:shadow-sm"
					onclick={() => dialog.openEdit(a)}
				>
					<span
						class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
						style="background-color: {a.color ?? '#6b7280'}1A; color: {a.color ?? '#6b7280'};"
					>
						<AccountIcon size={20} />
					</span>
					<div class="min-w-0">
						<p class="truncate text-sm font-semibold text-zinc-900">{a.name}</p>
						<p class="truncate text-xs text-zinc-500">
							{a.institution ?? typeLabels[a.type]}
						</p>
						<p class="mt-1 text-[11px] font-medium tracking-wide text-zinc-400 uppercase">
							{typeLabels[a.type]}
						</p>
					</div>
				</button>
			{/each}
		</div>
	{/if}
</div>

<AccountDialog bind:this={dialog} />
