<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { confirmAction } from '$lib/shared/confirm.svelte';
	import { showToast } from '$lib/shared/toast.svelte';
	import { postAction } from '$lib/shared/actions';
	import type { CategoryOption } from '$lib/server/repo/categories';
	import type { CategoryGroupRow } from '$lib/server/repo/categoryGroups';
	import type { AccountOption } from '$lib/server/repo/accounts';
	import type { TransactionWithCategory } from '$lib/server/repo/transactions';
	import type { ProjectedOccurrence } from '$lib/shared/recurrence';
	import IconPicker from '$lib/components/IconPicker.svelte';
	import ColorSwatchPicker from '$lib/components/ColorSwatchPicker.svelte';
	import CustomSelect from '$lib/components/CustomSelect.svelte';
	import CustomSwitch from '$lib/components/CustomSwitch.svelte';
	import { DEFAULT_CATEGORY_COLOR } from '$lib/shared/palette';
	import { DEFAULT_CATEGORY_ICON } from '$lib/shared/icons';
	import Plus from '@lucide/svelte/icons/plus';
	import X from '@lucide/svelte/icons/x';

	let {
		categories,
		accounts,
		groups = [],
		onApplySimilarCategory,
		onCreateCategory,
		onCreateGroup,
		onSkip
	}: {
		categories: CategoryOption[];
		accounts: AccountOption[];
		groups?: CategoryGroupRow[];
		onApplySimilarCategory?: (
			ids: number[],
			categoryId: number,
			categoryName: string
		) => Promise<boolean>;
		onCreateCategory?: (input: {
			name: string;
			icon: string;
			color: string;
			kind: 'income' | 'expense';
			groupId: number | null;
		}) => Promise<CategoryOption | null>;
		onCreateGroup?: (input: {
			name: string;
			icon: string;
			color: string;
		}) => Promise<CategoryGroupRow | null>;
		onSkip?: (seriesId: number, date: string) => void;
	} = $props();

	let dialogEl: HTMLDialogElement;
	let mode = $state<'create' | 'edit'>('create');
	let submitting = $state(false);
	let errorMessage = $state<string | null>(null);
	let confirmingOccurrence = $state(false);
	let originalProjectedDate = $state<string | null>(null);
	let originalDescription = $state<string | null>(null);
	let keepRecurring = $state(true);
	let availableCategories = $state<CategoryOption[]>([]);
	let availableGroups = $state<CategoryGroupRow[]>([]);
	let creatingCategory = $state(false);
	let creatingGroup = $state(false);
	let quickSubmitting = $state(false);
	let newCategory = $state({
		name: '',
		icon: DEFAULT_CATEGORY_ICON,
		color: DEFAULT_CATEGORY_COLOR,
		groupId: ''
	});
	let newGroup = $state({ name: '', icon: 'Layers3', color: DEFAULT_CATEGORY_COLOR });

	$effect(() => {
		for (const category of categories) {
			if (!availableCategories.some((item) => item.id === category.id)) {
				availableCategories.push(category);
			}
		}
		for (const group of groups) {
			if (!availableGroups.some((item) => item.id === group.id)) availableGroups.push(group);
		}
	});

	let form = $state({
		id: null as number | null,
		date: '',
		kind: 'expense' as 'expense' | 'income',
		amount: '',
		description: '',
		categoryId: '',
		accountId: '',
		notes: '',
		recurringSeriesId: null as number | null
	});

	export function openCreate(date: string) {
		resetQuickCreate();
		mode = 'create';
		errorMessage = null;
		confirmingOccurrence = false;
		originalProjectedDate = null;
		originalDescription = null;
		keepRecurring = true;
		form = {
			id: null,
			date,
			kind: 'expense',
			amount: '',
			description: '',
			categoryId: '',
			accountId: '',
			notes: '',
			recurringSeriesId: null
		};
		dialogEl.showModal();
	}

	export function openEdit(t: TransactionWithCategory) {
		resetQuickCreate();
		mode = 'edit';
		errorMessage = null;
		confirmingOccurrence = false;
		originalProjectedDate = null;
		originalDescription = t.originalDescription;
		keepRecurring = t.recurringSeriesId != null;
		form = {
			id: t.id,
			date: t.date,
			kind: t.amount >= 0 ? 'income' : 'expense',
			amount: String(Math.abs(t.amount)),
			description: t.description,
			categoryId: t.category ? String(t.category.id) : '',
			accountId: t.accountId ? String(t.accountId) : '',
			notes: t.notes ?? '',
			recurringSeriesId: t.recurringSeriesId
		};
		dialogEl.showModal();
	}

	export function openConfirm(occurrence: ProjectedOccurrence) {
		resetQuickCreate();
		mode = 'create';
		errorMessage = null;
		confirmingOccurrence = true;
		originalProjectedDate = occurrence.date;
		originalDescription = null;
		keepRecurring = true;
		form = {
			id: null,
			date: occurrence.date,
			kind: occurrence.amount >= 0 ? 'income' : 'expense',
			amount: String(Math.abs(occurrence.amount)),
			description: occurrence.name,
			categoryId: occurrence.category ? String(occurrence.category.id) : '',
			accountId: occurrence.accountId ? String(occurrence.accountId) : '',
			notes: '',
			recurringSeriesId: occurrence.seriesId
		};
		dialogEl.showModal();
	}

	function close() {
		dialogEl.close();
	}

	function resetQuickCreate() {
		creatingCategory = false;
		creatingGroup = false;
		newCategory = {
			name: '',
			icon: DEFAULT_CATEGORY_ICON,
			color: DEFAULT_CATEGORY_COLOR,
			groupId: ''
		};
		newGroup = { name: '', icon: 'Layers3', color: DEFAULT_CATEGORY_COLOR };
	}

	async function createGroupInline() {
		if (!onCreateGroup || !newGroup.name.trim()) return;
		quickSubmitting = true;
		const created = await onCreateGroup({ ...newGroup, name: newGroup.name.trim() });
		quickSubmitting = false;
		if (!created) return;
		availableGroups.push(created);
		newCategory.groupId = String(created.id);
		creatingGroup = false;
		newGroup = { name: '', icon: 'Layers3', color: DEFAULT_CATEGORY_COLOR };
	}

	async function createCategoryInline() {
		if (!onCreateCategory || !newCategory.name.trim()) return;
		quickSubmitting = true;
		const created = await onCreateCategory({
			...newCategory,
			name: newCategory.name.trim(),
			kind: form.kind,
			groupId: newCategory.groupId ? Number(newCategory.groupId) : null
		});
		quickSubmitting = false;
		if (!created) return;
		availableCategories.push(created);
		form.categoryId = String(created.id);
		resetQuickCreate();
	}
</script>

<dialog
	bind:this={dialogEl}
	class="m-auto w-full max-w-md rounded-lg p-0 backdrop:bg-black/30"
	onclose={() => (errorMessage = null)}
>
	<form
		method="POST"
		action={mode === 'create' ? '?/create' : '?/update'}
		use:enhance={({ action }) => {
			submitting = true;
			const isDelete = action.search.includes('/delete');
			const deletedSnapshot = isDelete ? { ...form } : null;
			return async ({ result, update }) => {
				submitting = false;
				if (result.type === 'failure') {
					errorMessage = (result.data?.error as string) ?? 'Something went wrong';
					return;
				}
				close();
				await update();
				if (result.type !== 'success') return;

				if (deletedSnapshot) {
					showToast('Transaction deleted', {
						actionLabel: 'Undo',
						onAction: async () => {
							const restore = new FormData();
							restore.set('date', deletedSnapshot.date);
							restore.set('kind', deletedSnapshot.kind);
							restore.set('amount', deletedSnapshot.amount);
							restore.set('description', deletedSnapshot.description);
							restore.set('categoryId', deletedSnapshot.categoryId);
							restore.set('accountId', deletedSnapshot.accountId);
							restore.set('notes', deletedSnapshot.notes);
							if (deletedSnapshot.recurringSeriesId != null) {
								restore.set('recurringSeriesId', String(deletedSnapshot.recurringSeriesId));
							}
							if (!(await postAction('?/create', restore, 'Could not restore the transaction'))) {
								return;
							}
							await invalidateAll();
						}
					});
					return;
				}

				showToast(mode === 'create' ? 'Transaction added' : 'Transaction saved');

				const suggestion = result.data?.suggestion as
					| {
							categoryId: number;
							categoryName: string;
							ids: number[];
							examples: string[];
							confidence: 'high' | 'medium';
							reason: string;
					  }
					| null
					| undefined;
				if (suggestion && suggestion.ids.length > 0) {
					const count = suggestion.ids.length;
					const apply = await confirmAction({
						title: `Group ${count} similar transaction${count === 1 ? '' : 's'}?`,
						message: `These look like the ${suggestion.reason}: ${suggestion.examples.join(', ')}. Add ${count === 1 ? 'it' : 'them'} to "${suggestion.categoryName}" too?`,
						confirmLabel: `Add ${count === 1 ? 'it' : `all ${count}`}`
					});
					if (apply) {
						const applied = await onApplySimilarCategory?.(
							suggestion.ids,
							suggestion.categoryId,
							suggestion.categoryName
						);
						if (applied) {
							showToast(`Category applied to ${count} transaction${count === 1 ? '' : 's'}`);
						}
					}
				}
			};
		}}
		class="flex flex-col gap-3 p-5"
	>
		{#if form.id}
			<input type="hidden" name="id" value={form.id} />
		{/if}
		{#if form.recurringSeriesId}
			<input type="hidden" name="recurringSeriesId" value={form.recurringSeriesId} />
		{/if}
		{#if !keepRecurring}<input type="hidden" name="detachRecurring" value="1" />{/if}
		{#if originalProjectedDate}
			<input type="hidden" name="originalProjectedDate" value={originalProjectedDate} />
		{/if}
		<h2 class="text-sm font-semibold text-zinc-900">
			{confirmingOccurrence
				? 'Confirm recurring charge'
				: mode === 'create'
					? 'Add transaction'
					: 'Edit transaction'}
		</h2>

		{#if errorMessage}
			<p class="rounded bg-red-50 px-2 py-1 text-xs text-red-600">{errorMessage}</p>
		{/if}

		<div class="flex gap-2">
			<button
				type="button"
				class="flex-1 rounded-md border px-2 py-1.5 text-sm font-medium {form.kind === 'expense'
					? 'border-zinc-900 bg-zinc-900 text-white'
					: 'border-zinc-200 text-zinc-600'}"
				onclick={() => (form.kind = 'expense')}
			>
				Expense
			</button>
			<button
				type="button"
				class="flex-1 rounded-md border px-2 py-1.5 text-sm font-medium {form.kind === 'income'
					? 'border-zinc-900 bg-zinc-900 text-white'
					: 'border-zinc-200 text-zinc-600'}"
				onclick={() => (form.kind = 'income')}
			>
				Income
			</button>
		</div>
		<input type="hidden" name="kind" value={form.kind} />

		<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
			Date
			<input
				type="date"
				name="date"
				bind:value={form.date}
				required
				class="rounded-md border border-zinc-200 px-2 py-1.5 text-sm font-normal text-zinc-900"
			/>
		</label>

		<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
			Amount
			<input
				type="number"
				name="amount"
				step="0.01"
				min="0.01"
				bind:value={form.amount}
				required
				class="rounded-md border border-zinc-200 px-2 py-1.5 text-sm font-normal text-zinc-900"
			/>
		</label>

		<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
			Description
			<input
				type="text"
				name="description"
				bind:value={form.description}
				required
				class="rounded-md border border-zinc-200 px-2 py-1.5 text-sm font-normal text-zinc-900"
			/>
		</label>
		{#if mode === 'edit' && originalDescription && originalDescription !== form.description}
			<div
				class="-mt-1 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-800"
			>
				<p class="text-[10px] font-semibold tracking-wide text-zinc-400 uppercase">
					Original transaction detail
				</p>
				<p class="mt-0.5 text-xs text-zinc-600 dark:text-zinc-300">{originalDescription}</p>
			</div>
		{/if}
		{#if mode === 'edit' && form.recurringSeriesId != null}
			<div
				class="flex items-center justify-between gap-3 rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 dark:border-violet-800 dark:bg-violet-950/40"
			>
				<div>
					<p class="text-xs font-semibold text-violet-900 dark:text-violet-100">Recurring series</p>
					<p class="text-[11px] text-violet-700 dark:text-violet-300">
						Turn this off to make only this transaction independent.
					</p>
				</div>
				<CustomSwitch bind:checked={keepRecurring} label="Keep transaction in recurring series" />
			</div>
		{/if}

		<div class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
			<div class="flex items-center justify-between">
				<span>Category</span>
				{#if onCreateCategory && !creatingCategory}
					<button
						type="button"
						class="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
						onclick={() => (creatingCategory = true)}
					>
						<Plus size={11} /> Create here
					</button>
				{/if}
			</div>
			<CustomSelect
				name="categoryId"
				bind:value={form.categoryId}
				label="Transaction category"
				options={[
					{ value: '', label: 'Uncategorized' },
					...availableCategories.map((category) => ({
						value: String(category.id),
						label: `${category.groupName ? `${category.groupName} / ` : ''}${category.name}`
					}))
				]}
			/>

			{#if creatingCategory}
				<div
					class="mt-1 flex flex-col gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-700 dark:bg-zinc-950"
				>
					<div class="flex items-center justify-between">
						<span class="text-xs font-semibold text-zinc-900">New category</span>
						<button
							type="button"
							class="rounded p-1 text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-800"
							aria-label="Cancel category creation"
							onclick={resetQuickCreate}
						>
							<X size={13} />
						</button>
					</div>
					<input
						type="text"
						bind:value={newCategory.name}
						placeholder={form.description ? `Category for ${form.description}` : 'Category name'}
						class="rounded-md border border-zinc-200 px-2 py-1.5 text-sm font-normal"
					/>
					<div class="flex items-end gap-2">
						<label class="min-w-0 flex-1">
							<span class="mb-1 block">Group</span>
							<CustomSelect
								name="newCategoryGroup"
								bind:value={newCategory.groupId}
								label="New category group"
								options={[
									{ value: '', label: 'No group' },
									...availableGroups.map((group) => ({
										value: String(group.id),
										label: group.name
									}))
								]}
							/>
						</label>
						{#if onCreateGroup}
							<button
								type="button"
								class="rounded-md border border-zinc-200 px-2 py-1.5 text-xs text-zinc-600 hover:bg-white dark:hover:bg-zinc-800"
								onclick={() => (creatingGroup = !creatingGroup)}
							>
								<Plus size={12} class="inline" /> Group
							</button>
						{/if}
					</div>

					{#if creatingGroup}
						<div class="flex flex-col gap-2 rounded-lg border border-dashed border-zinc-300 p-2">
							<input
								type="text"
								bind:value={newGroup.name}
								placeholder="Group name"
								class="rounded-md border border-zinc-200 px-2 py-1.5 text-sm font-normal"
							/>
							<div class="grid grid-cols-2 gap-2">
								<IconPicker bind:value={newGroup.icon} />
								<ColorSwatchPicker bind:value={newGroup.color} />
							</div>
							<button
								type="button"
								disabled={quickSubmitting || !newGroup.name.trim()}
								class="rounded-md bg-zinc-800 px-2 py-1.5 text-xs font-medium text-white disabled:opacity-50"
								onclick={createGroupInline}
							>
								Create group
							</button>
						</div>
					{/if}

					<div class="grid grid-cols-2 gap-2">
						<div>
							<span class="mb-1 block">Icon</span><IconPicker bind:value={newCategory.icon} />
						</div>
						<div>
							<span class="mb-1 block">Color</span><ColorSwatchPicker
								bind:value={newCategory.color}
							/>
						</div>
					</div>
					<button
						type="button"
						disabled={quickSubmitting || !newCategory.name.trim()}
						class="rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
						onclick={createCategoryInline}
					>
						{quickSubmitting ? 'Creating…' : 'Create and select'}
					</button>
				</div>
			{/if}
		</div>

		{#if accounts.length > 0}
			<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
				Account
				<CustomSelect
					name="accountId"
					bind:value={form.accountId}
					label="Transaction account"
					options={[
						{ value: '', label: 'No account' },
						...accounts.map((account) => ({
							value: String(account.id),
							label: account.name
						}))
					]}
				/>
			</label>
		{/if}

		<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
			Notes
			<textarea
				name="notes"
				bind:value={form.notes}
				rows="2"
				class="rounded-md border border-zinc-200 px-2 py-1.5 text-sm font-normal text-zinc-900"
			></textarea>
		</label>

		<div class="mt-1 flex items-center justify-between">
			<div>
				{#if mode === 'edit'}
					<button
						type="submit"
						formaction="?/delete"
						class="text-xs font-medium text-red-600 hover:underline"
						onclick={async (e) => {
							const btn = e.currentTarget;
							e.preventDefault();
							const ok = await confirmAction({
								title: 'Delete transaction?',
								message: `"${form.description}" on ${form.date} will be removed.`,
								confirmLabel: 'Delete',
								danger: true
							});
							if (ok) btn.form?.requestSubmit(btn);
						}}
					>
						Delete
					</button>
				{:else if confirmingOccurrence && form.recurringSeriesId && originalProjectedDate}
					<button
						type="button"
						class="text-xs font-medium text-red-600 hover:underline"
						onclick={async () => {
							const ok = await confirmAction({
								title: 'Skip this occurrence?',
								message:
									"It won't show as pending on the calendar again. You can restore it from Manage → Recurring.",
								confirmLabel: 'Skip it'
							});
							if (ok) {
								onSkip?.(form.recurringSeriesId!, originalProjectedDate!);
								close();
								showToast('Occurrence skipped');
							}
						}}
					>
						This didn't happen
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
