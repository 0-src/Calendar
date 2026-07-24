<script lang="ts">
	import { enhance } from '$app/forms';
	import { confirmAction } from '$lib/shared/confirm.svelte';
	import type { CategoryOption } from '$lib/server/repo/categories';
	import type { AccountOption } from '$lib/server/repo/accounts';
	import type { RecurringSeriesRow } from '$lib/server/repo/recurringSeries';
	import type { RecurrenceCandidate } from '$lib/shared/recurrenceDetection';
	import IconPicker from '$lib/components/IconPicker.svelte';
	import ColorSwatchPicker from '$lib/components/ColorSwatchPicker.svelte';
	import { DEFAULT_CATEGORY_COLOR } from '$lib/shared/palette';
	import { DEFAULT_CATEGORY_ICON } from '$lib/shared/icons';
	import CustomSelect from '$lib/components/CustomSelect.svelte';
	import CustomSwitch from '$lib/components/CustomSwitch.svelte';

	let { categories, accounts }: { categories: CategoryOption[]; accounts: AccountOption[] } =
		$props();

	let dialogEl: HTMLDialogElement;
	let mode = $state<'create' | 'edit'>('create');
	let submitting = $state(false);
	let errorMessage = $state<string | null>(null);
	let candidateKey = $state('');
	let candidateEvidence = $state<string[]>([]);
	let customAppearance = $state(false);

	let form = $state({
		id: null as number | null,
		name: '',
		kind: 'expense' as 'expense' | 'income',
		amount: '',
		categoryId: '',
		accountId: '',
		cadence: 'monthly' as 'weekly' | 'biweekly' | 'monthly' | 'custom_days',
		intervalDays: '',
		dayOfMonth: '1',
		startDate: new Date().toISOString().slice(0, 10),
		endDate: '',
		isActive: true,
		notes: '',
		displayIcon: DEFAULT_CATEGORY_ICON,
		displayColor: DEFAULT_CATEGORY_COLOR
	});

	export function openCreate() {
		mode = 'create';
		errorMessage = null;
		candidateKey = '';
		candidateEvidence = [];
		form = {
			id: null,
			name: '',
			kind: 'expense',
			amount: '',
			categoryId: '',
			accountId: '',
			cadence: 'monthly',
			intervalDays: '',
			dayOfMonth: '1',
			startDate: new Date().toISOString().slice(0, 10),
			endDate: '',
			isActive: true,
			notes: '',
			displayIcon: DEFAULT_CATEGORY_ICON,
			displayColor: DEFAULT_CATEGORY_COLOR
		};
		customAppearance = false;
		dialogEl.showModal();
	}

	export function openFromCandidate(candidate: RecurrenceCandidate) {
		mode = 'create';
		errorMessage = null;
		candidateKey = candidate.key;
		candidateEvidence = candidate.reasons;
		form = {
			id: null,
			name: candidate.name,
			kind: candidate.expectedAmount >= 0 ? 'income' : 'expense',
			amount: String(Math.abs(candidate.expectedAmount)),
			categoryId: '',
			accountId: candidate.accountId != null ? String(candidate.accountId) : '',
			cadence: candidate.cadence,
			intervalDays: '',
			dayOfMonth: String(candidate.expectedDayOfMonth ?? 1),
			startDate: candidate.startDate,
			endDate: '',
			isActive: true,
			notes: '',
			displayIcon: DEFAULT_CATEGORY_ICON,
			displayColor: DEFAULT_CATEGORY_COLOR
		};
		customAppearance = false;
		dialogEl.showModal();
	}

	export function openEdit(s: RecurringSeriesRow) {
		mode = 'edit';
		errorMessage = null;
		candidateKey = '';
		candidateEvidence = [];
		form = {
			id: s.id,
			name: s.name,
			kind: s.amount >= 0 ? 'income' : 'expense',
			amount: String(Math.abs(s.amount)),
			categoryId: s.categoryId ? String(s.categoryId) : '',
			accountId: s.accountId ? String(s.accountId) : '',
			cadence: s.cadence,
			intervalDays: s.intervalDays ? String(s.intervalDays) : '',
			dayOfMonth: s.dayOfMonth ? String(s.dayOfMonth) : '1',
			startDate: s.startDate,
			endDate: s.endDate ?? '',
			isActive: s.isActive,
			notes: s.notes ?? '',
			displayIcon: s.displayIcon ?? DEFAULT_CATEGORY_ICON,
			displayColor: s.displayColor ?? DEFAULT_CATEGORY_COLOR
		};
		customAppearance = s.displayIcon != null || s.displayColor != null;
		dialogEl.showModal();
	}

	function close() {
		dialogEl.close();
	}
</script>

<dialog
	bind:this={dialogEl}
	class="m-auto w-full max-w-md rounded-lg p-0 backdrop:bg-black/30"
	onclose={() => (errorMessage = null)}
>
	<form
		method="POST"
		action={mode === 'create' ? '?/createRecurring' : '?/updateRecurring'}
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
		{#if candidateKey}
			<input type="hidden" name="candidateKey" value={candidateKey} />
		{/if}
		<h2 class="text-sm font-semibold text-zinc-900">
			{mode === 'create' ? 'New recurring charge' : 'Edit recurring charge'}
		</h2>
		{#if candidateEvidence.length > 0}
			<div class="-mt-1 rounded-md bg-zinc-50 px-3 py-2 text-xs text-zinc-500 dark:bg-zinc-800">
				<p class="font-medium text-zinc-700 dark:text-zinc-300">Why this was suggested</p>
				<ul class="mt-1 list-inside list-disc">
					{#each candidateEvidence as reason (reason)}
						<li>{reason}</li>
					{/each}
				</ul>
			</div>
		{/if}

		{#if errorMessage}
			<p class="rounded bg-red-50 px-2 py-1 text-xs text-red-600">{errorMessage}</p>
		{/if}

		<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
			Display name
			<input
				type="text"
				name="name"
				bind:value={form.name}
				required
				placeholder="Netflix, Rent, Paycheck…"
				class="rounded-md border border-zinc-200 px-2 py-1.5 text-sm font-normal text-zinc-900"
			/>
		</label>

		<div class="flex items-center justify-between gap-3 text-xs font-medium text-zinc-600">
			<span>Use a custom calendar appearance</span>
			<CustomSwitch bind:checked={customAppearance} label="Use a custom calendar appearance" />
		</div>
		{#if customAppearance}
			<div
				class="grid grid-cols-2 gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-700 dark:bg-zinc-950"
			>
				<div class="min-w-0 text-xs font-medium text-zinc-600">
					<span class="mb-1 block">Icon</span>
					<IconPicker bind:value={form.displayIcon} />
					<input type="hidden" name="displayIcon" value={form.displayIcon} />
				</div>
				<div class="min-w-0 text-xs font-medium text-zinc-600">
					<span class="mb-1 block">Color</span>
					<ColorSwatchPicker bind:value={form.displayColor} />
					<input type="hidden" name="displayColor" value={form.displayColor} />
				</div>
			</div>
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
			Category
			<CustomSelect
				name="categoryId"
				bind:value={form.categoryId}
				label="Recurring category"
				options={[
					{ value: '', label: 'Uncategorized' },
					...categories.map((category) => ({
						value: String(category.id),
						label: category.name
					}))
				]}
			/>
		</label>

		{#if accounts.length > 0}
			<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
				Account
				<CustomSelect
					name="accountId"
					bind:value={form.accountId}
					label="Recurring account"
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
			Repeats
			<CustomSelect
				name="cadence"
				bind:value={form.cadence}
				label="Recurring cadence"
				options={[
					{ value: 'weekly', label: 'Weekly' },
					{ value: 'biweekly', label: 'Every 2 weeks' },
					{ value: 'monthly', label: 'Monthly' },
					{ value: 'custom_days', label: 'Every N days' }
				]}
			/>
		</label>

		{#if form.cadence === 'custom_days'}
			<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
				Every how many days?
				<input
					type="number"
					name="intervalDays"
					min="1"
					step="1"
					bind:value={form.intervalDays}
					required
					class="rounded-md border border-zinc-200 px-2 py-1.5 text-sm font-normal text-zinc-900"
				/>
			</label>
		{/if}

		{#if form.cadence === 'monthly'}
			<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
				Day of month
				<input
					type="number"
					name="dayOfMonth"
					min="1"
					max="31"
					step="1"
					bind:value={form.dayOfMonth}
					required
					class="rounded-md border border-zinc-200 px-2 py-1.5 text-sm font-normal text-zinc-900"
				/>
				<span class="text-[11px] font-normal text-zinc-400">
					Use 31 for "last day of the month" — shorter months automatically use their actual last
					day.
				</span>
			</label>
		{/if}

		<div class="flex gap-2">
			<label class="flex flex-1 flex-col gap-1 text-xs font-medium text-zinc-600">
				Start date
				<input
					type="date"
					name="startDate"
					bind:value={form.startDate}
					required
					class="rounded-md border border-zinc-200 px-2 py-1.5 text-sm font-normal text-zinc-900"
				/>
			</label>
			<label class="flex flex-1 flex-col gap-1 text-xs font-medium text-zinc-600">
				End date (optional)
				<input
					type="date"
					name="endDate"
					bind:value={form.endDate}
					class="rounded-md border border-zinc-200 px-2 py-1.5 text-sm font-normal text-zinc-900"
				/>
			</label>
		</div>

		<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
			Notes
			<textarea
				name="notes"
				bind:value={form.notes}
				rows="2"
				class="rounded-md border border-zinc-200 px-2 py-1.5 text-sm font-normal text-zinc-900"
			></textarea>
		</label>

		<div class="flex items-center justify-between gap-3 text-xs font-medium text-zinc-600">
			<span>Active (project onto the calendar)</span>
			<CustomSwitch bind:checked={form.isActive} label="Project recurring charge on calendar" />
			{#if form.isActive}<input type="hidden" name="isActive" value="on" />{/if}
		</div>

		<div class="mt-1 flex items-center justify-between">
			<div>
				{#if mode === 'edit'}
					<button
						type="submit"
						formaction="?/deleteRecurring"
						class="text-xs font-medium text-red-600 hover:underline"
						onclick={async (e) => {
							const btn = e.currentTarget;
							e.preventDefault();
							const ok = await confirmAction({
								title: 'Delete recurring charge?',
								message: `Past confirmed transactions stay, but "${form.name}" stops projecting onto the calendar.`,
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
