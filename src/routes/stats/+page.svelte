<script lang="ts">
	import { format as formatDate, parseISO } from 'date-fns';
	import { resolve } from '$app/paths';
	import ArrowDownRight from '@lucide/svelte/icons/arrow-down-right';
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
	import CalendarRange from '@lucide/svelte/icons/calendar-range';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import CircleDollarSign from '@lucide/svelte/icons/circle-dollar-sign';
	import Repeat2 from '@lucide/svelte/icons/repeat-2';
	import Search from '@lucide/svelte/icons/search';
	import Tag from '@lucide/svelte/icons/tag';
	import CategoryIcon from '$lib/components/CategoryIcon.svelte';
	import StatsChart from '$lib/components/StatsChart.svelte';
	import { formatCurrency } from '$lib/shared/format';
	import { DEFAULT_CATEGORY_COLOR } from '$lib/shared/palette';
	import type { ChartConfiguration, ChartEvent, ActiveElement } from 'chart.js/auto';
	import type { Granularity } from '$lib/shared/statsBucketing';

	let { data }: { data: import('./$types').PageData } = $props();

	type Lens =
		| { kind: 'period'; start: string; end: string; label: string }
		| { kind: 'category'; id: number | null; label: string }
		| { kind: 'all'; label: string };

	const granularities: { value: Granularity; label: string }[] = [
		{ value: 'daily', label: 'Day' },
		{ value: 'weekly', label: 'Week' },
		{ value: 'biweekly', label: '2 weeks' },
		{ value: 'monthly', label: 'Month' }
	];

	let lens = $state<Lens>({ kind: 'all', label: 'All activity' });
	let transactionSearch = $state('');

	function granularityHref(granularity: Granularity) {
		const params = new URLSearchParams({
			granularity,
			from: data.rangeStart,
			to: data.rangeEnd
		});
		return `${resolve('/stats')}?${params}`;
	}

	function periodLabel(start: string, end?: string): string {
		const from = parseISO(start);
		if (data.granularity === 'monthly') return formatDate(from, 'MMMM yyyy');
		if (!end || start === end) return formatDate(from, 'MMM d, yyyy');
		return `${formatDate(from, 'MMM d')} – ${formatDate(parseISO(end), 'MMM d')}`;
	}

	function selectPeriod(index: number) {
		const period = data.periods[index];
		if (!period) return;
		lens = {
			kind: 'period',
			start: period.periodStart,
			end: period.periodEnd,
			label: periodLabel(period.periodStart, period.periodEnd)
		};
		transactionSearch = '';
	}

	function selectCategory(id: number | null, label: string) {
		lens = { kind: 'category', id, label };
		transactionSearch = '';
	}

	const netTotal = $derived(data.totalIncome + data.totalExpense);
	const savingsRate = $derived(
		data.totalIncome > 0 ? Math.round((netTotal / data.totalIncome) * 100) : null
	);
	const expenseMagnitude = $derived(Math.abs(data.totalExpense));
	const previousPeriod = $derived(data.periods.at(-2));
	const currentPeriod = $derived(data.periods.at(-1));
	const periodExpenseChange = $derived.by(() => {
		if (!previousPeriod || !currentPeriod || previousPeriod.expense === 0) return null;
		return Math.round(
			((Math.abs(currentPeriod.expense) - Math.abs(previousPeriod.expense)) /
				Math.abs(previousPeriod.expense)) *
				100
		);
	});
	const highestSpendPeriod = $derived(
		data.periods.reduce<(typeof data.periods)[number] | null>(
			(highest, period) =>
				!highest || Math.abs(period.expense) > Math.abs(highest.expense) ? period : highest,
			null
		)
	);

	const groupedCategories = $derived(
		[
			...data.breakdown
				.reduce((groups, item) => {
					const category = item.category;
					const key = category?.groupId
						? `group-${category.groupId}`
						: `category-${category?.id ?? 'none'}`;
					const current = groups.get(key);
					const displayCategory =
						category?.groupId != null
							? {
									...category,
									id: -category.groupId,
									name: category.groupName!,
									icon: category.groupIcon!,
									color: category.groupColor!
								}
							: category;
					const categoryIds = current?.categoryIds ?? [];
					if (category?.id != null && !categoryIds.includes(category.id))
						categoryIds.push(category.id);
					if (current) {
						current.expense += item.expense;
						current.income += item.income;
					} else {
						groups.set(key, { ...item, category: displayCategory, categoryIds });
					}
					return groups;
				}, new Map<string, (typeof data.breakdown)[number] & { categoryIds: number[] }>())
				.values()
		].sort((a, b) => Math.abs(b.expense) - Math.abs(a.expense))
	);
	const expenseCategories = $derived(groupedCategories.filter((item) => item.expense < 0));
	const topCategory = $derived(expenseCategories[0] ?? null);
	const uncategorizedExpense = $derived(
		data.breakdown.find((item) => item.category == null)?.expense ?? 0
	);
	const visibleTransactions = $derived.by(() => {
		const query = transactionSearch.trim().toLowerCase();
		return data.transactions.filter((transaction) => {
			const inLens =
				lens.kind === 'all'
					? true
					: lens.kind === 'period'
						? transaction.date >= lens.start && transaction.date <= lens.end
						: lens.id == null
							? transaction.category == null
							: lens.id < 0
								? transaction.category?.groupId === -lens.id
								: transaction.category?.id === lens.id;
			if (!inLens) return false;
			return (
				!query ||
				transaction.description.toLowerCase().includes(query) ||
				transaction.originalDescription?.toLowerCase().includes(query) ||
				transaction.accountName?.toLowerCase().includes(query) ||
				transaction.category?.name.toLowerCase().includes(query)
			);
		});
	});
	const visibleIncome = $derived(
		visibleTransactions.reduce((sum, transaction) => sum + Math.max(transaction.amount, 0), 0)
	);
	const visibleExpense = $derived(
		visibleTransactions.reduce((sum, transaction) => sum + Math.min(transaction.amount, 0), 0)
	);

	const cashFlowConfig = $derived<ChartConfiguration>({
		type: 'bar',
		data: {
			labels: data.periods.map((period) => periodLabel(period.periodStart)),
			datasets: [
				{
					label: 'Income',
					data: data.periods.map((period) => period.income),
					backgroundColor: 'rgba(16, 185, 129, .72)',
					hoverBackgroundColor: '#10b981',
					borderRadius: 5,
					maxBarThickness: 28
				},
				{
					label: 'Spent',
					data: data.periods.map((period) => period.expense),
					backgroundColor: 'rgba(244, 99, 68, .72)',
					hoverBackgroundColor: '#f46344',
					borderRadius: 5,
					maxBarThickness: 28
				}
			]
		},
		options: {
			responsive: true,
			maintainAspectRatio: false,
			onClick: (_event: ChartEvent, elements: ActiveElement[]) => {
				if (elements[0]) selectPeriod(elements[0].index);
			},
			interaction: { intersect: false, mode: 'index' },
			scales: {
				x: { grid: { display: false }, border: { display: false } },
				y: {
					grid: { drawTicks: false },
					border: { display: false },
					ticks: { callback: (value) => formatCurrency(Number(value), data.currency) }
				}
			},
			plugins: {
				legend: {
					position: 'top',
					align: 'end',
					labels: { usePointStyle: true, pointStyle: 'circle', boxWidth: 7 }
				},
				tooltip: {
					callbacks: {
						afterBody: () => 'Click to inspect transactions',
						label: (context) =>
							`${context.dataset.label}: ${formatCurrency(context.parsed.y ?? 0, data.currency)}`
					}
				}
			}
		}
	});
</script>

<div class="flex flex-col gap-5">
	<header class="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
		<div>
			<p class="mb-1 text-xs font-semibold tracking-[0.16em] text-zinc-400 uppercase">Analysis</p>
			<h1 class="text-2xl font-semibold tracking-tight text-zinc-900">Stats &amp; trends</h1>
			<p class="mt-1 max-w-xl text-sm text-zinc-500">
				See what changed, then inspect the activity behind it.
			</p>
		</div>
		<form method="GET" class="flex flex-wrap items-end gap-2">
			<input type="hidden" name="granularity" value={data.granularity} />
			<label class="flex flex-col gap-1 text-[11px] font-semibold text-zinc-500">
				From
				<input
					type="date"
					name="from"
					value={data.rangeStart}
					class="rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-sm"
				/>
			</label>
			<label class="flex flex-col gap-1 text-[11px] font-semibold text-zinc-500">
				Through
				<input
					type="date"
					name="to"
					value={data.rangeEnd}
					class="rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-sm"
				/>
			</label>
			<button
				type="submit"
				class="rounded-lg bg-[var(--theme-accent)] px-3.5 py-2 text-sm font-semibold text-white"
			>
				Apply
			</button>
		</form>
	</header>

	<div
		class="flex w-fit max-w-full overflow-x-auto rounded-xl border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-800 dark:bg-zinc-950"
	>
		<!-- eslint-disable svelte/no-navigation-without-resolve -- same-page query string built from fixed values -->
		{#each granularities as granularity (granularity.value)}
			<a
				href={granularityHref(granularity.value)}
				class="shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition {data.granularity ===
				granularity.value
					? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-100'
					: 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100'}"
			>
				{granularity.label}
			</a>
		{/each}
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	</div>

	<section class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
		<div class="rounded-2xl border border-zinc-200 bg-white p-4">
			<div class="flex items-center justify-between">
				<p class="text-xs font-semibold text-zinc-500">Income</p>
				<ArrowUpRight size={16} class="text-emerald-500" />
			</div>
			<p class="mt-2 text-xl font-semibold tabular-nums">
				{formatCurrency(data.totalIncome, data.currency)}
			</p>
		</div>
		<div class="rounded-2xl border border-zinc-200 bg-white p-4">
			<div class="flex items-center justify-between">
				<p class="text-xs font-semibold text-zinc-500">Spent</p>
				<ArrowDownRight size={16} class="text-orange-500" />
			</div>
			<p class="mt-2 text-xl font-semibold tabular-nums">
				{formatCurrency(data.totalExpense, data.currency)}
			</p>
		</div>
		<div class="rounded-2xl border border-zinc-200 bg-white p-4">
			<div class="flex items-center justify-between">
				<p class="text-xs font-semibold text-zinc-500">Net cash flow</p>
				<CircleDollarSign size={16} class="text-zinc-400" />
			</div>
			<p class="mt-2 text-xl font-semibold tabular-nums {netTotal >= 0 ? 'text-emerald-600' : ''}">
				{formatCurrency(netTotal, data.currency)}
			</p>
			<p class="mt-1 text-[11px] text-zinc-400">
				{savingsRate == null ? 'No income in this range' : `${savingsRate}% of income retained`}
			</p>
		</div>
		<div class="rounded-2xl border border-zinc-200 bg-white p-4">
			<div class="flex items-center justify-between">
				<p class="text-xs font-semibold text-zinc-500">Latest period</p>
				<CalendarRange size={16} class="text-zinc-400" />
			</div>
			<p
				class="mt-2 text-xl font-semibold tabular-nums {periodExpenseChange != null &&
				periodExpenseChange <= 0
					? 'text-emerald-600'
					: ''}"
			>
				{periodExpenseChange == null
					? '—'
					: `${periodExpenseChange > 0 ? '+' : ''}${periodExpenseChange}%`}
			</p>
			<p class="mt-1 text-[11px] text-zinc-400">spending vs previous period</p>
		</div>
	</section>

	<section class="grid gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(18rem,0.75fr)]">
		<div class="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
			<div class="mb-4 flex items-start justify-between gap-4">
				<div>
					<h2 class="text-sm font-semibold text-zinc-900">Cash flow over time</h2>
					<p class="mt-0.5 text-xs text-zinc-500">Select any bar to see what made it up.</p>
				</div>
			</div>
			{#if data.periods.length}
				<div class="h-72">
					<StatsChart config={cashFlowConfig} label="Income and spending by period" />
				</div>
			{:else}
				<p class="py-24 text-center text-sm text-zinc-400">No activity in this range.</p>
			{/if}
		</div>

		<div class="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
			<h2 class="text-sm font-semibold text-zinc-900">What stands out</h2>
			<p class="mt-0.5 text-xs text-zinc-500">Signals worth investigating.</p>
			<div class="mt-4 flex flex-col gap-2">
				{#if highestSpendPeriod}
					<button
						type="button"
						onclick={() =>
							selectPeriod(data.periods.findIndex((period) => period === highestSpendPeriod))}
						class="group flex items-center gap-3 rounded-xl bg-zinc-50 p-3 text-left hover:bg-zinc-100 dark:bg-zinc-950 dark:hover:bg-zinc-800"
					>
						<span class="rounded-lg bg-orange-100 p-2 text-orange-600 dark:bg-orange-950"
							><CalendarRange size={15} /></span
						>
						<span class="min-w-0 flex-1">
							<span class="block text-xs text-zinc-500">Highest-spend period</span>
							<span class="block truncate text-sm font-semibold"
								>{periodLabel(highestSpendPeriod.periodStart, highestSpendPeriod.periodEnd)}</span
							>
						</span>
						<span class="text-xs font-semibold tabular-nums"
							>{formatCurrency(highestSpendPeriod.expense, data.currency)}</span
						>
					</button>
				{/if}
				{#if topCategory}
					<button
						type="button"
						onclick={() =>
							selectCategory(
								topCategory.category?.id ?? null,
								topCategory.category?.name ?? 'Uncategorized'
							)}
						class="group flex items-center gap-3 rounded-xl bg-zinc-50 p-3 text-left hover:bg-zinc-100 dark:bg-zinc-950 dark:hover:bg-zinc-800"
					>
						<span
							class="rounded-lg p-2"
							style="color: {topCategory.category?.color ??
								DEFAULT_CATEGORY_COLOR}; background: {topCategory.category?.color ??
								DEFAULT_CATEGORY_COLOR}18"
						>
							<CategoryIcon name={topCategory.category?.icon} size={15} />
						</span>
						<span class="min-w-0 flex-1">
							<span class="block text-xs text-zinc-500">Largest category</span>
							<span class="block truncate text-sm font-semibold"
								>{topCategory.category?.name ?? 'Uncategorized'}</span
							>
						</span>
						<span class="text-xs font-semibold"
							>{expenseMagnitude
								? `${Math.round((Math.abs(topCategory.expense) / expenseMagnitude) * 100)}%`
								: '—'}</span
						>
					</button>
				{/if}
				<button
					type="button"
					onclick={() => selectCategory(null, 'Uncategorized')}
					class="group flex items-center gap-3 rounded-xl bg-zinc-50 p-3 text-left hover:bg-zinc-100 dark:bg-zinc-950 dark:hover:bg-zinc-800"
				>
					<span class="rounded-lg bg-zinc-200 p-2 text-zinc-500 dark:bg-zinc-800"
						><Tag size={15} /></span
					>
					<span class="min-w-0 flex-1">
						<span class="block text-xs text-zinc-500">Needs categorizing</span>
						<span class="block text-sm font-semibold"
							>{data.transactions.filter((transaction) => !transaction.category).length} transactions</span
						>
					</span>
					<span class="text-xs font-semibold tabular-nums"
						>{formatCurrency(uncategorizedExpense, data.currency)}</span
					>
				</button>
			</div>
		</div>
	</section>

	<section class="grid gap-4 xl:grid-cols-[minmax(18rem,0.75fr)_minmax(0,1.65fr)]">
		<div class="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
			<div class="mb-4 flex items-end justify-between">
				<div>
					<h2 class="text-sm font-semibold">Spending by category</h2>
					<p class="mt-0.5 text-xs text-zinc-500">Select a category to inspect it.</p>
				</div>
				<span class="text-xs text-zinc-400">{expenseCategories.length} categories</span>
			</div>
			<div class="flex max-h-[29rem] flex-col gap-1 overflow-y-auto overscroll-contain pr-1">
				{#each expenseCategories as item (item.category?.id ?? 'none')}
					{@const magnitude = Math.abs(item.expense)}
					{@const color = item.category?.color ?? DEFAULT_CATEGORY_COLOR}
					<button
						type="button"
						onclick={() =>
							selectCategory(item.category?.id ?? null, item.category?.name ?? 'Uncategorized')}
						class="group relative overflow-hidden rounded-xl p-3 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
					>
						<span
							class="absolute inset-y-0 left-0 opacity-10"
							style="width: {expenseMagnitude
								? (magnitude / expenseMagnitude) * 100
								: 0}%; background: {color}"
						></span>
						<span class="relative flex items-center gap-3">
							<span
								class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
								style="color: {color}; background: {color}18"
							>
								<CategoryIcon name={item.category?.icon} size={15} />
							</span>
							<span class="min-w-0 flex-1">
								<span class="block truncate text-sm font-medium"
									>{item.category?.name ?? 'Uncategorized'}</span
								>
								<span class="block text-[11px] text-zinc-400"
									>{expenseMagnitude ? Math.round((magnitude / expenseMagnitude) * 100) : 0}% of
									spending</span
								>
							</span>
							<span class="text-sm font-semibold tabular-nums"
								>{formatCurrency(item.expense, data.currency)}</span
							>
							<ChevronRight size={14} class="text-zinc-300 group-hover:text-zinc-500" />
						</span>
					</button>
				{:else}
					<p class="py-16 text-center text-sm text-zinc-400">No expenses in this range.</p>
				{/each}
			</div>
		</div>

		<div class="rounded-2xl border border-zinc-200 bg-white">
			<div class="border-b border-zinc-100 p-4 sm:p-5">
				<div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
					<div>
						<div class="flex items-center gap-2">
							<h2 class="text-sm font-semibold">{lens.label}</h2>
							{#if lens.kind !== 'all'}
								<button
									type="button"
									onclick={() => (lens = { kind: 'all', label: 'All activity' })}
									class="rounded-md bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-500 hover:text-zinc-900 dark:bg-zinc-800"
								>
									Clear
								</button>
							{/if}
						</div>
						<p class="mt-1 text-xs text-zinc-500">
							{visibleTransactions.length} transactions ·
							<span class="text-emerald-600">{formatCurrency(visibleIncome, data.currency)} in</span
							>
							· {formatCurrency(visibleExpense, data.currency)} out
						</p>
					</div>
					<label class="relative block">
						<Search
							size={14}
							class="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-zinc-400"
						/>
						<input
							bind:value={transactionSearch}
							placeholder="Search these transactions"
							class="w-full rounded-lg border border-zinc-200 bg-zinc-50 py-2 pr-3 pl-8 text-xs sm:w-56 dark:bg-zinc-800"
						/>
					</label>
				</div>
			</div>
			<div class="max-h-[29rem] overflow-y-auto overscroll-contain">
				{#each visibleTransactions as transaction (transaction.id)}
					{@const color = transaction.category?.color ?? DEFAULT_CATEGORY_COLOR}
					<div
						class="flex items-center gap-3 border-b border-zinc-100 px-4 py-3 last:border-0 sm:px-5"
					>
						<span
							class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
							style="color: {color}; background: {color}18"
						>
							<CategoryIcon name={transaction.category?.icon} size={16} />
						</span>
						<span class="min-w-0 flex-1">
							<span class="flex items-center gap-1.5">
								<span class="truncate text-sm font-medium">{transaction.description}</span>
								{#if transaction.recurringSeriesId}
									<Repeat2 size={11} class="shrink-0 text-violet-500" />
								{/if}
							</span>
							<span class="block truncate text-[11px] text-zinc-400">
								{formatDate(parseISO(transaction.date), 'MMM d, yyyy')} ·
								{transaction.category?.name ?? 'Uncategorized'}
								{transaction.accountName ? ` · ${transaction.accountName}` : ''}
								{transaction.originalDescription &&
								transaction.originalDescription !== transaction.description
									? ` · Original: ${transaction.originalDescription}`
									: ''}
							</span>
						</span>
						<span
							class="shrink-0 text-sm font-semibold tabular-nums {transaction.amount > 0
								? 'text-emerald-600'
								: ''}"
						>
							{formatCurrency(transaction.amount, data.currency)}
						</span>
					</div>
				{:else}
					<p class="py-20 text-center text-sm text-zinc-400">No matching transactions.</p>
				{/each}
			</div>
		</div>
	</section>

	<section class="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
		<div class="mb-3 flex items-center justify-between">
			<div>
				<h2 class="text-sm font-semibold">Coming up</h2>
				<p class="mt-0.5 text-xs text-zinc-500">Expected recurring activity in the next 30 days.</p>
			</div>
			<Repeat2 size={16} class="text-violet-500" />
		</div>
		<div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
			{#each data.upcoming.slice(0, 6) as occurrence (occurrence.seriesId + occurrence.date)}
				{@const color = occurrence.category?.color ?? DEFAULT_CATEGORY_COLOR}
				<div class="flex items-center gap-3 rounded-xl bg-zinc-50 p-3 dark:bg-zinc-950">
					<span
						class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
						style="color: {color}; background: {color}18"
					>
						<CategoryIcon name={occurrence.category?.icon} size={14} />
					</span>
					<span class="min-w-0 flex-1">
						<span class="block truncate text-sm font-medium">{occurrence.name}</span>
						<span class="block text-[11px] text-zinc-400"
							>{formatDate(parseISO(occurrence.date), 'MMM d')}</span
						>
					</span>
					<span class="text-xs font-semibold tabular-nums"
						>{formatCurrency(occurrence.amount, data.currency)}</span
					>
				</div>
			{:else}
				<p class="py-5 text-sm text-zinc-400">Nothing expected in the next 30 days.</p>
			{/each}
		</div>
	</section>
</div>
