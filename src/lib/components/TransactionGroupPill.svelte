<script lang="ts">
	import CategoryIcon from './CategoryIcon.svelte';
	import Layers3 from '@lucide/svelte/icons/layers-3';
	import Repeat from '@lucide/svelte/icons/repeat';
	import { formatCurrency } from '$lib/shared/format';

	let {
		group,
		count,
		recurringCount = 0,
		amount,
		onclick
	}: {
		group: { name: string; icon: string; color: string };
		count: number;
		recurringCount?: number;
		amount: number;
		onclick?: () => void;
	} = $props();
</script>

<button
	type="button"
	tabindex="-1"
	class="calendar-event calendar-event-group font-semibold"
	style:--event-color={group.color}
	title="{group.name} · {count} transactions{recurringCount > 0
		? ` · ${recurringCount} recurring`
		: ''}"
	onclick={(event) => {
		event.stopPropagation();
		onclick?.();
	}}
>
	<span class="relative flex h-3.5 w-3.5 shrink-0 items-center justify-center">
		<Layers3 size={12} strokeWidth={2.3} />
		<CategoryIcon
			name={group.icon}
			size={7}
			class="absolute -right-0.5 -bottom-0.5 rounded-full bg-white dark:bg-zinc-900"
		/>
	</span>
	{#if recurringCount > 0}
		<span
			class="flex shrink-0 items-center gap-0.5 rounded-full bg-white/70 px-1 text-[9px] dark:bg-black/25"
		>
			<Repeat size={8} strokeWidth={2.4} />
			{recurringCount}
		</span>
	{/if}
	<span class="min-w-0 flex-1 truncate">{group.name}</span>
	<span class="shrink-0 rounded-full bg-white/70 px-1 text-[9px] dark:bg-black/25">{count}</span>
	<span class="shrink-0 font-semibold tabular-nums">{formatCurrency(amount)}</span>
</button>
