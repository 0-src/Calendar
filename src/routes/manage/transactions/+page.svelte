<script lang="ts">
	import { SvelteSet, SvelteURLSearchParams } from 'svelte/reactivity';
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { confirmAction } from '$lib/shared/confirm.svelte';
	import { showToast } from '$lib/shared/toast.svelte';
	import Plus from '@lucide/svelte/icons/plus';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import X from '@lucide/svelte/icons/x';
	import CategoryIcon from '$lib/components/CategoryIcon.svelte';
	import TransactionDialog from '$lib/components/TransactionDialog.svelte';
	import CustomSelect from '$lib/components/CustomSelect.svelte';
	import SelectionControl from '$lib/components/SelectionControl.svelte';
	import { formatCurrency } from '$lib/shared/format';
	import { DEFAULT_CATEGORY_COLOR } from '$lib/shared/palette';
	import { postAction, postActionData } from '$lib/shared/actions';
	import type { TransactionWithCategory } from '$lib/server/repo/transactions';
	import type { CategoryOption } from '$lib/server/repo/categories';
	import type { CategoryGroupRow } from '$lib/server/repo/categoryGroups';

	let { data }: { data: import('./$types').PageData } = $props();

	let dialog: ReturnType<typeof TransactionDialog>;
	let filterForm: HTMLFormElement;
	const selectedIds = new SvelteSet<number>();
	const dismissedRecommendationKeys = new SvelteSet<string>();
	let bulkCategoryId = $state('');
	let bulkAccountId = $state('__choose__');
	type CategorySuggestion = {
		categoryId: number;
		categoryName: string;
		ids: number[];
		examples: string[];
		reason: string;
	};

	const allSelected = $derived(
		data.transactions.length > 0 && data.transactions.every((t) => selectedIds.has(t.id))
	);
	const totalPages = $derived(Math.max(1, Math.ceil(data.total / data.pageSize)));

	function toggleAll() {
		if (allSelected) {
			selectedIds.clear();
		} else {
			for (const t of data.transactions) selectedIds.add(t.id);
		}
	}

	function toggleOne(id: number) {
		if (selectedIds.has(id)) selectedIds.delete(id);
		else selectedIds.add(id);
	}

	function pageHref(page: number) {
		const params = new SvelteURLSearchParams();
		if (data.filters.search) params.set('search', data.filters.search);
		if (data.filters.category) params.set('category', data.filters.category);
		if (data.filters.account) params.set('account', data.filters.account);
		if (data.filters.startDate) params.set('from', data.filters.startDate);
		if (data.filters.endDate) params.set('to', data.filters.endDate);
		if (page > 1) params.set('page', String(page));
		const qs = params.toString();
		return `${resolve('/manage/transactions')}${qs ? `?${qs}` : ''}`;
	}

	function formatDateHeading(date: string) {
		return new Date(`${date}T00:00:00`).toLocaleDateString('en-US', {
			month: 'long',
			day: 'numeric',
			year: 'numeric'
		});
	}

	async function applySimilarCategory(ids: number[], categoryId: number) {
		const form = new FormData();
		form.set('ids', ids.join(','));
		form.set('categoryId', String(categoryId));
		if (
			!(await postAction('?/applySimilarCategory', form, 'Could not update similar transactions'))
		) {
			return false;
		}
		await invalidateAll();
		return true;
	}

	async function offerCategorySuggestion(suggestion: CategorySuggestion | null | undefined) {
		if (!suggestion?.ids.length) return;
		const count = suggestion.ids.length;
		const apply = await confirmAction({
			title: `Group ${count} similar transaction${count === 1 ? '' : 's'}?`,
			message: `These look like the ${suggestion.reason}: ${suggestion.examples.join(', ')}. Add ${count === 1 ? 'it' : 'them'} to "${suggestion.categoryName}" too?`,
			confirmLabel: `Add ${count === 1 ? 'it' : `all ${count}`}`
		});
		if (!apply) return;
		if (await applySimilarCategory(suggestion.ids, suggestion.categoryId)) {
			showToast(`Added ${count} transaction${count === 1 ? '' : 's'} to the category`);
		}
	}

	async function createCategoryInline(input: {
		name: string;
		icon: string;
		color: string;
		kind: 'income' | 'expense';
		groupId: number | null;
	}) {
		const form = new FormData();
		for (const [key, value] of Object.entries(input)) {
			if (value != null) form.set(key, String(value));
		}
		return postActionData<CategoryOption>(
			'?/createCategory',
			form,
			'Could not create the category'
		);
	}

	async function createGroupInline(input: { name: string; icon: string; color: string }) {
		const form = new FormData();
		for (const [key, value] of Object.entries(input)) form.set(key, value);
		return postActionData<CategoryGroupRow>(
			'?/createCategoryGroup',
			form,
			'Could not create the group'
		);
	}

	async function applyRecommendation(key: string, transactionIds: number[], categoryId: number) {
		if (!(await applySimilarCategory(transactionIds, categoryId))) return;
		dismissedRecommendationKeys.add(key);
		showToast(
			`Category applied to ${transactionIds.length} transaction${transactionIds.length === 1 ? '' : 's'}`
		);
	}

	async function recategorizeOne(
		transaction: (typeof data.transactions)[number],
		categoryId: string
	) {
		const form = new FormData();
		form.set('ids', String(transaction.id));
		form.set('categoryId', categoryId);
		form.set('description', transaction.description);
		form.set('amount', String(transaction.amount));
		const result = await postActionData<{ suggestion?: CategorySuggestion | null }>(
			'?/bulkRecategorize',
			form,
			'Could not update the category'
		);
		if (!result) return;
		await invalidateAll();
		await offerCategorySuggestion(result.suggestion);
	}

	async function bulkDelete() {
		if (selectedIds.size === 0) return;
		const count = selectedIds.size;
		const ok = await confirmAction({
			title: `Delete ${count} transaction${count === 1 ? '' : 's'}?`,
			message: 'You can undo this right after, from the notification.',
			confirmLabel: 'Delete',
			danger: true
		});
		if (!ok) return;

		// Snapshot the rows before deleting so Undo can faithfully re-insert them.
		const deletedRows = data.transactions
			.filter((t) => selectedIds.has(t.id))
			.map((t) => ({
				date: t.date,
				amount: t.amount,
				description: t.description,
				originalDescription: t.originalDescription,
				merchant: t.merchant,
				notes: t.notes,
				source: t.source,
				accountId: t.accountId,
				categoryId: t.category?.id ?? null,
				recurringSeriesId: t.recurringSeriesId,
				importBatchId: t.importBatchId,
				dedupeFingerprint: t.dedupeFingerprint
			}));

		const form = new FormData();
		form.set('ids', [...selectedIds].join(','));
		if (!(await postAction('?/bulkDelete', form, 'Could not delete the selected transactions'))) {
			return;
		}
		selectedIds.clear();
		await invalidateAll();

		showToast(`Deleted ${count} transaction${count === 1 ? '' : 's'}`, {
			actionLabel: 'Undo',
			onAction: async () => {
				const restore = new FormData();
				restore.set('rowsJson', JSON.stringify(deletedRows));
				if (!(await postAction('?/bulkRestore', restore, 'Could not restore the transactions'))) {
					return;
				}
				await invalidateAll();
				showToast('Transactions restored');
			}
		});
	}

	async function bulkRecategorize() {
		if (selectedIds.size === 0) return;
		const count = selectedIds.size;

		// Snapshot prior categories per id so Undo can put each one back.
		const priorPairs = data.transactions
			.filter((t) => selectedIds.has(t.id))
			.map((t) => ({ id: t.id, categoryId: t.category?.id ?? null }));

		const form = new FormData();
		form.set('ids', [...selectedIds].join(','));
		form.set('categoryId', bulkCategoryId);
		if (
			!(await postAction('?/bulkRecategorize', form, 'Could not update the selected transactions'))
		) {
			return;
		}
		selectedIds.clear();
		bulkCategoryId = '';
		await invalidateAll();

		showToast(`Recategorized ${count} transaction${count === 1 ? '' : 's'}`, {
			actionLabel: 'Undo',
			onAction: async () => {
				const restore = new FormData();
				restore.set('pairsJson', JSON.stringify(priorPairs));
				if (
					!(await postAction('?/restoreCategories', restore, 'Could not restore the categories'))
				) {
					return;
				}
				await invalidateAll();
				showToast('Categories restored');
			}
		});
	}

	async function bulkReassignAccount() {
		if (selectedIds.size === 0 || bulkAccountId === '__choose__') return;
		const count = selectedIds.size;
		const targetAccountName = bulkAccountId
			? (data.accounts.find((account) => String(account.id) === bulkAccountId)?.name ??
				'the account')
			: 'No account';
		const priorPairs = data.transactions
			.filter((transaction) => selectedIds.has(transaction.id))
			.map((transaction) => ({ id: transaction.id, accountId: transaction.accountId }));

		const form = new FormData();
		form.set('ids', [...selectedIds].join(','));
		form.set('accountId', bulkAccountId);
		if (
			!(await postAction('?/bulkReassignAccount', form, 'Could not move the selected transactions'))
		) {
			return;
		}
		selectedIds.clear();
		bulkAccountId = '__choose__';
		await invalidateAll();

		showToast(`Moved ${count} transaction${count === 1 ? '' : 's'} to ${targetAccountName}`, {
			actionLabel: 'Undo',
			onAction: async () => {
				const restore = new FormData();
				restore.set('pairsJson', JSON.stringify(priorPairs));
				if (!(await postAction('?/restoreAccounts', restore, 'Could not restore the accounts'))) {
					return;
				}
				await invalidateAll();
				showToast('Accounts restored');
			}
		});
	}
</script>

<div class="flex flex-col gap-4">
	<div class="flex items-center justify-between">
		<h1 class="text-lg font-semibold">Transactions</h1>
		<button
			type="button"
			class="flex items-center gap-1 rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white"
			onclick={() => dialog.openCreate(new Date().toISOString().slice(0, 10))}
		>
			<Plus size={14} /> Add transaction
		</button>
	</div>

	{#if data.recommendations.some((item) => !dismissedRecommendationKeys.has(item.key))}
		<section
			class="flex flex-col gap-3 rounded-xl border border-violet-200 bg-violet-50/60 p-4 dark:border-violet-900 dark:bg-violet-950/25"
		>
			<div class="flex items-start gap-3">
				<span
					class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-violet-700 dark:bg-violet-900 dark:text-violet-200"
				>
					<Sparkles size={15} />
				</span>
				<div>
					<h2 class="text-sm font-semibold text-zinc-900">Suggested organization</h2>
					<p class="text-xs text-zinc-500">
						Based on merchants you have already categorized. Nothing changes without approval.
					</p>
				</div>
			</div>
			<div class="grid gap-2 lg:grid-cols-2">
				{#each data.recommendations as recommendation (recommendation.key)}
					{#if !dismissedRecommendationKeys.has(recommendation.key)}
						<article class="flex items-center gap-3 rounded-lg border border-zinc-200 bg-white p-3">
							<span
								class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
								style="background-color: {recommendation.categoryColor}1A; color: {recommendation.categoryColor};"
							>
								<CategoryIcon name={recommendation.categoryIcon} size={15} />
							</span>
							<div class="min-w-0 flex-1">
								<p class="truncate text-sm font-semibold text-zinc-900">
									{recommendation.description}
								</p>
								<p class="truncate text-xs text-zinc-500">
									{recommendation.groupName
										? `${recommendation.groupName} / `
										: ''}{recommendation.categoryName}
									· matches {recommendation.matchedDescription}
									{#if recommendation.transactionIds.length > 1}
										· {recommendation.transactionIds.length} transactions
									{/if}
								</p>
							</div>
							<button
								type="button"
								class="rounded-md bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
								onclick={() =>
									applyRecommendation(
										recommendation.key,
										recommendation.transactionIds,
										recommendation.categoryId
									)}
							>
								Apply
							</button>
							<button
								type="button"
								class="rounded p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
								aria-label="Dismiss recommendation"
								onclick={() => dismissedRecommendationKeys.add(recommendation.key)}
							>
								<X size={13} />
							</button>
						</article>
					{/if}
				{/each}
			</div>
		</section>
	{/if}

	<form
		bind:this={filterForm}
		method="GET"
		class="flex flex-wrap items-end gap-2 rounded-lg border border-zinc-200 bg-white p-3"
	>
		<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
			Search
			<input
				type="text"
				name="search"
				value={data.filters.search}
				placeholder="Description…"
				class="w-48 rounded-md border border-zinc-200 px-2 py-1.5 text-sm font-normal text-zinc-900"
			/>
		</label>
		<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
			Category
			<CustomSelect
				name="category"
				value={data.filters.category}
				label="Category filter"
				options={[
					{ value: '', label: 'All categories' },
					{ value: 'uncategorized', label: 'Uncategorized' },
					...data.categories.map((category) => ({
						value: String(category.id),
						label: category.name
					}))
				]}
				onchange={() => filterForm.requestSubmit()}
			/>
		</label>
		{#if data.accounts.length > 0}
			<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
				Account
				<CustomSelect
					name="account"
					value={data.filters.account}
					label="Account filter"
					options={[
						{ value: '', label: 'All accounts' },
						...data.accounts.map((account) => ({
							value: String(account.id),
							label: account.name
						}))
					]}
					onchange={() => filterForm.requestSubmit()}
				/>
			</label>
		{/if}
		<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
			From
			<input
				type="date"
				name="from"
				value={data.filters.startDate}
				onchange={(e) => e.currentTarget.form?.requestSubmit()}
				class="rounded-md border border-zinc-200 px-2 py-1.5 text-sm font-normal text-zinc-900"
			/>
		</label>
		<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
			To
			<input
				type="date"
				name="to"
				value={data.filters.endDate}
				onchange={(e) => e.currentTarget.form?.requestSubmit()}
				class="rounded-md border border-zinc-200 px-2 py-1.5 text-sm font-normal text-zinc-900"
			/>
		</label>
		<button
			type="submit"
			class="rounded-md border border-zinc-200 px-3 py-1.5 text-sm font-medium text-zinc-600 hover:bg-zinc-50"
		>
			Filter
		</button>
		{#if data.filters.search || data.filters.category || data.filters.account || data.filters.startDate || data.filters.endDate}
			<a
				href={resolve('/manage/transactions')}
				class="rounded-md px-3 py-1.5 text-sm font-medium text-zinc-500 hover:bg-zinc-50"
			>
				Clear
			</a>
		{/if}
	</form>

	<div class="min-h-[3.25rem]">
		{#if selectedIds.size > 0}
			<div
				class="flex flex-wrap items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2"
			>
				<span class="text-xs font-medium text-zinc-600">{selectedIds.size} selected</span>
				<div class="min-w-44">
					<CustomSelect
						name="bulkCategory"
						bind:value={bulkCategoryId}
						label="Bulk category"
						options={[
							{ value: '', label: 'Uncategorized' },
							...data.categories.map((category) => ({
								value: String(category.id),
								label: category.name
							}))
						]}
					/>
				</div>
				<button
					type="button"
					class="rounded-md border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-white"
					onclick={bulkRecategorize}
				>
					Set category
				</button>
				<div class="min-w-44">
					<CustomSelect
						name="bulkAccount"
						bind:value={bulkAccountId}
						label="Bulk account"
						options={[
							{ value: '__choose__', label: 'Choose account…' },
							{ value: '', label: 'No account' },
							...data.accounts.map((account) => ({
								value: String(account.id),
								label: account.name
							}))
						]}
					/>
				</div>
				<button
					type="button"
					disabled={bulkAccountId === '__choose__'}
					class="rounded-md border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-white disabled:opacity-40"
					onclick={bulkReassignAccount}
				>
					Set account
				</button>
				<button
					type="button"
					class="rounded-md px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
					onclick={bulkDelete}
				>
					Delete
				</button>
			</div>
		{/if}
	</div>

	<div class="flex items-center gap-2 px-1">
		<SelectionControl
			checked={allSelected}
			onchange={toggleAll}
			label="Select all transactions on this page"
		/>
		<span class="text-xs text-zinc-500">Select this page</span>
	</div>

	{#if data.transactions.length === 0}
		<p
			class="rounded-xl border border-dashed border-zinc-200 bg-white px-4 py-10 text-center text-sm text-zinc-400"
		>
			No transactions match these filters.
		</p>
	{:else}
		<div class="flex flex-col gap-2">
			{#each data.transactions as t, index (t.id)}
				{@const display = t.category}
				{@const displayName = t.recurringSeriesName ?? t.description}
				{@const color = t.recurringDisplayColor ?? t.category?.color ?? DEFAULT_CATEGORY_COLOR}
				{@const icon = t.recurringDisplayIcon ?? display?.icon}
				{#if index === 0 || data.transactions[index - 1].date !== t.date}
					<div class={index === 0 ? 'pt-1' : 'pt-4'}>
						<div class="flex items-center gap-3">
							<h2 class="shrink-0 text-xs font-semibold text-zinc-500">
								{formatDateHeading(t.date)}
							</h2>
							<span class="h-px flex-1 bg-zinc-200 dark:bg-zinc-800"></span>
						</div>
					</div>
				{/if}
				<article
					class="manage-transaction-card grid grid-cols-[auto_1fr_auto] items-center gap-3 rounded-xl border p-3 transition-shadow hover:shadow-sm sm:grid-cols-[auto_minmax(0,1fr)_minmax(12rem,auto)_auto]"
					style:--category-color={color}
					data-selected={selectedIds.has(t.id)}
				>
					<SelectionControl
						checked={selectedIds.has(t.id)}
						onchange={() => toggleOne(t.id)}
						label="Select {displayName}"
					/>

					<button
						type="button"
						class="min-w-0 text-left"
						onclick={() => dialog.openEdit(t as TransactionWithCategory)}
					>
						<span class="block truncate text-sm font-semibold text-zinc-900">{displayName}</span>
						<span class="mt-0.5 block truncate text-xs text-zinc-500">
							{displayName !== t.description ? `${t.description} · ` : ''}{t.date}{t.accountName
								? ` · ${t.accountName}`
								: ''}
						</span>
					</button>

					<form
						method="POST"
						action="?/bulkRecategorize"
						use:enhance={() => {
							return async ({ result, update }) => {
								await update();
								if (result.type === 'success') {
									await offerCategorySuggestion(
										result.data?.suggestion as CategorySuggestion | null | undefined
									);
								}
							};
						}}
						class="col-span-2 flex min-w-0 items-center gap-2 sm:col-span-1"
					>
						<input type="hidden" name="ids" value={t.id} />
						<input type="hidden" name="description" value={t.description} />
						<input type="hidden" name="amount" value={t.amount} />
						<span
							class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
							style="background-color: {color}1A; color: {color};"
						>
							<CategoryIcon name={icon} size={14} />
						</span>
						<div class="min-w-0 flex-1">
							<CustomSelect
								name="categoryId"
								value={t.category?.id ? String(t.category.id) : ''}
								label="Category for {displayName}"
								options={[
									{ value: '', label: 'Uncategorized' },
									...data.categories.map((category) => ({
										value: String(category.id),
										label: `${category.groupName ? `${category.groupName} / ` : ''}${category.name}`
									}))
								]}
								onchange={(value) => recategorizeOne(t, value)}
							/>
						</div>
					</form>

					<span
						class="row-start-1 text-right text-sm font-semibold tabular-nums sm:row-auto {t.amount >=
						0
							? 'text-emerald-600'
							: 'text-zinc-900'}"
					>
						{formatCurrency(t.amount)}
					</span>
				</article>
			{/each}
		</div>
	{/if}

	{#if totalPages > 1}
		<div class="flex items-center justify-between text-xs text-zinc-500">
			<span>Page {data.page} of {totalPages} &middot; {data.total} total</span>
			<!-- eslint-disable svelte/no-navigation-without-resolve -- pagination of this same filtered page; not user-controlled -->
			<div class="flex gap-1">
				{#if data.page > 1}
					<a
						href={pageHref(data.page - 1)}
						class="rounded-md border border-zinc-200 px-2.5 py-1 font-medium text-zinc-600 hover:bg-zinc-50"
						>Previous</a
					>
				{/if}
				{#if data.page < totalPages}
					<a
						href={pageHref(data.page + 1)}
						class="rounded-md border border-zinc-200 px-2.5 py-1 font-medium text-zinc-600 hover:bg-zinc-50"
						>Next</a
					>
				{/if}
			</div>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		</div>
	{/if}
</div>

<TransactionDialog
	bind:this={dialog}
	categories={data.categories}
	groups={data.groups}
	accounts={data.accounts}
	onApplySimilarCategory={(ids, categoryId) => applySimilarCategory(ids, categoryId)}
	onCreateCategory={createCategoryInline}
	onCreateGroup={createGroupInline}
/>
