<script lang="ts">
	import { enhance } from '$app/forms';
	import { confirmAction } from '$lib/shared/confirm.svelte';
	import IconPicker from './IconPicker.svelte';
	import ColorSwatchPicker from './ColorSwatchPicker.svelte';
	import { DEFAULT_CATEGORY_COLOR } from '$lib/shared/palette';
	import type { CategoryGroupRow } from '$lib/server/repo/categoryGroups';

	let dialogEl: HTMLDialogElement;
	let mode = $state<'create' | 'edit'>('create');
	let submitting = $state(false);
	let errorMessage = $state<string | null>(null);
	let form = $state({
		id: null as number | null,
		name: '',
		icon: 'Layers3',
		color: DEFAULT_CATEGORY_COLOR
	});

	export function openCreate() {
		mode = 'create';
		errorMessage = null;
		form = { id: null, name: '', icon: 'Layers3', color: DEFAULT_CATEGORY_COLOR };
		dialogEl.showModal();
	}

	export function openEdit(group: CategoryGroupRow) {
		mode = 'edit';
		errorMessage = null;
		form = { id: group.id, name: group.name, icon: group.icon, color: group.color };
		dialogEl.showModal();
	}
</script>

<dialog bind:this={dialogEl} class="m-auto w-full max-w-sm rounded-xl p-0 backdrop:bg-black/30">
	<form
		method="POST"
		action={mode === 'create' ? '?/createGroup' : '?/updateGroup'}
		use:enhance={() => {
			submitting = true;
			return async ({ result, update }) => {
				submitting = false;
				if (result.type === 'failure') {
					errorMessage = (result.data?.error as string) ?? 'Something went wrong';
					return;
				}
				dialogEl.close();
				await update();
			};
		}}
		class="flex flex-col gap-4 p-5"
	>
		{#if form.id != null}<input type="hidden" name="id" value={form.id} />{/if}
		<div>
			<h2 class="text-base font-semibold text-zinc-900">
				{mode === 'create' ? 'New category group' : 'Edit group'}
			</h2>
			<p class="mt-1 text-xs text-zinc-500">
				The group identity replaces individual category details on the calendar.
			</p>
		</div>

		{#if errorMessage}
			<p class="rounded-md bg-red-50 px-3 py-2 text-xs text-red-600">{errorMessage}</p>
		{/if}

		<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
			Name
			<input
				name="name"
				bind:value={form.name}
				required
				placeholder="Home, Food, Transportation…"
				class="rounded-md border border-zinc-200 px-3 py-2 text-sm font-normal"
			/>
		</label>

		<div class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
			Icon
			<IconPicker bind:value={form.icon} />
			<input type="hidden" name="icon" value={form.icon} />
		</div>

		<div class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
			Color
			<ColorSwatchPicker bind:value={form.color} />
			<input type="hidden" name="color" value={form.color} />
		</div>

		<div class="mt-1 flex items-center justify-between">
			<div>
				{#if mode === 'edit'}
					<button
						type="submit"
						formaction="?/deleteGroup"
						class="text-xs font-medium text-red-600 hover:underline"
						onclick={async (event) => {
							const button = event.currentTarget;
							event.preventDefault();
							if (
								await confirmAction({
									title: 'Delete group?',
									message: `Categories in "${form.name}" will become ungrouped.`,
									confirmLabel: 'Delete',
									danger: true
								})
							) {
								button.form?.requestSubmit(button);
							}
						}}
					>
						Delete
					</button>
				{/if}
			</div>
			<div class="flex gap-2">
				<button
					type="button"
					class="rounded-md px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100"
					onclick={() => dialogEl.close()}
				>
					Cancel
				</button>
				<button
					type="submit"
					disabled={submitting}
					class="rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
				>
					{submitting ? 'Saving…' : 'Save group'}
				</button>
			</div>
		</div>
	</form>
</dialog>
