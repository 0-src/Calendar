<script lang="ts">
	import Repeat from '@lucide/svelte/icons/repeat';
	import CategoryIcon from '$lib/components/CategoryIcon.svelte';
	import { formatCurrency } from '$lib/shared/format';
	import { DEFAULT_CATEGORY_COLOR } from '$lib/shared/palette';
	import type { ProjectedOccurrence } from '$lib/shared/recurrence';

	let {
		occurrence,
		onclick
	}: {
		occurrence: ProjectedOccurrence;
		onclick?: () => void;
	} = $props();

	const displayCategory = $derived(occurrence.category);
	const color = $derived(
		occurrence.displayColor ?? displayCategory?.color ?? DEFAULT_CATEGORY_COLOR
	);
</script>

<button
	type="button"
	tabindex="-1"
	class="calendar-event calendar-event-expected"
	style:--event-color={color}
	title="{occurrence.name} · expected recurring transaction"
	onclick={(e) => {
		e.stopPropagation();
		onclick?.();
	}}
>
	<span
		class="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border border-violet-300 dark:border-violet-600"
	>
		<Repeat size={9} strokeWidth={2.3} />
	</span>
	<CategoryIcon
		name={occurrence.displayIcon ?? displayCategory?.icon}
		size={10}
		class="shrink-0 opacity-75"
	/>
	<span class="min-w-0 flex-1 truncate font-medium">
		{occurrence.name}
	</span>
	<span class="shrink-0 font-semibold tabular-nums">{formatCurrency(occurrence.amount)}</span>
</button>
