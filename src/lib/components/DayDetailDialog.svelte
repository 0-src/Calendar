<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Plus from '@lucide/svelte/icons/plus';
	import Repeat from '@lucide/svelte/icons/repeat';
	import X from '@lucide/svelte/icons/x';
	import CategoryIcon from '$lib/components/CategoryIcon.svelte';
	import { formatCurrency } from '$lib/shared/format';
	import { DEFAULT_CATEGORY_COLOR } from '$lib/shared/palette';
	import type { TransactionWithCategory } from '$lib/server/repo/transactions';
	import type { ProjectedOccurrence } from '$lib/shared/recurrence';
	import { SvelteMap, SvelteSet } from 'svelte/reactivity';

	let {
		onAdd,
		onSelect,
		onConfirm
	}: {
		onAdd: (date: string) => void;
		onSelect: (t: TransactionWithCategory) => void;
		onConfirm: (occurrence: ProjectedOccurrence) => void;
	} = $props();

	let dialogEl: HTMLDialogElement;
	let date = $state('');
	let transactions = $state<TransactionWithCategory[]>([]);
	let ghosts = $state<ProjectedOccurrence[]>([]);
	const expandedGroups = new SvelteSet<string>();

	const dateLabel = $derived(
		date
			? new Date(`${date}T00:00:00`).toLocaleDateString('en-US', {
					weekday: 'long',
					month: 'long',
					day: 'numeric',
					year: 'numeric'
				})
			: ''
	);

	const net = $derived(transactions.reduce((sum, t) => sum + t.amount, 0));
	const groupedTransactions = $derived.by(() => {
		const groups = new SvelteMap<
			string,
			{
				key: string;
				group: { id: number; name: string; icon: string; color: string };
				transactions: TransactionWithCategory[];
			}
		>();
		const categoryCounts = new SvelteMap<number, number>();
		for (const transaction of transactions) {
			const category = transaction.category;
			if (category) {
				categoryCounts.set(category.id, (categoryCounts.get(category.id) ?? 0) + 1);
			}
		}
		for (const transaction of transactions) {
			const category = transaction.category;
			const group = category && (categoryCounts.get(category.id) ?? 0) > 1 ? category : null;
			if (!group) continue;
			const key = `category-${group.id}`;
			const existing = groups.get(key);
			if (existing) existing.transactions.push(transaction);
			else groups.set(key, { key, group, transactions: [transaction] });
		}
		return [...groups.values()];
	});
	const groupedTransactionIds = $derived(
		new Set(
			groupedTransactions.flatMap((item) => item.transactions.map((transaction) => transaction.id))
		)
	);
	const ungroupedTransactions = $derived(
		transactions.filter((transaction) => !groupedTransactionIds.has(transaction.id))
	);

	export function open(
		d: string,
		txns: TransactionWithCategory[],
		projected: ProjectedOccurrence[] = []
	) {
		date = d;
		transactions = txns;
		ghosts = projected;
		expandedGroups.clear();
		dialogEl.showModal();
	}

	function close() {
		dialogEl.close();
	}

	function toggleGroup(key: string) {
		if (expandedGroups.has(key)) expandedGroups.delete(key);
		else expandedGroups.add(key);
	}
</script>

<dialog bind:this={dialogEl} class="m-auto w-full max-w-lg rounded-lg p-0 backdrop:bg-black/30">
	<div class="flex flex-col gap-3 p-5">
		<div class="flex items-center justify-between gap-3">
			<div class="min-w-0">
				<h2 class="truncate text-sm font-semibold text-zinc-900">{dateLabel}</h2>
				{#if transactions.length > 0}
					<p class="text-xs {net >= 0 ? 'text-emerald-600' : 'text-zinc-500'}">
						Net {formatCurrency(net)} &middot; {transactions.length} transaction{transactions.length ===
						1
							? ''
							: 's'}
					</p>
				{/if}
			</div>
			<div class="flex shrink-0 items-center gap-1">
				<button
					type="button"
					class="flex items-center gap-1 rounded-md bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-700"
					onclick={() => {
						close();
						onAdd(date);
					}}
				>
					<Plus size={13} /> Add
				</button>
				<button
					type="button"
					class="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
					aria-label="Close"
					onclick={close}
				>
					<X size={16} />
				</button>
			</div>
		</div>

		<div class="flex max-h-[60vh] flex-col gap-2 overflow-y-auto">
			{#if transactions.length === 0 && ghosts.length === 0}
				<p class="py-6 text-center text-sm text-zinc-400">No transactions on this day.</p>
			{/if}
			{#each groupedTransactions as item (item.key)}
				{@const recurringTransactions = item.transactions.filter(
					(transaction) => transaction.recurringSeriesId != null
				).length}
				<div>
					<button
						type="button"
						class="calendar-detail-item calendar-detail-group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left"
						style:--event-color={item.group.color}
						onclick={() => toggleGroup(item.key)}
						aria-expanded={expandedGroups.has(item.key)}
					>
						<span
							class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
							style="background-color: {item.group.color}22; color: {item.group.color};"
						>
							<CategoryIcon name={item.group.icon} size={17} />
						</span>
						<span class="min-w-0 flex-1">
							<span class="block truncate text-sm font-semibold text-zinc-900">
								{item.group.name}
							</span>
							<span class="block text-xs text-zinc-500">
								{item.transactions.length} transaction{item.transactions.length === 1 ? '' : 's'}
								{#if recurringTransactions > 0}
									<span
										class="ml-1 inline-flex items-center gap-0.5 rounded-full bg-violet-100 px-1.5 text-violet-700 dark:bg-violet-950 dark:text-violet-200"
									>
										<Repeat size={9} strokeWidth={2.4} />
										{recurringTransactions}
									</span>
								{/if}
							</span>
						</span>
						<span class="text-sm font-semibold text-zinc-900 tabular-nums">
							{formatCurrency(
								item.transactions.reduce((sum, transaction) => sum + transaction.amount, 0)
							)}
						</span>
						<ChevronDown
							size={15}
							class="text-zinc-400 transition-transform {expandedGroups.has(item.key)
								? 'rotate-180'
								: ''}"
						/>
					</button>

					{#if expandedGroups.has(item.key)}
						<div
							class="mt-1.5 ml-5 flex flex-col gap-1 border-l border-zinc-200 pl-3 dark:border-zinc-700"
						>
							{#each item.transactions as transaction (transaction.id)}
								<button
									type="button"
									class="calendar-detail-item {transaction.recurringSeriesId != null
										? 'calendar-detail-recurring'
										: ''} flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left"
									onclick={() => {
										close();
										onSelect(transaction);
									}}
								>
									<CategoryIcon
										name={transaction.category?.icon}
										size={14}
										class="shrink-0 text-zinc-400"
									/>
									{#if transaction.recurringSeriesId != null}
										<Repeat size={11} strokeWidth={2.4} class="shrink-0 text-violet-500" />
									{/if}
									<span class="min-w-0 flex-1">
										<span class="block truncate text-sm font-medium text-zinc-900">
											{transaction.recurringSeriesName ?? transaction.description}
										</span>
										<span class="block truncate text-xs text-zinc-500">
											{transaction.category?.name ?? 'Uncategorized'}
										</span>
									</span>
									<span class="text-sm text-zinc-700 tabular-nums">
										{formatCurrency(transaction.amount)}
									</span>
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{/each}
			{#each ungroupedTransactions as t (t.id)}
				{@const color = t.category?.color ?? DEFAULT_CATEGORY_COLOR}
				<button
					type="button"
					class="calendar-detail-item {t.recurringSeriesId != null
						? 'calendar-detail-recurring'
						: ''} flex items-center gap-3 rounded-lg px-3 py-2.5 text-left"
					onclick={() => {
						close();
						onSelect(t);
					}}
				>
					<span
						class="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
						style="background-color: {color}1A; color: {color};"
					>
						<CategoryIcon name={t.category?.icon} size={16} />
						{#if t.recurringSeriesId != null}
							<span
								class="absolute -right-1 -bottom-1 flex h-4 w-4 items-center justify-center rounded-full bg-violet-100 text-violet-600 ring-2 ring-white dark:bg-violet-900 dark:text-violet-300 dark:ring-zinc-900"
							>
								<Repeat size={9} strokeWidth={2.5} />
							</span>
						{/if}
					</span>
					<span class="min-w-0 flex-1">
						<span class="block truncate text-sm font-medium text-zinc-900">
							{t.recurringSeriesName ?? t.description}
						</span>
						<span class="block truncate text-xs text-zinc-500">
							{t.category?.name ?? 'Uncategorized'}
						</span>
					</span>
					<span
						class="shrink-0 text-sm font-medium tabular-nums {t.amount >= 0
							? 'text-emerald-600'
							: 'text-zinc-900'}"
					>
						{formatCurrency(t.amount)}
					</span>
				</button>
			{/each}
			{#each ghosts as g (g.seriesId + g.date)}
				{@const color = g.displayColor ?? g.category?.color ?? DEFAULT_CATEGORY_COLOR}
				<button
					type="button"
					class="calendar-detail-item calendar-detail-expected flex items-center gap-3 rounded-lg px-3 py-2.5 text-left"
					onclick={() => {
						close();
						onConfirm(g);
					}}
				>
					<span
						class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-dashed"
						style="border-color: {color}66; color: {color};"
					>
						<CategoryIcon name={g.displayIcon ?? g.category?.icon} size={16} />
					</span>
					<span class="min-w-0 flex-1">
						<span class="flex items-center gap-1 truncate text-sm font-medium text-zinc-900">
							<Repeat size={11} class="shrink-0 text-zinc-400" />
							{g.name}
						</span>
						<span class="block truncate text-xs text-zinc-500"
							>Projected &middot; tap to confirm</span
						>
					</span>
					<span class="shrink-0 text-sm font-medium text-zinc-400 tabular-nums">
						{formatCurrency(g.amount)}
					</span>
				</button>
			{/each}
		</div>
	</div>
</dialog>
