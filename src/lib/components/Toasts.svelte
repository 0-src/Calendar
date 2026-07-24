<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import { toastStore } from '$lib/shared/toast.svelte';

	async function runAction(toast: (typeof toastStore.toasts)[number]) {
		toastStore.dismiss(toast.id);
		await toast.onAction?.();
	}
</script>

{#if toastStore.toasts.length > 0}
	<div class="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2">
		{#each toastStore.toasts as toast (toast.id)}
			<div
				class="pointer-events-auto flex items-center gap-3 rounded-lg bg-zinc-900 px-4 py-2.5 text-sm text-white shadow-lg dark:bg-zinc-100 dark:text-zinc-900"
				role="status"
			>
				<span>{toast.message}</span>
				{#if toast.onAction}
					<button
						type="button"
						class="shrink-0 font-semibold text-emerald-400 hover:underline dark:text-emerald-600"
						onclick={() => runAction(toast)}
					>
						{toast.actionLabel ?? 'Undo'}
					</button>
				{/if}
				<button
					type="button"
					class="shrink-0 text-zinc-500 hover:text-zinc-300 dark:hover:text-zinc-600"
					aria-label="Dismiss"
					onclick={() => toastStore.dismiss(toast.id)}
				>
					<X size={14} />
				</button>
			</div>
		{/each}
	</div>
{/if}
