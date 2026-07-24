<script lang="ts">
	import { CATEGORY_ICONS } from '$lib/shared/categoryIcons';
	import { CATEGORY_ICON_NAMES } from '$lib/shared/icons';

	let { value = $bindable() }: { value: string } = $props();
</script>

<div class="grid grid-cols-8 gap-1">
	{#each CATEGORY_ICON_NAMES as name (name)}
		{@const IconComponent = CATEGORY_ICONS[name as keyof typeof CATEGORY_ICONS]}
		<button
			type="button"
			class="flex h-8 w-8 items-center justify-center rounded-md border {value === name
				? 'border-zinc-900 bg-zinc-900 text-white'
				: 'border-zinc-200 text-zinc-600 hover:bg-zinc-100'}"
			onclick={() => (value = name)}
			aria-label={name}
			aria-pressed={value === name}
		>
			<IconComponent size={15} />
		</button>
	{/each}
</div>
