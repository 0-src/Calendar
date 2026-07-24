<script lang="ts">
	let {
		checked,
		label,
		onchange
	}: {
		checked: boolean;
		label: string;
		onchange: () => void;
	} = $props();
</script>

<button
	type="button"
	role="checkbox"
	aria-checked={checked}
	aria-label={label}
	class="group flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition {checked
		? 'border-[var(--theme-accent)] bg-[var(--theme-accent)] shadow-sm'
		: 'border-zinc-300 bg-white hover:border-[var(--theme-accent)] dark:border-zinc-600 dark:bg-zinc-900'}"
	onclick={onchange}
>
	<span
		class="h-2 w-2 rounded-full bg-white transition {checked
			? 'scale-100 opacity-100'
			: 'scale-50 opacity-0 group-hover:opacity-40'}"
	></span>
</button>
