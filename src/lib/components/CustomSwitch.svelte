<script lang="ts">
	let {
		checked = $bindable(),
		label
	}: {
		checked: boolean;
		label: string;
	} = $props();
</script>

<button
	type="button"
	role="switch"
	aria-checked={checked}
	aria-label={label}
	class="relative h-6 w-11 shrink-0 rounded-full p-0.5 transition-colors {checked
		? 'bg-[var(--theme-accent)]'
		: 'bg-zinc-200 dark:bg-zinc-700'}"
	onclick={() => (checked = !checked)}
>
	<span
		class="block h-5 w-5 rounded-full bg-white shadow-sm transition-transform {checked
			? 'translate-x-5'
			: 'translate-x-0'}"
	></span>
</button>
