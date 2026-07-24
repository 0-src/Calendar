<script lang="ts">
	import { resolve } from '$app/paths';
	import { goto, invalidateAll } from '$app/navigation';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Plus from '@lucide/svelte/icons/plus';
	import Repeat from '@lucide/svelte/icons/repeat';
	import TransactionPill from '$lib/components/TransactionPill.svelte';
	import TransactionGroupPill from '$lib/components/TransactionGroupPill.svelte';
	import GhostPill from '$lib/components/GhostPill.svelte';
	import TransactionDialog from '$lib/components/TransactionDialog.svelte';
	import DayDetailDialog from '$lib/components/DayDetailDialog.svelte';
	import { formatCurrency } from '$lib/shared/format';
	import { postAction, postActionData } from '$lib/shared/actions';
	import type { TransactionWithCategory } from '$lib/server/repo/transactions';
	import type { CategoryOption } from '$lib/server/repo/categories';
	import type { CategoryGroupRow } from '$lib/server/repo/categoryGroups';
	import type { ProjectedOccurrence } from '$lib/shared/recurrence';
	import { SvelteMap } from 'svelte/reactivity';

	let { data }: { data: import('./$types').PageData } = $props();

	let dialog: ReturnType<typeof TransactionDialog>;
	let dayDetail: ReturnType<typeof DayDetailDialog>;

	const weekdays = $derived(
		data.weekStartDay === 1
			? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
			: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
	);
	const MAX_VISIBLE_PILLS = 3;

	const monthLabel = $derived(
		new Date(data.year, data.month - 1, 1).toLocaleDateString('en-US', {
			month: 'long',
			year: 'numeric'
		})
	);

	function monthHref(year: number, month: number) {
		return resolve('/calendar/[[year]]/[[month]]', {
			year: String(year),
			month: String(month).padStart(2, '0')
		});
	}

	function dailyNet(transactions: { amount: number }[]) {
		return transactions.reduce((sum, t) => sum + t.amount, 0);
	}

	type CalendarTransactionItem =
		| { kind: 'transaction'; transaction: TransactionWithCategory }
		| {
				kind: 'group';
				key: string;
				group: { id: number; name: string; icon: string; color: string };
				transactions: TransactionWithCategory[];
		  };
	type CalendarDisplayItem =
		CalendarTransactionItem | { kind: 'projected'; occurrence: ProjectedOccurrence };

	function groupTransactions(transactions: TransactionWithCategory[]): CalendarTransactionItem[] {
		const items: CalendarTransactionItem[] = [];
		const groupItems = new SvelteMap<string, Extract<CalendarTransactionItem, { kind: 'group' }>>();
		const categoryCounts = new SvelteMap<number, number>();
		for (const transaction of transactions) {
			const category = transaction.category;
			if (category) {
				categoryCounts.set(category.id, (categoryCounts.get(category.id) ?? 0) + 1);
			}
		}

		for (const transaction of transactions) {
			const category = transaction.category;
			const display = category && (categoryCounts.get(category.id) ?? 0) > 1 ? category : null;
			if (!display) {
				items.push({ kind: 'transaction', transaction });
				continue;
			}
			const key = `category-${display.id}`;
			const existing = groupItems.get(key);
			if (existing) {
				existing.transactions.push(transaction);
			} else {
				const item = { kind: 'group' as const, key, group: display, transactions: [transaction] };
				groupItems.set(key, item);
				items.push(item);
			}
		}
		return items;
	}

	function recurringCount(item: CalendarTransactionItem): number {
		if (item.kind === 'transaction') return item.transaction.recurringSeriesId != null ? 1 : 0;
		return item.transactions.filter((transaction) => transaction.recurringSeriesId != null).length;
	}

	function calendarDisplayItems(
		transactions: TransactionWithCategory[],
		ghosts: ProjectedOccurrence[]
	): CalendarDisplayItem[] {
		const actual = groupTransactions(transactions);
		return [
			...actual.filter((item) => recurringCount(item) > 0),
			...ghosts.map((occurrence) => ({ kind: 'projected' as const, occurrence })),
			...actual.filter((item) => recurringCount(item) === 0)
		];
	}

	async function applySimilarCategory(ids: number[], categoryId: number) {
		const form = new FormData();
		form.set('ids', ids.join(','));
		form.set('categoryId', String(categoryId));
		if (
			!(await postAction('?/applySimilarCategory', form, 'Could not update similar transactions'))
		) {
			return false;
		}
		await invalidateAll();
		return true;
	}

	async function skipOccurrence(seriesId: number, date: string) {
		const form = new FormData();
		form.set('seriesId', String(seriesId));
		form.set('date', date);
		if (!(await postAction('?/skipOccurrence', form, 'Could not skip this occurrence'))) return;
		await invalidateAll();
	}

	async function createCategoryInline(input: {
		name: string;
		icon: string;
		color: string;
		kind: 'income' | 'expense';
		groupId: number | null;
	}) {
		const form = new FormData();
		for (const [key, value] of Object.entries(input)) {
			if (value != null) form.set(key, String(value));
		}
		return postActionData<CategoryOption>(
			'?/createCategory',
			form,
			'Could not create the category'
		);
	}

	async function createGroupInline(input: { name: string; icon: string; color: string }) {
		const form = new FormData();
		for (const [key, value] of Object.entries(input)) form.set(key, value);
		return postActionData<CategoryGroupRow>(
			'?/createCategoryGroup',
			form,
			'Could not create the group'
		);
	}

	function openDay(day: (typeof data.days)[number]) {
		dayDetail.open(day.date, day.transactions as TransactionWithCategory[], day.ghosts);
	}

	function handleKeydown(e: KeyboardEvent) {
		const target = e.target as HTMLElement | null;
		if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
		if (document.querySelector('dialog[open]')) return;
		if (e.metaKey || e.ctrlKey || e.altKey) return;

		if (e.key === 'ArrowLeft') {
			e.preventDefault();
			goto(monthHref(data.prev.year, data.prev.month));
		} else if (e.key === 'ArrowRight') {
			e.preventDefault();
			goto(monthHref(data.next.year, data.next.month));
		} else if (e.key === 't' || e.key === 'T') {
			e.preventDefault();
			goto(resolve('/calendar/[[year]]/[[month]]', {}));
		} else if (e.key === 'n' || e.key === 'N') {
			e.preventDefault();
			dialog.openCreate(new Date().toISOString().slice(0, 10));
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="flex flex-col gap-4">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<h1 class="text-lg font-semibold">{monthLabel}</h1>

		<div class="flex items-center gap-4 text-sm">
			<span class="flex items-baseline gap-1.5">
				<span class="text-xs text-zinc-400">In</span>
				<span class="font-semibold text-emerald-600 tabular-nums">
					{formatCurrency(data.monthSummary.income)}
				</span>
			</span>
			<span class="flex items-baseline gap-1.5">
				<span class="text-xs text-zinc-400">Out</span>
				<span class="font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
					{formatCurrency(data.monthSummary.expense)}
				</span>
			</span>
			<span class="flex items-baseline gap-1.5">
				<span class="text-xs text-zinc-400">Net</span>
				<span
					class="font-semibold tabular-nums {data.monthSummary.net >= 0
						? 'text-emerald-600'
						: 'text-red-600'}"
				>
					{formatCurrency(data.monthSummary.net)}
				</span>
			</span>
			{#if data.monthSummary.upcomingCount > 0}
				<span
					class="flex items-center gap-1.5 text-zinc-400"
					title="Projected recurring charges still to come this month"
				>
					<Repeat size={12} />
					<span class="text-xs tabular-nums">
						{formatCurrency(data.monthSummary.upcomingTotal)} upcoming
					</span>
				</span>
			{/if}
		</div>

		<div class="flex items-center gap-1">
			<a
				href={monthHref(data.prev.year, data.prev.month)}
				class="rounded-md p-1.5 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
				aria-label="Previous month"
			>
				<ChevronLeft size={18} />
			</a>
			<a
				href={resolve('/calendar/[[year]]/[[month]]', {})}
				class="rounded-md px-3 py-1.5 text-sm font-medium text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
			>
				Today
			</a>
			<a
				href={monthHref(data.next.year, data.next.month)}
				class="rounded-md p-1.5 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
				aria-label="Next month"
			>
				<ChevronRight size={18} />
			</a>
		</div>
	</div>

	<div
		class="calendar-canvas overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800"
	>
		<div class="min-w-[46rem]">
			<div
				class="grid grid-cols-7 border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950"
			>
				{#each weekdays as day (day)}
					<div class="px-2 py-2 text-center text-xs font-medium text-zinc-500">{day}</div>
				{/each}
			</div>
			<div class="grid grid-cols-7">
				{#each data.days as day (day.date)}
					{@const net = dailyNet(day.transactions)}
					{@const displayItems = calendarDisplayItems(
						day.transactions as TransactionWithCategory[],
						day.ghosts
					)}
					{@const visibleItems = displayItems.slice(0, MAX_VISIBLE_PILLS)}
					{@const hiddenCount = displayItems.length - visibleItems.length}
					<div
						class="group flex h-28 flex-col gap-1 border-r border-b border-zinc-100 p-1.5 text-left last:border-r-0 dark:border-zinc-800 {day.inCurrentMonth
							? 'calendar-day-current hover:brightness-[0.98]'
							: 'bg-zinc-50/60 hover:bg-zinc-100/60 dark:bg-zinc-950/60 dark:hover:bg-zinc-800/60'} focus-visible:relative focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-900 dark:focus-visible:outline-zinc-100"
						role="button"
						tabindex="0"
						onclick={() => openDay(day)}
						onkeydown={(e) => {
							if (e.key === 'Enter' || e.key === ' ') {
								e.preventDefault();
								openDay(day);
							}
						}}
					>
						<div class="flex items-center justify-between">
							<span
								class="flex h-5 w-5 items-center justify-center rounded-full text-xs {day.isToday
									? 'bg-zinc-900 font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900'
									: day.inCurrentMonth
										? 'text-zinc-700 dark:text-zinc-300'
										: 'text-zinc-300 dark:text-zinc-600'}"
							>
								{Number(day.date.slice(8, 10))}
							</span>
							<div class="flex items-center gap-1">
								{#if day.transactions.length > 0}
									<span
										class="text-[10px] font-medium tabular-nums {net >= 0
											? 'text-emerald-600'
											: 'text-zinc-500 dark:text-zinc-400'}"
									>
										{formatCurrency(net)}
									</span>
								{/if}
								<button
									type="button"
									tabindex="-1"
									class="calendar-add rounded p-0.5 text-zinc-400 opacity-0 group-hover:opacity-100 hover:bg-zinc-100 hover:text-zinc-700 focus-visible:opacity-100 dark:hover:bg-zinc-700 dark:hover:text-zinc-200"
									aria-label="Add transaction"
									onclick={(e) => {
										e.stopPropagation();
										dialog.openCreate(day.date);
									}}
								>
									<Plus size={13} />
								</button>
							</div>
						</div>
						<div class="flex min-h-0 flex-1 flex-col gap-0.5 overflow-hidden">
							{#each visibleItems as item (item.kind === 'group' ? item.key : item.kind === 'projected' ? `projected-${item.occurrence.seriesId}-${item.occurrence.date}` : `transaction-${item.transaction.id}`)}
								{#if item.kind === 'group'}
									<TransactionGroupPill
										group={item.group}
										count={item.transactions.length}
										recurringCount={recurringCount(item)}
										amount={dailyNet(item.transactions)}
										onclick={() => openDay(day)}
									/>
								{:else if item.kind === 'transaction'}
									<TransactionPill transaction={item.transaction} onclick={() => openDay(day)} />
								{:else}
									<GhostPill occurrence={item.occurrence} onclick={() => openDay(day)} />
								{/if}
							{/each}
							{#if hiddenCount > 0}
								<button
									type="button"
									class="rounded px-1.5 text-left text-[11px] font-medium text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300"
									onclick={(e) => {
										e.stopPropagation();
										openDay(day);
									}}
								>
									+{hiddenCount} more
								</button>
							{/if}
						</div>
					</div>
				{/each}
			</div>
		</div>
	</div>

	<div class="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-zinc-500">
		<span class="flex items-center gap-1">
			<span
				class="flex h-3.5 w-4 items-center justify-center rounded-sm bg-violet-100 text-violet-700 shadow-[inset_2px_0_#8b5cf6] dark:bg-violet-950 dark:text-violet-200"
				><Repeat size={8} strokeWidth={2.4} /></span
			>
			Recurring
		</span>
		<span class="flex items-center gap-1">
			<span
				class="h-3.5 w-4 rounded-sm border border-dashed border-violet-400 bg-violet-50 dark:bg-violet-950"
			></span>
			Expected
		</span>
		<span class="flex items-center gap-1">
			<span
				class="h-3.5 w-4 rounded-sm border border-blue-300 bg-blue-50 shadow-[inset_2px_0_#3b82f6] dark:border-blue-700 dark:bg-blue-950"
			></span>
			Category
		</span>
		<span class="text-zinc-300 dark:text-zinc-600">← → months · T today · N new</span>
	</div>
</div>

<TransactionDialog
	bind:this={dialog}
	categories={data.categories}
	groups={data.groups}
	accounts={data.accounts}
	onApplySimilarCategory={(ids, categoryId) => applySimilarCategory(ids, categoryId)}
	onCreateCategory={createCategoryInline}
	onCreateGroup={createGroupInline}
	onSkip={(seriesId, date) => skipOccurrence(seriesId, date)}
/>
<DayDetailDialog
	bind:this={dayDetail}
	onAdd={(date) => dialog.openCreate(date)}
	onSelect={(t) => dialog.openEdit(t)}
	onConfirm={(occurrence) => dialog.openConfirm(occurrence)}
/>
