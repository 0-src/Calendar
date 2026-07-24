<script lang="ts">
	import { enhance } from '$app/forms';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronUp from '@lucide/svelte/icons/chevron-up';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import CategoryIcon from '$lib/components/CategoryIcon.svelte';
	import CategoryDialog from '$lib/components/CategoryDialog.svelte';
	import CategoryGroupDialog from '$lib/components/CategoryGroupDialog.svelte';
	import { confirmAction } from '$lib/shared/confirm.svelte';

	let { data }: { data: import('./$types').PageData } = $props();

	let dialog: ReturnType<typeof CategoryDialog>;
	let groupDialog: ReturnType<typeof CategoryGroupDialog>;

	const groupedCategories = $derived(
		data.groups.map((g) => ({
			group: g,
			categories: data.categories.filter((c) => c.groupId === g.id)
		}))
	);
	const ungrouped = $derived(data.categories.filter((c) => c.groupId === null));
</script>

<div class="flex flex-col gap-6">
	<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
		<h1 class="text-lg font-semibold">Categories</h1>
		<button
			type="button"
			class="flex items-center gap-1 rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
			onclick={() => groupDialog.openCreate()}
		>
			<Plus size={14} /> Add group
		</button>
	</div>

	{#each groupedCategories as { group, categories } (group.id)}
		<div class="flex flex-col gap-3 rounded-lg border border-zinc-200 bg-white p-4">
			<div class="flex items-center justify-between">
				<button
					type="button"
					class="flex min-w-0 items-center gap-2 rounded-md p-1 text-left hover:bg-zinc-50"
					onclick={() => groupDialog.openEdit(group)}
				>
					<span
						class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
						style="background-color: {group.color}1A; color: {group.color};"
					>
						<CategoryIcon name={group.icon} size={16} />
					</span>
					<span>
						<span class="block text-sm font-semibold text-zinc-900">{group.name}</span>
						<span class="block text-[11px] text-zinc-400">
							{categories.length} categor{categories.length === 1 ? 'y' : 'ies'} · click to edit
						</span>
					</span>
				</button>
				<div class="flex items-center gap-1">
					<form method="POST" action="?/moveGroup" use:enhance>
						<input type="hidden" name="id" value={group.id} />
						<input type="hidden" name="direction" value="up" />
						<button
							type="submit"
							class="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
							aria-label="Move group up"
						>
							<ChevronUp size={14} />
						</button>
					</form>
					<form method="POST" action="?/moveGroup" use:enhance>
						<input type="hidden" name="id" value={group.id} />
						<input type="hidden" name="direction" value="down" />
						<button
							type="submit"
							class="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
							aria-label="Move group down"
						>
							<ChevronDown size={14} />
						</button>
					</form>
					<form method="POST" action="?/deleteGroup" use:enhance>
						<input type="hidden" name="id" value={group.id} />
						<button
							type="submit"
							class="rounded p-1 text-zinc-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
							aria-label="Delete {group.name}"
							onclick={async (event) => {
								const button = event.currentTarget;
								event.preventDefault();
								if (
									await confirmAction({
										title: `Delete "${group.name}"?`,
										message:
											'Its categories will remain available but will no longer belong to this group.',
										confirmLabel: 'Delete group',
										danger: true
									})
								) {
									button.form?.requestSubmit(button);
								}
							}}
						>
							<Trash2 size={14} />
						</button>
					</form>
				</div>
			</div>

			<div class="flex flex-wrap gap-2">
				{#each categories as c (c.id)}
					<div class="flex items-center rounded-full border border-zinc-200 bg-white">
						<button
							type="button"
							class="flex items-center gap-1.5 rounded-l-full py-1 pr-1.5 pl-2.5 text-xs font-medium hover:bg-zinc-50"
							onclick={() => dialog.openEdit(c)}
						>
							<span
								class="flex h-4 w-4 items-center justify-center rounded-full"
								style="background-color: {c.color}1A; color: {c.color};"
							>
								<CategoryIcon name={c.icon} size={10} />
							</span>
							{c.name}
						</button>
						{#if !c.isSystem}
							<form method="POST" action="?/deleteCategory" use:enhance>
								<input type="hidden" name="id" value={c.id} />
								<button
									type="submit"
									class="mr-1 rounded-full p-1 text-zinc-300 hover:bg-red-50 hover:text-red-600"
									aria-label="Delete {c.name}"
									onclick={async (event) => {
										const button = event.currentTarget;
										event.preventDefault();
										if (
											await confirmAction({
												title: `Delete "${c.name}"?`,
												message: 'Transactions using it will become Uncategorized.',
												confirmLabel: 'Delete category',
												danger: true
											})
										) {
											button.form?.requestSubmit(button);
										}
									}}
								>
									<Trash2 size={11} />
								</button>
							</form>
						{/if}
					</div>
				{/each}
				<button
					type="button"
					class="flex items-center gap-1 rounded-full border border-dashed border-zinc-300 px-2.5 py-1 text-xs font-medium text-zinc-500 hover:border-zinc-400 hover:text-zinc-700"
					onclick={() => dialog.openCreate(group.id)}
				>
					<Plus size={12} /> Add
				</button>
			</div>
		</div>
	{/each}

	<div class="flex flex-col gap-3 rounded-lg border border-zinc-200 bg-white p-4">
		<h2 class="text-sm font-semibold text-zinc-900">Ungrouped</h2>
		<div class="flex flex-wrap gap-2">
			{#each ungrouped as c (c.id)}
				<div class="flex items-center rounded-full border border-zinc-200 bg-white">
					<button
						type="button"
						class="flex items-center gap-1.5 rounded-l-full py-1 pr-1.5 pl-2.5 text-xs font-medium hover:bg-zinc-50"
						onclick={() => dialog.openEdit(c)}
					>
						<span
							class="flex h-4 w-4 items-center justify-center rounded-full"
							style="background-color: {c.color}1A; color: {c.color};"
						>
							<CategoryIcon name={c.icon} size={10} />
						</span>
						{c.name}
					</button>
					{#if !c.isSystem}
						<form method="POST" action="?/deleteCategory" use:enhance>
							<input type="hidden" name="id" value={c.id} />
							<button
								type="submit"
								class="mr-1 rounded-full p-1 text-zinc-300 hover:bg-red-50 hover:text-red-600"
								aria-label="Delete {c.name}"
								onclick={async (event) => {
									const button = event.currentTarget;
									event.preventDefault();
									if (
										await confirmAction({
											title: `Delete "${c.name}"?`,
											message: 'Transactions using it will become Uncategorized.',
											confirmLabel: 'Delete category',
											danger: true
										})
									) {
										button.form?.requestSubmit(button);
									}
								}}
							>
								<Trash2 size={11} />
							</button>
						</form>
					{/if}
				</div>
			{/each}
			<button
				type="button"
				class="flex items-center gap-1 rounded-full border border-dashed border-zinc-300 px-2.5 py-1 text-xs font-medium text-zinc-500 hover:border-zinc-400 hover:text-zinc-700"
				onclick={() => dialog.openCreate(null)}
			>
				<Plus size={12} /> Add
			</button>
		</div>
	</div>
</div>

<CategoryDialog bind:this={dialog} groups={data.groups} />
<CategoryGroupDialog bind:this={groupDialog} />
