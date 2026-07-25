<script lang="ts">
	import CategoryIcon from '$lib/components/CategoryIcon.svelte';
	import Repeat from '@lucide/svelte/icons/repeat';
	import { formatCurrency } from '$lib/shared/format';
	import { DEFAULT_CATEGORY_COLOR } from '$lib/shared/palette';

	let {
		transaction,
		onclick
	}: {
		transaction: {
			description: string;
			amount: number;
			recurringSeriesId: number | null;
			recurringSeriesName?: string | null;
			recurringDisplayIcon?: string | null;
			recurringDisplayColor?: string | null;
			category: { name: string; icon: string; color: string } | null;
		};
		onclick?: () => void;
	} = $props();

	const color = $derived(
		transaction.recurringDisplayColor ??
			transaction.category?.color ??
			(transaction.recurringSeriesId != null ? '#8b5cf6' : DEFAULT_CATEGORY_COLOR)
	);
</script>

<button
	type="button"
	tabindex="-1"
	class="calendar-event {transaction.recurringSeriesId != null
		? 'calendar-event-recurring font-semibold'
		: transaction.category
			? 'calendar-event-category'
			: 'calendar-event-ordinary'}"
	style:--event-color={color}
	title={transaction.recurringSeriesName ?? transaction.description}
	onclick={(e) => {
		e.stopPropagation();
		onclick?.();
	}}
>
	{#if transaction.recurringSeriesId != null}
		<span
			class="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded bg-violet-200/70 dark:bg-violet-800"
		>
			{#if transaction.recurringDisplayIcon}
				<CategoryIcon name={transaction.recurringDisplayIcon} size={9} />
			{:else}
				<Repeat size={9} strokeWidth={2.5} />
			{/if}
		</span>
	{:else}
		<CategoryIcon name={transaction.category?.icon} size={11} class="shrink-0" />
	{/if}
	<span class="min-w-0 flex-1 truncate">
		{transaction.recurringSeriesName ?? transaction.description}
	</span>
	<span class="shrink-0 font-semibold tabular-nums">{formatCurrency(transaction.amount)}</span>
</button>
