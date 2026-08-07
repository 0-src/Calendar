<script lang="ts">
	import { differenceInCalendarDays, format as formatDate, parseISO } from 'date-fns';
	import { resolve } from '$app/paths';
	import AlertTriangle from '@lucide/svelte/icons/alert-triangle';
	import CheckCircle2 from '@lucide/svelte/icons/check-circle-2';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Gauge from '@lucide/svelte/icons/gauge';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Repeat2 from '@lucide/svelte/icons/repeat-2';
	import CategoryIcon from '$lib/components/CategoryIcon.svelte';
	import { formatCurrency } from '$lib/shared/format';
	import { DEFAULT_CATEGORY_COLOR } from '$lib/shared/palette';

	let { data }: { data: import('./$types').PageData } = $props();

	type Budget = (typeof data.progress)[number];
	let selectedId = $state<number | null>(null);
	const selected = $derived(data.progress.find((budget) => budget.id === selectedId) ?? null);

	$effect(() => {
		if (selectedId == null && data.progress[0]) selectedId = data.progress[0].id;
	});

	function usedPercent(budget: Budget) {
		return budget.amount > 0 ? Math.round((budget.spent / budget.amount) * 100) : 0;
	}

	function elapsedPercent(budget: Budget) {
		const total =
			differenceInCalendarDays(parseISO(budget.periodEnd), parseISO(budget.periodStart)) + 1;
		const elapsed =
			differenceInCalendarDays(parseISO(data.today), parseISO(budget.periodStart)) + 1;
		return Math.min(100, Math.max(0, Math.round((elapsed / total) * 100)));
	}

	function projectedSpend(budget: Budget) {
		const elapsed = elapsedPercent(budget);
		return elapsed > 0 ? budget.spent / (elapsed / 100) : budget.spent;
	}

	function signedExpense(amount: number) {
		return amount === 0 ? 0 : -Math.abs(amount);
	}

	function identity(budget: Budget) {
		return {
			name: budget.name ?? budget.groupName ?? budget.categoryName ?? 'Budget',
			subject: budget.groupName ?? budget.categoryName ?? 'Unknown category',
			icon: budget.groupIcon ?? budget.categoryIcon,
			color: budget.groupColor ?? budget.categoryColor ?? DEFAULT_CATEGORY_COLOR
		};
	}

	const totalLimit = $derived(data.progress.reduce((sum, budget) => sum + budget.amount, 0));
	const totalSpent = $derived(data.progress.reduce((sum, budget) => sum + budget.spent, 0));
	const atRisk = $derived(
		data.progress.filter((budget) => projectedSpend(budget) > budget.amount).length
	);
	const selectedTransactions = $derived.by(() => {
		if (!selected) return [];
		return data.transactions.filter(
			(transaction) =>
				transaction.date >= selected.periodStart &&
				(selected.groupId
					? transaction.category?.groupId === selected.groupId
					: transaction.category?.id === selected.categoryId) &&
				transaction.amount < 0
		);
	});
</script>

<div class="flex flex-col gap-5">
	<header class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
		<div>
			<p class="mb-1 text-xs font-semibold tracking-[0.16em] text-zinc-400 uppercase">Planning</p>
			<h1 class="text-2xl font-semibold tracking-tight">Budget performance</h1>
			<p class="mt-1 text-sm text-zinc-500">See what is on track, what is drifting, and why.</p>
		</div>
		<a
			href={resolve('/manage/budgets')}
			class="flex items-center justify-center gap-1.5 rounded-lg bg-[var(--theme-accent)] px-3.5 py-2 text-sm font-semibold text-white"
		>
			<Pencil size={14} /> Manage budgets
		</a>
	</header>

	<section class="grid gap-3 sm:grid-cols-3">
		<div class="rounded-2xl border border-zinc-200 bg-white p-4">
			<p class="text-xs font-semibold text-zinc-500">Active limits</p>
			<p class="mt-2 text-xl font-semibold tabular-nums">
				{formatCurrency(totalLimit, data.currency)}
			</p>
			<p class="mt-1 text-[11px] text-zinc-400">{data.progress.length} active budgets</p>
		</div>
		<div class="rounded-2xl border border-zinc-200 bg-white p-4">
			<p class="text-xs font-semibold text-zinc-500">Spent this period</p>
			<p class="mt-2 text-xl font-semibold tabular-nums">
				{formatCurrency(signedExpense(totalSpent), data.currency)}
			</p>
			<p class="mt-1 text-[11px] text-zinc-400">
				{formatCurrency(Math.max(totalLimit - totalSpent, 0), data.currency)} remaining
			</p>
		</div>
		<div class="rounded-2xl border border-zinc-200 bg-white p-4">
			<p class="text-xs font-semibold text-zinc-500">Needs attention</p>
			<p class="mt-2 text-xl font-semibold {atRisk ? 'text-orange-600' : 'text-emerald-600'}">
				{atRisk}
			</p>
			<p class="mt-1 text-[11px] text-zinc-400">
				{atRisk === 1 ? 'budget is' : 'budgets are'} projected over limit
			</p>
		</div>
	</section>

	{#if data.progress.length}
		<section class="grid gap-4 lg:grid-cols-[minmax(18rem,0.8fr)_minmax(0,1.4fr)]">
			<div class="rounded-2xl border border-zinc-200 bg-white p-3">
				<div class="px-2 pt-1 pb-3">
					<h2 class="text-sm font-semibold">Current budgets</h2>
					<p class="mt-0.5 text-xs text-zinc-500">Select one to investigate its spending.</p>
				</div>
				<div class="flex max-h-[32rem] flex-col gap-1 overflow-y-auto overscroll-contain">
					{#each data.progress as budget (budget.id)}
						{@const item = identity(budget)}
						{@const used = usedPercent(budget)}
						{@const pace = projectedSpend(budget)}
						{@const risky = pace > budget.amount}
						<button
							type="button"
							onclick={() => (selectedId = budget.id)}
							class="rounded-xl border p-3 text-left transition {selectedId === budget.id
								? 'border-[var(--theme-accent)] bg-zinc-50 dark:bg-zinc-800'
								: 'border-transparent hover:bg-zinc-50 dark:hover:bg-zinc-800/60'}"
						>
							<span class="flex items-center gap-3">
								<span
									class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
									style="color: {item.color}; background: {item.color}18"
								>
									<CategoryIcon name={item.icon} size={16} />
								</span>
								<span class="min-w-0 flex-1">
									<span class="flex items-center gap-1.5">
										<span class="truncate text-sm font-semibold">{item.name}</span>
										{#if risky}
											<AlertTriangle size={12} class="shrink-0 text-orange-500" />
										{:else}
											<CheckCircle2 size={12} class="shrink-0 text-emerald-500" />
										{/if}
									</span>
									<span class="block text-[11px] text-zinc-400">
										{formatCurrency(signedExpense(budget.spent), data.currency)} of
										{formatCurrency(budget.amount, data.currency)}
									</span>
								</span>
								<span class="text-xs font-semibold {risky ? 'text-orange-600' : ''}">{used}%</span>
								<ChevronRight size={13} class="text-zinc-300" />
							</span>
							<span
								class="mt-3 block h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-700"
							>
								<span
									class="block h-full rounded-full"
									style="width: {Math.min(used, 100)}%; background: {risky
										? '#ea580c'
										: item.color}"
								></span>
							</span>
						</button>
					{/each}
				</div>
			</div>

			{#if selected}
				{@const selectedItem = identity(selected)}
				{@const projected = projectedSpend(selected)}
				{@const remaining = selected.amount - selected.spent}
				{@const risky = projected > selected.amount}
				<div class="overflow-hidden rounded-2xl border border-zinc-200 bg-white">
					<div class="border-b border-zinc-100 p-4 sm:p-5">
						<div class="flex items-start gap-3">
							<span
								class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
								style="color: {selectedItem.color}; background: {selectedItem.color}18"
							>
								<CategoryIcon name={selectedItem.icon} size={18} />
							</span>
							<div class="min-w-0 flex-1">
								<h2 class="truncate text-base font-semibold">{selectedItem.name}</h2>
								<p class="text-xs text-zinc-400">
									{formatDate(parseISO(selected.periodStart), 'MMM d')} –
									{formatDate(parseISO(selected.periodEnd), 'MMM d')} ·
									{selected.transactionCount} transactions
								</p>
							</div>
							<span
								class="rounded-full px-2.5 py-1 text-[11px] font-semibold {risky
									? 'bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300'
									: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'}"
							>
								{risky ? 'At risk' : 'On track'}
							</span>
						</div>
						<div class="mt-4 grid grid-cols-3 gap-2">
							<div class="rounded-xl bg-zinc-50 p-3 dark:bg-zinc-950">
								<p class="text-[10px] font-semibold text-zinc-400 uppercase">Remaining</p>
								<p
									class="mt-1 text-sm font-semibold tabular-nums {remaining < 0
										? 'text-red-600'
										: ''}"
								>
									{formatCurrency(remaining, data.currency)}
								</p>
							</div>
							<div class="rounded-xl bg-zinc-50 p-3 dark:bg-zinc-950">
								<p class="text-[10px] font-semibold text-zinc-400 uppercase">Time elapsed</p>
								<p class="mt-1 text-sm font-semibold">{elapsedPercent(selected)}%</p>
							</div>
							<div class="rounded-xl bg-zinc-50 p-3 dark:bg-zinc-950">
								<p class="text-[10px] font-semibold text-zinc-400 uppercase">Projected</p>
								<p class="mt-1 text-sm font-semibold tabular-nums {risky ? 'text-orange-600' : ''}">
									{formatCurrency(signedExpense(projected), data.currency)}
								</p>
							</div>
						</div>
					</div>
					<div class="px-4 py-3 sm:px-5">
						<h3 class="text-xs font-semibold text-zinc-500">What made up this spending</h3>
					</div>
					<div class="max-h-[19rem] overflow-y-auto overscroll-contain">
						{#each selectedTransactions as transaction (transaction.id)}
							{@const color = transaction.category?.color ?? DEFAULT_CATEGORY_COLOR}
							<div class="flex items-center gap-3 border-t border-zinc-100 px-4 py-3 sm:px-5">
								<span
									class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
									style="color: {color}; background: {color}18"
								>
									<CategoryIcon name={transaction.category?.icon} size={14} />
								</span>
								<span class="min-w-0 flex-1">
									<span class="flex items-center gap-1.5">
										<span class="truncate text-sm font-medium">{transaction.description}</span>
										{#if transaction.recurringSeriesId}
											<Repeat2 size={10} class="shrink-0 text-violet-500" />
										{/if}
									</span>
									<span class="block truncate text-[11px] text-zinc-400">
										{formatDate(parseISO(transaction.date), 'MMM d')} ·
										{transaction.category?.name ?? 'Uncategorized'}
										{transaction.accountName ? ` · ${transaction.accountName}` : ''}
									</span>
								</span>
								<span class="text-sm font-semibold tabular-nums">
									{formatCurrency(transaction.amount, data.currency)}
								</span>
							</div>
						{:else}
							<p class="py-12 text-center text-sm text-zinc-400">No spending in this period yet.</p>
						{/each}
					</div>
				</div>
			{/if}
		</section>
	{:else}
		<section class="rounded-2xl border border-dashed border-zinc-300 py-20 text-center">
			<Gauge size={28} class="mx-auto text-zinc-300" />
			<h2 class="mt-3 text-sm font-semibold">No active budgets</h2>
			<p class="mt-1 text-xs text-zinc-400">
				Create a group budget to start comparing plans with actual spending.
			</p>
			<a
				href={resolve('/manage/budgets')}
				class="mt-4 inline-block rounded-lg bg-[var(--theme-accent)] px-3.5 py-2 text-sm font-semibold text-white"
			>
				Create a budget
			</a>
		</section>
	{/if}
</div>
