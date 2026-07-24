<script lang="ts">
	import { confirmStore } from '$lib/shared/confirm.svelte';

	let dialogEl = $state<HTMLDialogElement | null>(null);

	$effect(() => {
		if (confirmStore.current && dialogEl && !dialogEl.open) {
			dialogEl.showModal();
		}
	});

	function settle(confirmed: boolean) {
		dialogEl?.close();
		confirmStore.settle(confirmed);
	}
</script>

{#if confirmStore.current}
	<dialog
		bind:this={dialogEl}
		class="m-auto w-full max-w-sm rounded-lg p-0 backdrop:bg-black/30 dark:bg-zinc-900"
		oncancel={(e) => {
			e.preventDefault();
			settle(false);
		}}
	>
		<div class="flex flex-col gap-3 p-5">
			<h2 class="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
				{confirmStore.current.title}
			</h2>
			<p class="text-sm text-zinc-600 dark:text-zinc-400">{confirmStore.current.message}</p>
			<div class="mt-1 flex justify-end gap-2">
				<button
					type="button"
					class="rounded-md px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
					onclick={() => settle(false)}
				>
					Cancel
				</button>
				<button
					type="button"
					class="rounded-md px-3 py-1.5 text-sm font-medium text-white {confirmStore.current.danger
						? 'bg-red-600 hover:bg-red-700'
						: 'bg-zinc-900 hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300'}"
					onclick={() => settle(true)}
				>
					{confirmStore.current.confirmLabel ?? 'Confirm'}
				</button>
			</div>
		</div>
	</dialog>
{/if}
