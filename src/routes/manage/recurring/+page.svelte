<script lang="ts">
	import { enhance } from '$app/forms';
	import BrainCircuit from '@lucide/svelte/icons/brain-circuit';
	import CalendarOff from '@lucide/svelte/icons/calendar-off';
	import Plus from '@lucide/svelte/icons/plus';
	import X from '@lucide/svelte/icons/x';
	import CategoryIcon from '$lib/components/CategoryIcon.svelte';
	import RecurringDialog from '$lib/components/RecurringDialog.svelte';
	import { formatCurrency } from '$lib/shared/format';
	import { DEFAULT_CATEGORY_COLOR } from '$lib/shared/palette';

	let { data }: { data: import('./$types').PageData } = $props();

	let dialog: ReturnType<typeof RecurringDialog>;

	function ordinal(n: number): string {
		const s = ['th', 'st', 'nd', 'rd'];
		const v = n % 100;
		return n + (s[(v - 20) % 10] ?? s[v] ?? s[0]);
	}

	function describeCadence(
		cadence: string,
		dayOfMonth: number | null,
		intervalDays: number | null
	): string {
		switch (cadence) {
			case 'weekly':
				return 'Weekly';
			case 'biweekly':
				return 'Every 2 weeks';
			case 'monthly':
				return `Monthly on the ${ordinal(dayOfMonth ?? 1)}`;
			case 'custom_days':
				return `Every ${intervalDays} days`;
			default:
				return '';
		}
	}

	function formatDateLabel(date: string): string {
		return new Date(`${date}T00:00:00`).toLocaleDateString('en-US', {
			month: 'short',
			day: 'numeric',
			year: 'numeric'
		});
	}
</script>

<div class="flex flex-col gap-4">
	<div class="flex items-center justify-between">
		<h1 class="text-lg font-semibold">Recurring Charges</h1>
		<button
			type="button"
			class="flex items-center gap-1 rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
			onclick={() => dialog.openCreate()}
		>
			<Plus size={14} /> Add recurring charge
		</button>
	</div>

	{#if data.candidates.length > 0}
		<section
			class="flex flex-col gap-3 rounded-xl border border-violet-200 bg-violet-50/60 p-4 dark:border-violet-900 dark:bg-violet-950/30"
		>
			<div class="flex items-start gap-3">
				<span
					class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-violet-600 dark:bg-violet-900 dark:text-violet-300"
				>
					<BrainCircuit size={18} />
				</span>
				<div>
					<h2 class="text-sm font-semibold text-zinc-900">Patterns worth reviewing</h2>
					<p class="text-xs text-zinc-500">
						These are ranked suggestions, not automatic changes. Review the evidence before saving.
					</p>
				</div>
			</div>

			<div class="grid gap-2 lg:grid-cols-2">
				{#each data.candidates as candidate (candidate.key)}
					<article class="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4">
						<div class="flex items-start justify-between gap-3">
							<div class="min-w-0">
								<p class="truncate text-sm font-semibold text-zinc-900">{candidate.name}</p>
								<p class="mt-0.5 text-xs text-zinc-500">
									{candidate.cadence === 'monthly'
										? candidate.monthEnd
											? 'Monthly · end of month'
											: `Monthly · around day ${candidate.expectedDayOfMonth}`
										: candidate.cadence === 'biweekly'
											? 'Every two weeks'
											: 'Weekly'}
								</p>
							</div>
							<span
								class="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase {candidate.confidence ===
								'high'
									? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
									: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300'}"
							>
								{candidate.confidence} · {Math.round(candidate.score * 100)}%
							</span>
						</div>

						<div class="flex items-baseline justify-between gap-3">
							<p class="text-xs text-zinc-500">
								{candidate.matchedTransactionIds.length} matched
								{#if candidate.ambiguousTransactionIds.length > 0}
									· {candidate.ambiguousTransactionIds.length} ambiguous
								{/if}
							</p>
							<p class="text-sm font-semibold text-zinc-900 tabular-nums">
								{candidate.amountVaries
									? `${formatCurrency(candidate.minAmount)}–${formatCurrency(candidate.maxAmount)}`
									: formatCurrency(candidate.expectedAmount)}
							</p>
						</div>

						<p class="line-clamp-2 text-xs text-zinc-500">{candidate.reasons.join(' · ')}</p>

						<div class="flex items-center justify-between">
							<form method="POST" action="?/rejectCandidate" use:enhance>
								<input type="hidden" name="key" value={candidate.key} />
								<button
									type="submit"
									class="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
								>
									<X size={12} /> Not recurring
								</button>
							</form>
							<button
								type="button"
								class="rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
								onclick={() => dialog.openFromCandidate(candidate)}
							>
								Review suggestion
							</button>
						</div>
					</article>
				{/each}
			</div>
		</section>
	{/if}

	{#if data.rejectedCount > 0}
		<form method="POST" action="?/restoreRejectedCandidates" use:enhance class="-mt-2">
			<button type="submit" class="text-xs text-zinc-400 hover:text-zinc-600 hover:underline">
				Restore {data.rejectedCount} rejected suggestion{data.rejectedCount === 1 ? '' : 's'}
			</button>
		</form>
	{/if}

	{#if data.series.length === 0}
		<p
			class="rounded-lg border border-dashed border-zinc-200 bg-white p-6 text-center text-sm text-zinc-400 dark:border-zinc-700 dark:bg-zinc-900"
		>
			No recurring charges yet. Add subscriptions, rent, or paychecks to see them projected on the
			calendar.
		</p>
	{:else}
		<div class="flex flex-col gap-2">
			{#each data.series as s (s.id)}
				{@const color = s.displayColor ?? s.groupColor ?? s.categoryColor ?? DEFAULT_CATEGORY_COLOR}
				<button
					type="button"
					class="flex items-center justify-between rounded-lg border border-zinc-200 bg-white px-4 py-3 text-left hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800 {s.isActive
						? ''
						: 'opacity-50'}"
					onclick={() => dialog.openEdit(s)}
				>
					<div class="flex min-w-0 items-center gap-3">
						<span
							class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
							style="background-color: {color}1A; color: {color};"
						>
							<CategoryIcon name={s.displayIcon ?? s.groupIcon ?? s.categoryIcon} size={16} />
						</span>
						<div class="min-w-0">
							<p class="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
								{s.name}
								{#if !s.isActive}
									<span class="ml-1 text-xs font-normal text-zinc-400">(inactive)</span>
								{/if}
							</p>
							<p class="truncate text-xs text-zinc-500 dark:text-zinc-400">
								{describeCadence(s.cadence, s.dayOfMonth, s.intervalDays)}{s.accountName
									? ` · ${s.accountName}`
									: ''}
							</p>
						</div>
					</div>
					<span
						class="shrink-0 text-sm font-medium tabular-nums {s.amount >= 0
							? 'text-emerald-600'
							: 'text-zinc-900 dark:text-zinc-100'}"
					>
						{formatCurrency(s.amount)}
					</span>
				</button>
			{/each}
		</div>
	{/if}

	{#if data.skips.length > 0}
		<div
			class="flex flex-col gap-2 rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900"
		>
			<p class="flex items-center gap-1.5 text-sm font-medium text-zinc-700 dark:text-zinc-300">
				<CalendarOff size={14} class="text-zinc-400" /> Skipped occurrences
			</p>
			<div class="flex flex-col divide-y divide-zinc-100 dark:divide-zinc-800">
				{#each data.skips as skip (skip.recurringSeriesId + skip.occurrenceDate)}
					<div class="flex items-center justify-between py-2">
						<p class="min-w-0 truncate text-sm text-zinc-700 dark:text-zinc-300">
							{skip.seriesName}
							<span class="text-zinc-400">on {formatDateLabel(skip.occurrenceDate)}</span>
						</p>
						<form method="POST" action="?/unskip" use:enhance>
							<input type="hidden" name="seriesId" value={skip.recurringSeriesId} />
							<input type="hidden" name="date" value={skip.occurrenceDate} />
							<button
								type="submit"
								class="shrink-0 rounded-md px-2.5 py-1 text-xs font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
							>
								Restore
							</button>
						</form>
					</div>
				{/each}
			</div>
		</div>
	{/if}
</div>

<RecurringDialog bind:this={dialog} categories={data.categories} accounts={data.accounts} />
