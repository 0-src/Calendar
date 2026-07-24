<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';

	let { data }: { data: import('./$types').PageData } = $props();
</script>

<div class="flex flex-col gap-4">
	<div class="flex items-center justify-between">
		<h1 class="text-lg font-semibold">Import History</h1>
		<a
			href={resolve('/import')}
			class="flex items-center gap-1 text-sm font-medium text-zinc-500 hover:text-zinc-700"
		>
			<ArrowLeft size={14} /> Back to import
		</a>
	</div>

	{#if data.batches.length === 0}
		<p
			class="rounded-lg border border-dashed border-zinc-200 bg-white p-6 text-center text-sm text-zinc-400"
		>
			No imports yet.
		</p>
	{:else}
		<div class="flex flex-col gap-2">
			{#each data.batches as batch (batch.id)}
				<div
					class="flex items-center justify-between rounded-lg border border-zinc-200 bg-white px-4 py-3"
				>
					<div class="min-w-0">
						<p class="truncate text-sm font-medium text-zinc-900">{batch.filename}</p>
						<p class="truncate text-xs text-zinc-500">
							{batch.rowCount} rows &middot; {batch.accountName ?? 'Unknown account'} &middot;
							{new Date(batch.importedAt).toLocaleString()} &middot; {batch.fileType.toUpperCase()}
						</p>
					</div>
					<form
						method="POST"
						action="?/undo"
						use:enhance={() => {
							return async ({ result, update }) => {
								if (result.type === 'success') await update();
							};
						}}
					>
						<input type="hidden" name="id" value={batch.id} />
						<button
							type="submit"
							class="shrink-0 rounded-md px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
							onclick={(e) => {
								if (
									!confirm(
										`Undo this import? This deletes all ${batch.rowCount} transactions from "${batch.filename}".`
									)
								)
									e.preventDefault();
							}}
						>
							Undo
						</button>
					</form>
				</div>
			{/each}
		</div>
	{/if}
</div>
