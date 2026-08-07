<script lang="ts">
	import { enhance } from '$app/forms';
	import CustomSelect from './CustomSelect.svelte';
	import CustomSwitch from './CustomSwitch.svelte';
	import type { AccountOption } from '$lib/server/repo/accounts';
	import type { CsvImportProfile } from '$lib/server/repo/importBatches';

	let dialogEl: HTMLDialogElement;
	let accountId = $state<number | null>(null);
	let accountName = $state('');
	let headers = $state<string[]>(Array.from({ length: 10 }, (_, index) => `Column ${index + 1}`));
	let dateColumn = $state('0');
	let descriptionColumn = $state('1');
	let dateFormat = $state('yyyy-MM-dd');
	let amountMode = $state<'single' | 'debit_credit'>('single');
	let amountColumn = $state('2');
	let debitColumn = $state('');
	let creditColumn = $state('');
	let flipSign = $state(false);
	let debitSign = $state<'negative' | 'positive'>('negative');
	let creditSign = $state<'negative' | 'positive'>('positive');
	let submitting = $state(false);
	let errorMessage = $state<string | null>(null);

	const columnOptions = $derived(
		headers.map((header, index) => ({ value: String(index), label: header }))
	);

	export function open(account: AccountOption, profile: CsvImportProfile | null) {
		const mapping = profile?.mapping;
		accountId = account.id;
		accountName = account.name;
		headers = profile?.headers.length
			? profile.headers
			: Array.from({ length: 10 }, (_, index) => `Column ${index + 1}`);
		dateColumn = String(mapping?.dateColumn ?? 0);
		descriptionColumn = String(mapping?.descriptionColumn ?? 1);
		dateFormat = mapping?.dateFormat ?? 'yyyy-MM-dd';
		amountMode = mapping?.amountMode ?? 'single';
		amountColumn = String(mapping?.amountColumn ?? 2);
		debitColumn = mapping?.debitColumn != null ? String(mapping.debitColumn) : '';
		creditColumn = mapping?.creditColumn != null ? String(mapping.creditColumn) : '';
		flipSign = mapping?.flipSign ?? false;
		debitSign = mapping?.debitSign ?? 'negative';
		creditSign = mapping?.creditSign ?? 'positive';
		errorMessage = null;
		dialogEl.showModal();
	}

	function close() {
		dialogEl.close();
	}
</script>

<dialog
	bind:this={dialogEl}
	class="m-auto max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl p-0 backdrop:bg-black/30"
	onclose={() => (errorMessage = null)}
>
	<form
		method="POST"
		action="?/saveImportSettings"
		use:enhance={() => {
			submitting = true;
			errorMessage = null;
			return async ({ result, update }) => {
				submitting = false;
				if (result.type === 'failure') {
					errorMessage = (result.data?.error as string) ?? 'Could not save import settings';
				} else {
					close();
					await update();
				}
			};
		}}
		class="flex flex-col gap-4 p-5"
	>
		<input type="hidden" name="accountId" value={accountId ?? ''} />
		<input type="hidden" name="amountMode" value={amountMode} />

		<div>
			<h2 class="text-sm font-semibold text-zinc-900">Import settings — {accountName}</h2>
			<p class="mt-0.5 text-xs text-zinc-500">
				These defaults are applied the next time a CSV is uploaded for this account.
			</p>
		</div>

		{#if errorMessage}
			<p class="rounded-md bg-red-50 px-3 py-2 text-xs text-red-600">{errorMessage}</p>
		{/if}

		<div class="grid gap-3 sm:grid-cols-2">
			<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
				Date column
				<CustomSelect
					name="dateColumn"
					bind:value={dateColumn}
					label="Date column"
					options={columnOptions}
				/>
			</label>
			<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
				Date format
				<CustomSelect
					name="dateFormat"
					bind:value={dateFormat}
					label="Date format"
					options={[
						{ value: 'yyyy-MM-dd', label: 'YYYY-MM-DD' },
						{ value: 'MM/dd/yyyy', label: 'MM/DD/YYYY' },
						{ value: 'M/d/yyyy', label: 'M/D/YYYY' },
						{ value: 'dd/MM/yyyy', label: 'DD/MM/YYYY' }
					]}
				/>
			</label>
			<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600 sm:col-span-2">
				Description column
				<CustomSelect
					name="descriptionColumn"
					bind:value={descriptionColumn}
					label="Description column"
					options={columnOptions}
				/>
			</label>
		</div>

		<div class="grid grid-cols-2 gap-2">
			<button
				type="button"
				class="rounded-md border px-2 py-1.5 text-sm font-medium {amountMode === 'single'
					? 'border-zinc-900 bg-zinc-900 text-white'
					: 'border-zinc-200 text-zinc-600'}"
				onclick={() => (amountMode = 'single')}
			>
				Single amount
			</button>
			<button
				type="button"
				class="rounded-md border px-2 py-1.5 text-sm font-medium {amountMode === 'debit_credit'
					? 'border-zinc-900 bg-zinc-900 text-white'
					: 'border-zinc-200 text-zinc-600'}"
				onclick={() => (amountMode = 'debit_credit')}
			>
				Separate debit/credit
			</button>
		</div>

		{#if amountMode === 'single'}
			<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
				Amount column
				<CustomSelect
					name="amountColumn"
					bind:value={amountColumn}
					label="Amount column"
					options={columnOptions}
				/>
			</label>
			<div class="flex items-center justify-between gap-3 text-xs font-medium text-zinc-600">
				<span>Reverse every amount sign</span>
				<CustomSwitch bind:checked={flipSign} label="Reverse imported amount signs" />
				{#if flipSign}<input type="hidden" name="flipSign" value="on" />{/if}
			</div>
		{:else}
			<div class="grid gap-3 sm:grid-cols-2">
				<div class="flex flex-col gap-2 rounded-lg border border-zinc-100 p-3">
					<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
						Debit column
						<CustomSelect
							name="debitColumn"
							bind:value={debitColumn}
							label="Debit column"
							options={[{ value: '', label: '(none)' }, ...columnOptions]}
						/>
					</label>
					<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
						Import debit values as
						<CustomSelect
							name="debitSign"
							bind:value={debitSign}
							label="Debit sign"
							options={[
								{ value: 'negative', label: 'Negative (expense)' },
								{ value: 'positive', label: 'Positive (income)' }
							]}
						/>
					</label>
				</div>
				<div class="flex flex-col gap-2 rounded-lg border border-zinc-100 p-3">
					<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
						Credit column
						<CustomSelect
							name="creditColumn"
							bind:value={creditColumn}
							label="Credit column"
							options={[{ value: '', label: '(none)' }, ...columnOptions]}
						/>
					</label>
					<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
						Import credit values as
						<CustomSelect
							name="creditSign"
							bind:value={creditSign}
							label="Credit sign"
							options={[
								{ value: 'positive', label: 'Positive (income)' },
								{ value: 'negative', label: 'Negative (expense)' }
							]}
						/>
					</label>
				</div>
			</div>
		{/if}

		<div class="flex justify-end gap-2">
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
				{submitting ? 'Saving…' : 'Save import settings'}
			</button>
		</div>
	</form>
</dialog>
