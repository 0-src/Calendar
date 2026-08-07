<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';

	let {
		name,
		value = $bindable(),
		options,
		label,
		onchange
	}: {
		name: string;
		value: string;
		options: { value: string; label: string; description?: string }[];
		label: string;
		onchange?: (value: string) => void;
	} = $props();

	let details: HTMLDetailsElement;
	const selected = $derived(options.find((option) => option.value === value) ?? options[0]);

	function choose(next: string) {
		value = next;
		onchange?.(next);
		details.open = false;
	}
</script>

<input type="hidden" {name} {value} />
<details bind:this={details} class="group relative">
	<summary
		class="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 marker:hidden hover:border-zinc-300 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
		aria-label={label}
	>
		<span class="min-w-0 truncate">{selected?.label ?? 'No options available'}</span>
		<ChevronDown size={14} class="shrink-0 text-zinc-400 transition group-open:rotate-180" />
	</summary>
	<div
		class="absolute top-full right-0 left-0 z-30 mt-1 max-h-56 overflow-y-auto overscroll-contain rounded-xl border border-zinc-200 bg-white p-1 shadow-xl dark:border-zinc-700 dark:bg-zinc-800"
		onwheel={(event) => event.stopPropagation()}
	>
		{#each options as option (option.value)}
			<button
				type="button"
				class="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left {value ===
				option.value
					? 'bg-zinc-100 text-zinc-900 dark:bg-zinc-700 dark:text-zinc-100'
					: 'text-zinc-600 hover:bg-zinc-50 dark:text-zinc-300 dark:hover:bg-zinc-700/60'}"
				onclick={() => choose(option.value)}
			>
				<span
					class="h-1.5 w-1.5 shrink-0 rounded-full {value === option.value
						? 'bg-[var(--theme-accent)]'
						: 'bg-transparent'}"
				></span>
				<span class="min-w-0">
					<span class="block text-sm font-medium">{option.label}</span>
					{#if option.description}
						<span class="block truncate text-[11px] text-zinc-400">{option.description}</span>
					{/if}
				</span>
			</button>
		{/each}
	</div>
</details>
