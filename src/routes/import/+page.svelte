<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import AlertTriangle from '@lucide/svelte/icons/alert-triangle';
	import History from '@lucide/svelte/icons/history';
	import { formatCurrency } from '$lib/shared/format';
	import AccountDialog from '$lib/components/AccountDialog.svelte';
	import ImportSettingsDialog from '$lib/components/ImportSettingsDialog.svelte';
	import CustomSelect from '$lib/components/CustomSelect.svelte';
	import CustomSwitch from '$lib/components/CustomSwitch.svelte';
	import SelectionControl from '$lib/components/SelectionControl.svelte';
	import type { RowPreview } from './+page.server';

	let { data }: { data: import('./$types').PageData } = $props();

	type Step = 'upload' | 'mapping' | 'preview' | 'done';
	let step = $state<Step>('upload');
	let errorMessage = $state<string | null>(null);
	let submitting = $state(false);
	let accountDialog: ReturnType<typeof AccountDialog>;
	let importSettingsDialog: ReturnType<typeof ImportSettingsDialog>;

	let selectedAccountId = $state(
		untrack(() => (data.accounts[0] ? String(data.accounts[0].id) : ''))
	);
	$effect(() => {
		if (
			data.accounts.length > 0 &&
			!data.accounts.some((account) => String(account.id) === selectedAccountId)
		) {
			selectedAccountId = String(data.accounts[0].id);
		}
	});
	const selectedAccount = $derived(
		data.accounts.find((account) => String(account.id) === selectedAccountId) ?? null
	);
	const selectedImportProfile = $derived(
		data.importProfiles.find((item) => String(item.accountId) === selectedAccountId)?.profile ??
			null
	);

	interface SavedMapping {
		dateColumn: number;
		descriptionColumn: number;
		dateFormat: string;
		amountMode: 'single' | 'debit_credit';
		amountColumn?: number;
		flipSign?: boolean;
		debitColumn?: number;
		creditColumn?: number;
		debitSign?: 'negative' | 'positive';
		creditSign?: 'negative' | 'positive';
	}

	interface MappingData {
		sessionId: string;
		filename: string;
		accountId: number;
		headers: string[];
		sampleRows: string[][];
		guessedFormat: string;
		savedMapping: SavedMapping | null;
	}
	let mappingData = $state<MappingData | null>(null);
	let dateColumn = $state('0');
	let descriptionColumn = $state('0');
	let dateFormat = $state('yyyy-MM-dd');
	let amountMode = $state<'single' | 'debit_credit'>('single');
	let amountColumn = $state('0');
	let debitColumn = $state('');
	let creditColumn = $state('');
	let flipSign = $state(false);
	let debitSign = $state<'negative' | 'positive'>('negative');
	let creditSign = $state<'negative' | 'positive'>('positive');

	interface PreviewData {
		sessionId: string;
		filename: string;
		fileType: 'csv' | 'ofx';
		accountId: number;
		rows: RowPreview[];
	}
	let previewData = $state<PreviewData | null>(null);
	let included = $state<boolean[]>([]);
	let importedCount = $state(0);

	function resetToUpload() {
		step = 'upload';
		errorMessage = null;
		mappingData = null;
		previewData = null;
	}

	const includedCount = $derived(included.filter(Boolean).length);
</script>

<div class="flex flex-col gap-4">
	<div class="flex items-center justify-between">
		<h1 class="text-lg font-semibold">Import</h1>
		<a
			href={resolve('/import/history')}
			class="flex items-center gap-1 text-sm font-medium text-zinc-500 hover:text-zinc-700"
		>
			<History size={14} /> Import history
		</a>
	</div>

	{#if errorMessage}
		<p class="flex items-center gap-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
			<AlertTriangle size={14} class="shrink-0" />
			{errorMessage}
		</p>
	{/if}

	{#if data.accounts.length === 0}
		<div
			class="flex flex-col items-center gap-3 rounded-xl border border-dashed border-zinc-200 bg-white p-8 text-center"
		>
			<p class="text-sm font-medium text-zinc-900">Create an account for this import</p>
			<p class="max-w-sm text-xs text-zinc-500">
				Accounts keep files from different banks and cards clearly separated.
			</p>
			<button
				type="button"
				class="rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
				onclick={() => accountDialog.openCreate()}
			>
				Add your first account
			</button>
		</div>
	{:else if step === 'upload'}
		<form
			method="POST"
			action="?/upload"
			enctype="multipart/form-data"
			use:enhance={() => {
				submitting = true;
				errorMessage = null;
				return async ({ result }) => {
					submitting = false;
					if (result.type === 'failure') {
						errorMessage = (result.data?.error as string) ?? 'Something went wrong';
					} else if (result.type === 'success' && result.data) {
						const payload = result.data as Record<string, unknown>;
						if (payload.step === 'mapping') {
							mappingData = payload as unknown as MappingData;
							const saved = mappingData.savedMapping;
							if (saved && saved.dateColumn < mappingData.headers.length) {
								// Reuse the mapping from this account's last CSV import
								dateColumn = String(saved.dateColumn);
								descriptionColumn = String(saved.descriptionColumn);
								dateFormat = saved.dateFormat;
								amountMode = saved.amountMode;
								amountColumn = saved.amountColumn != null ? String(saved.amountColumn) : '0';
								debitColumn = saved.debitColumn != null ? String(saved.debitColumn) : '';
								creditColumn = saved.creditColumn != null ? String(saved.creditColumn) : '';
								flipSign = saved.flipSign ?? false;
								debitSign = saved.debitSign ?? 'negative';
								creditSign = saved.creditSign ?? 'positive';
							} else {
								dateFormat = mappingData.guessedFormat;
								dateColumn = '0';
								descriptionColumn = mappingData.headers.length > 1 ? '1' : '0';
								amountColumn = mappingData.headers.length > 2 ? '2' : '0';
								amountMode = 'single';
								flipSign = false;
								debitSign = 'negative';
								creditSign = 'positive';
							}
							step = 'mapping';
						} else if (payload.step === 'preview') {
							previewData = payload as unknown as PreviewData;
							included = previewData.rows.map((r) => !r.isDuplicate);
							step = 'preview';
						}
					}
				};
			}}
			class="flex flex-col gap-3 rounded-lg border border-zinc-200 bg-white p-5"
		>
			<div class="flex flex-wrap items-end gap-2">
				<label class="flex min-w-0 flex-1 flex-col gap-1 text-xs font-medium text-zinc-600">
					Import into
					<CustomSelect
						name="accountId"
						bind:value={selectedAccountId}
						label="Import account"
						options={data.accounts.map((account) => ({
							value: String(account.id),
							label: account.name
						}))}
					/>
				</label>
				<button
					type="button"
					class="rounded-md border border-zinc-200 px-3 py-1.5 text-sm font-medium text-zinc-600 hover:bg-zinc-50"
					onclick={() => accountDialog.openCreate()}
				>
					New account
				</button>
				<button
					type="button"
					disabled={!selectedAccount}
					class="rounded-md border border-zinc-200 px-3 py-1.5 text-sm font-medium text-zinc-600 hover:bg-zinc-50 disabled:opacity-40"
					onclick={() => {
						if (selectedAccount) importSettingsDialog.open(selectedAccount, selectedImportProfile);
					}}
				>
					Import settings
				</button>
				<button
					type="button"
					disabled={!selectedAccount}
					class="rounded-md px-3 py-1.5 text-sm font-medium text-zinc-500 hover:bg-zinc-50 hover:text-zinc-700 disabled:opacity-40"
					onclick={() => {
						if (selectedAccount) accountDialog.openEdit(selectedAccount);
					}}
				>
					Account details
				</button>
			</div>

			<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
				File (CSV, OFX, or QFX)
				<input
					type="file"
					name="file"
					accept=".csv,.ofx,.qfx"
					required
					class="rounded-md border border-zinc-200 px-2 py-1.5 text-sm text-zinc-900"
				/>
			</label>

			<button
				type="submit"
				disabled={submitting}
				class="self-start rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
			>
				{submitting ? 'Uploading…' : 'Upload'}
			</button>
		</form>
	{:else if step === 'mapping' && mappingData}
		<form
			method="POST"
			action="?/mapColumns"
			use:enhance={() => {
				submitting = true;
				errorMessage = null;
				return async ({ result }) => {
					submitting = false;
					if (result.type === 'failure') {
						errorMessage = (result.data?.error as string) ?? 'Something went wrong';
					} else if (result.type === 'success' && result.data) {
						previewData = result.data as unknown as PreviewData;
						included = previewData.rows.map((r) => !r.isDuplicate);
						step = 'preview';
					}
				};
			}}
			class="flex flex-col gap-4 rounded-lg border border-zinc-200 bg-white p-5"
		>
			<input type="hidden" name="sessionId" value={mappingData.sessionId} />
			<input type="hidden" name="amountMode" value={amountMode} />

			<p class="text-sm font-medium text-zinc-900">Map columns from {mappingData.filename}</p>
			{#if mappingData.savedMapping}
				<p class="-mt-2 text-xs text-zinc-500">
					Pre-filled from this account's last import — adjust if the file format changed.
				</p>
			{/if}

			<div class="grid gap-3 sm:grid-cols-2">
				<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
					Date column
					<CustomSelect
						name="dateColumn"
						bind:value={dateColumn}
						label="Date column"
						options={mappingData.headers.map((header, index) => ({
							value: String(index),
							label: header
						}))}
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
						options={mappingData.headers.map((header, index) => ({
							value: String(index),
							label: header
						}))}
					/>
				</label>
			</div>

			<div class="flex gap-2">
				<button
					type="button"
					class="flex-1 rounded-md border px-2 py-1.5 text-sm font-medium {amountMode === 'single'
						? 'border-zinc-900 bg-zinc-900 text-white'
						: 'border-zinc-200 text-zinc-600'}"
					onclick={() => (amountMode = 'single')}
				>
					Single amount column
				</button>
				<button
					type="button"
					class="flex-1 rounded-md border px-2 py-1.5 text-sm font-medium {amountMode ===
					'debit_credit'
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
						options={mappingData.headers.map((header, index) => ({
							value: String(index),
							label: header
						}))}
					/>
				</label>
				<div class="flex items-center justify-between gap-3 text-xs font-medium text-zinc-600">
					<span>Flip sign (my bank shows charges as positive numbers)</span>
					<CustomSwitch bind:checked={flipSign} label="Flip imported amount signs" />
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
								options={[
									{ value: '', label: '(none)' },
									...mappingData.headers.map((header, index) => ({
										value: String(index),
										label: header
									}))
								]}
							/>
						</label>
						<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
							Import debit values as
							<CustomSelect
								name="debitSign"
								bind:value={debitSign}
								label="Debit value sign"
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
								options={[
									{ value: '', label: '(none)' },
									...mappingData.headers.map((header, index) => ({
										value: String(index),
										label: header
									}))
								]}
							/>
						</label>
						<label class="flex flex-col gap-1 text-xs font-medium text-zinc-600">
							Import credit values as
							<CustomSelect
								name="creditSign"
								bind:value={creditSign}
								label="Credit value sign"
								options={[
									{ value: 'positive', label: 'Positive (income)' },
									{ value: 'negative', label: 'Negative (expense)' }
								]}
							/>
						</label>
					</div>
				</div>
				<p class="-mt-2 text-[11px] text-zinc-400">
					The original plus or minus sign is normalized per column, so files containing all positive
					or all negative values import consistently.
				</p>
			{/if}

			{#if mappingData.sampleRows.length > 0}
				<div class="overflow-x-auto rounded-md border border-zinc-100">
					<table class="w-full text-xs">
						<thead class="bg-zinc-50">
							<tr>
								{#each mappingData.headers as h (h)}
									<th class="px-2 py-1 text-left font-medium text-zinc-500">{h}</th>
								{/each}
							</tr>
						</thead>
						<tbody>
							{#each mappingData.sampleRows as row, i (i)}
								<tr class="border-t border-zinc-100">
									{#each row as cell, j (j)}
										<td class="px-2 py-1 text-zinc-700">{cell}</td>
									{/each}
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{/if}

			<div class="flex justify-between">
				<button
					type="button"
					class="rounded-md px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100"
					onclick={resetToUpload}
				>
					Back
				</button>
				<button
					type="submit"
					disabled={submitting}
					class="rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
				>
					{submitting ? 'Parsing…' : 'Preview import'}
				</button>
			</div>
		</form>
	{:else if step === 'preview' && previewData}
		<form
			method="POST"
			action="?/commit"
			use:enhance={() => {
				submitting = true;
				errorMessage = null;
				return async ({ result }) => {
					submitting = false;
					if (result.type === 'failure') {
						errorMessage = (result.data?.error as string) ?? 'Something went wrong';
					} else if (result.type === 'success' && result.data) {
						importedCount = (result.data as { importedCount: number }).importedCount;
						step = 'done';
					}
				};
			}}
			class="flex flex-col gap-4 rounded-lg border border-zinc-200 bg-white p-5"
		>
			<input type="hidden" name="sessionId" value={previewData.sessionId} />

			<div class="flex items-center justify-between">
				<p class="text-sm font-medium text-zinc-900">
					{previewData.rows.length} rows parsed &middot; {includedCount} selected to import
				</p>
			</div>

			<div class="max-h-[50vh] overflow-auto rounded-md border border-zinc-100">
				<table class="w-full text-xs">
					<thead class="sticky top-0 bg-zinc-50">
						<tr>
							<th class="px-2 py-1.5"></th>
							<th class="px-2 py-1.5 text-left font-medium text-zinc-500">Date</th>
							<th class="px-2 py-1.5 text-left font-medium text-zinc-500">Description</th>
							<th class="px-2 py-1.5 text-right font-medium text-zinc-500">Amount</th>
						</tr>
					</thead>
					<tbody>
						{#each previewData.rows as row, i (i)}
							<tr class="border-t border-zinc-100 {row.isDuplicate ? 'bg-amber-50' : ''}">
								<td class="px-2 py-1.5">
									<SelectionControl
										checked={included[i]}
										onchange={() => (included[i] = !included[i])}
										label="Include {row.description}"
									/>
									{#if included[i]}<input type="hidden" name="include_{i}" value="on" />{/if}
								</td>
								<td class="px-2 py-1.5 whitespace-nowrap text-zinc-700">{row.date}</td>
								<td class="px-2 py-1.5 text-zinc-700">
									{row.description}
									{#if row.isDuplicate}
										<span class="ml-1 text-[10px] font-medium text-amber-600"
											>Possible duplicate</span
										>
									{/if}
								</td>
								<td
									class="px-2 py-1.5 text-right font-medium tabular-nums {row.amount >= 0
										? 'text-emerald-600'
										: 'text-zinc-900'}"
								>
									{formatCurrency(row.amount)}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>

			<div class="flex justify-between">
				<button
					type="button"
					class="rounded-md px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100"
					onclick={resetToUpload}
				>
					Start over
				</button>
				<button
					type="submit"
					disabled={submitting || includedCount === 0}
					class="rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
				>
					{submitting ? 'Importing…' : `Import ${includedCount} transactions`}
				</button>
			</div>
		</form>
	{:else if step === 'done'}
		<div class="flex flex-col items-start gap-3 rounded-lg border border-zinc-200 bg-white p-5">
			<p class="text-sm font-medium text-zinc-900">
				Imported {importedCount} transaction{importedCount === 1 ? '' : 's'}.
			</p>
			<div class="flex gap-2">
				<a
					href={resolve('/calendar/[[year]]/[[month]]', {})}
					class="rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white"
				>
					View calendar
				</a>
				{#if previewData}
					<!-- eslint-disable svelte/no-navigation-without-resolve -- query string is appended to a resolved route -->
					<a
						href={resolve('/manage/transactions') + `?account=${previewData.accountId}`}
						class="rounded-md border border-zinc-200 px-3 py-1.5 text-sm font-medium text-zinc-600 hover:bg-zinc-50"
					>
						Review transactions
					</a>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				{/if}
				<button
					type="button"
					class="rounded-md border border-zinc-200 px-3 py-1.5 text-sm font-medium text-zinc-600 hover:bg-zinc-50"
					onclick={resetToUpload}
				>
					Import another file
				</button>
			</div>
		</div>
	{/if}
</div>

<AccountDialog bind:this={accountDialog} />
<ImportSettingsDialog bind:this={importSettingsDialog} />
