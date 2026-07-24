<script lang="ts">
	import { enhance } from '$app/forms';
	import { confirmAction } from '$lib/shared/confirm.svelte';
	import IconPicker from '$lib/components/IconPicker.svelte';
	import ColorSwatchPicker from '$lib/components/ColorSwatchPicker.svelte';
	import CustomSelect from '$lib/components/CustomSelect.svelte';
	import { DEFAULT_CATEGORY_ICON } from '$lib/shared/icons';
	import { DEFAULT_CATEGORY_COLOR } from '$lib/shared/palette';
	import type { CategoryOption } from '$lib/server/repo/categories';
	import type { CategoryGroupRow } from '$lib/server/repo/categoryGroups';

	let { groups }: { groups: CategoryGroupRow[] } = $props();

	let dialogEl: HTMLDialogElement;
	let mode = $state<'create' | 'edit'>('create');
	let submitting = $state(false);
	let errorMessage = $state<string | null>(null);
	let isSystem = $state(false);

	let form = $state({
		id: null as number | null,
		name: '',
		icon: DEFAULT_CATEGORY_ICON,
		color: DEFAULT_CATEGORY_COLOR,
		kind: 'expense' as 'expense' | 'income',
		groupId: ''
	});

	export function openCreate(groupId: number | null) {
		mode = 'create';
		errorMessage = null;
		isSystem = false;
		form = {
			id: null,
			name: '',
			icon: DEFAULT_CATEGORY_ICON,
			color: DEFAULT_CATEGORY_COLOR,
			kind: 'expense',
			groupId: groupId != null ? String(groupId) : ''
		};
		dialogEl.showModal();
	}

	export function openEdit(c: CategoryOption) {
		mode = 'edit';
		errorMessage = null;
		isSystem = c.isSystem;
		form = {
			id: c.id,
			name: c.name,
			icon: c.icon,
			color: c.color,
			kind: c.kind,
			groupId: c.groupId != null ? String(c.groupId) : ''
		};
		dialogEl.showModal();
	}

	function close() {
		dialogEl.close();
	}
</script>

<dialog
	bind:this={dialogEl}
	class="m-auto w-full max-w-sm rounded-lg p-0 backdrop:bg-black/30"
	onclose={() => (errorMessage = null)}
>
	<form
		method="POST"
		action={mode === 'create' ? '?/createCategory' : '?/updateCategory'}
		use:enhance={() => {
			submitting = true;
			return async ({ result, update }) => {
				submitting = false;
				if (result.type === 'failure') {
					errorMessage = (result.data?.error as string) ?? 'Something went wrong';
				} else {
					close();
					await update();
				}
			};
		}}
		class="flex flex-col gap-3 p-5"
	>
		{#if form.id}
			<input type="hidden" name="id" value={form.id} />
		{/if}
		<h2 class="text-sm font-semibold text-zinc-900">
			{mode === 'create' ? 'New category' : 'Edit category'}
		</h2>

		{#if errorMessage}
			<p class="rounded bg-red-50 px-2 py-1 text-xs text-red-600">{errorMessage}</p>
		{/if}

		<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
			Name
			<input
				type="text"
				name="name"
				bind:value={form.name}
				required
				disabled={isSystem}
				class="rounded-md border border-zinc-200 px-2 py-1.5 text-sm font-normal text-zinc-900 disabled:bg-zinc-50 disabled:text-zinc-400"
			/>
		</label>

		<div class="flex gap-2">
			<button
				type="button"
				disabled={isSystem}
				class="flex-1 rounded-md border px-2 py-1.5 text-sm font-medium disabled:opacity-50 {form.kind ===
				'expense'
					? 'border-zinc-900 bg-zinc-900 text-white'
					: 'border-zinc-200 text-zinc-600'}"
				onclick={() => (form.kind = 'expense')}
			>
				Expense
			</button>
			<button
				type="button"
				disabled={isSystem}
				class="flex-1 rounded-md border px-2 py-1.5 text-sm font-medium disabled:opacity-50 {form.kind ===
				'income'
					? 'border-zinc-900 bg-zinc-900 text-white'
					: 'border-zinc-200 text-zinc-600'}"
				onclick={() => (form.kind = 'income')}
			>
				Income
			</button>
		</div>
		<input type="hidden" name="kind" value={form.kind} />

		<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
			Group
			<CustomSelect
				name="groupId"
				bind:value={form.groupId}
				label="Category group"
				options={[
					{ value: '', label: 'Ungrouped' },
					...groups.map((group) => ({ value: String(group.id), label: group.name }))
				]}
			/>
		</label>

		<div class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
			Icon
			<IconPicker bind:value={form.icon} />
		</div>
		<input type="hidden" name="icon" value={form.icon} />

		<div class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
			Color
			<ColorSwatchPicker bind:value={form.color} />
		</div>
		<input type="hidden" name="color" value={form.color} />

		<div class="mt-1 flex items-center justify-between">
			<div>
				{#if mode === 'edit' && !isSystem}
					<button
						type="submit"
						formaction="?/deleteCategory"
						class="text-xs font-medium text-red-600 hover:underline"
						onclick={async (e) => {
							const btn = e.currentTarget;
							e.preventDefault();
							const ok = await confirmAction({
								title: 'Delete category?',
								message: `Transactions using "${form.name}" will become Uncategorized.`,
								confirmLabel: 'Delete',
								danger: true
							});
							if (ok) btn.form?.requestSubmit(btn);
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
					onclick={close}
				>
					Cancel
				</button>
				<button
					type="submit"
					disabled={submitting}
					class="rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
				>
					Save
				</button>
			</div>
		</div>
	</form>
</dialog>
