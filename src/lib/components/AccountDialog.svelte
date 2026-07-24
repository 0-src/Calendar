<script lang="ts">
	import { enhance } from '$app/forms';
	import { confirmAction } from '$lib/shared/confirm.svelte';
	import ColorSwatchPicker from '$lib/components/ColorSwatchPicker.svelte';
	import CustomSelect from '$lib/components/CustomSelect.svelte';
	import { DEFAULT_CATEGORY_COLOR } from '$lib/shared/palette';
	import type { AccountOption } from '$lib/server/repo/accounts';

	let dialogEl: HTMLDialogElement;
	let mode = $state<'create' | 'edit'>('create');
	let submitting = $state(false);
	let errorMessage = $state<string | null>(null);

	let form = $state({
		id: null as number | null,
		name: '',
		type: 'checking' as 'checking' | 'savings' | 'credit' | 'cash' | 'other',
		institution: '',
		color: DEFAULT_CATEGORY_COLOR
	});

	const accountTypes: { value: typeof form.type; label: string }[] = [
		{ value: 'checking', label: 'Checking' },
		{ value: 'savings', label: 'Savings' },
		{ value: 'credit', label: 'Credit Card' },
		{ value: 'cash', label: 'Cash' },
		{ value: 'other', label: 'Other' }
	];

	export function openCreate() {
		mode = 'create';
		errorMessage = null;
		form = {
			id: null,
			name: '',
			type: 'checking',
			institution: '',
			color: DEFAULT_CATEGORY_COLOR
		};
		dialogEl.showModal();
	}

	export function openEdit(a: AccountOption) {
		mode = 'edit';
		errorMessage = null;
		form = {
			id: a.id,
			name: a.name,
			type: a.type,
			institution: a.institution ?? '',
			color: a.color ?? DEFAULT_CATEGORY_COLOR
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
		action={mode === 'create' ? '?/createAccount' : '?/updateAccount'}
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
			{mode === 'create' ? 'New account' : 'Edit account'}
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
				class="rounded-md border border-zinc-200 px-2 py-1.5 text-sm font-normal text-zinc-900"
			/>
		</label>

		<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
			Type
			<CustomSelect
				name="type"
				bind:value={form.type}
				label="Account type"
				options={accountTypes}
			/>
		</label>

		<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
			Institution
			<input
				type="text"
				name="institution"
				bind:value={form.institution}
				class="rounded-md border border-zinc-200 px-2 py-1.5 text-sm font-normal text-zinc-900"
			/>
		</label>

		<div class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
			Color
			<ColorSwatchPicker bind:value={form.color} />
		</div>
		<input type="hidden" name="color" value={form.color} />

		<div class="mt-1 flex items-center justify-between">
			<div>
				{#if mode === 'edit'}
					<button
						type="submit"
						formaction="?/deleteAccount"
						class="text-xs font-medium text-red-600 hover:underline"
						onclick={async (e) => {
							const btn = e.currentTarget;
							e.preventDefault();
							const ok = await confirmAction({
								title: 'Delete account?',
								message: `Transactions keep their data but lose the "${form.name}" account link.`,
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
