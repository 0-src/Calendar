<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import { CATEGORY_COLOR_PALETTE } from '$lib/shared/palette';

	let { value = $bindable() }: { value: string } = $props();
</script>

<div class="flex flex-wrap gap-1.5">
	{#each CATEGORY_COLOR_PALETTE as color (color)}
		<button
			type="button"
			class="flex h-7 w-7 items-center justify-center rounded-full ring-1 ring-black/10 ring-inset"
			style="background-color: {color};"
			onclick={() => (value = color)}
			aria-label={color}
			aria-pressed={value === color}
		>
			{#if value === color}
				<Check size={14} class="text-white drop-shadow" />
			{/if}
		</button>
	{/each}
</div>
