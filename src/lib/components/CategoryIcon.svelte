<script lang="ts">
	import { CATEGORY_ICONS } from '$lib/shared/categoryIcons';
	import { DEFAULT_CATEGORY_ICON } from '$lib/shared/icons';

	let {
		name = DEFAULT_CATEGORY_ICON,
		size = 14,
		class: className = ''
	}: { name?: string | null; size?: number; class?: string } = $props();

	const IconComponent = $derived(
		CATEGORY_ICONS[(name ?? DEFAULT_CATEGORY_ICON) as keyof typeof CATEGORY_ICONS] ??
			CATEGORY_ICONS.CircleDashed
	);
</script>

<IconComponent {size} class={className} />
