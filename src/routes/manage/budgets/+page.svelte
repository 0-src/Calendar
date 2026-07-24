<script lang="ts">
	import { enhance } from '$app/forms';
	import CirclePause from '@lucide/svelte/icons/circle-pause';
	import Gauge from '@lucide/svelte/icons/gauge';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import X from '@lucide/svelte/icons/x';
	import CategoryIcon from '$lib/components/CategoryIcon.svelte';
	import CustomSelect from '$lib/components/CustomSelect.svelte';
	import CustomSwitch from '$lib/components/CustomSwitch.svelte';
	import { confirmAction } from '$lib/shared/confirm.svelte';
	import { formatCurrency } from '$lib/shared/format';

	let { data, form }: { data: import('./$types').PageData; form: import('./$types').ActionData } =
		$props();

	type Budget = (typeof data.budgets)[number];

	let editorOpen = $state(false);
	let editing = $state<Budget | null>(null);
	let groupId = $state('');
	let cadence = $state('monthly');
	let name = $state('');
	let amount = $state('');
	let isActive = $state(true);

	const groupOptions = $derived(
		data.groups.map((group) => ({
			value: String(group.id),
			label: group.name,
			description: 'Includes every category in this group'
		}))
	);

	const activeTotal = $derived(
		data.budgets.filter((budget) => budget.isActive).reduce((sum, budget) => sum + budget.amount, 0)
	);
	const cadenceCounts = $derived({
		weekly: data.budgets.filter((budget) => budget.isActive && budget.cadence === 'weekly').length,
		biweekly: data.budgets.filter((budget) => budget.isActive && budget.cadence === 'biweekly')
			.length,
		monthly: data.budgets.filter((budget) => budget.isActive && budget.cadence === 'monthly').length
	});

	function openCreate() {
		editing = null;
		groupId = groupOptions[0]?.value ?? '';
		cadence = 'monthly';
		name = '';
		amount = '';
		isActive = true;
		editorOpen = true;
	}

	function openEdit(budget: Budget) {
		editing = budget;
		groupId = budget.groupId ? String(budget.groupId) : '';
		cadence = budget.cadence;
		name = budget.name ?? '';
		amount = String(budget.amount);
		isActive = budget.isActive;
		editorOpen = true;
	}

	function identity(budget: Budget) {
		return {
			name: budget.name ?? budget.groupName ?? budget.categoryName ?? 'Budget',
			subject: budget.groupName ?? budget.categoryName ?? 'Unknown category',
			icon: budget.groupIcon ?? budget.categoryIcon,
			color: budget.groupColor ?? budget.categoryColor ?? '#71717a'
		};
	}

	function cadenceLabel(value: string) {
		return value === 'biweekly' ? 'Every 2 weeks' : value === 'weekly' ? 'Weekly' : 'Monthly';
	}
</script>

<div class="flex flex-col gap-5">
	<header class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
		<div>
			<h1 class="text-xl font-semibold tracking-tight">Budgets</h1>
			<p class="mt-1 text-sm text-zinc-500">Set spending limits for category groups.</p>
		</div>
		<button
			type="button"
			onclick={openCreate}
			class="flex items-center justify-center gap-1.5 rounded-lg bg-[var(--theme-accent)] px-3.5 py-2 text-sm font-semibold text-white"
		>
			<Plus size={15} /> New budget
		</button>
	</header>

	<section class="grid gap-3 sm:grid-cols-3">
		<div class="rounded-2xl border border-zinc-200 bg-white p-4 sm:col-span-1">
			<p class="text-xs font-semibold text-zinc-500">Active allocations</p>
			<p class="mt-1 text-2xl font-semibold tabular-nums">
				{formatCurrency(activeTotal, data.currency)}
			</p>
			<p class="mt-1 text-[11px] text-zinc-400">Across all budget periods</p>
		</div>
		<div class="rounded-2xl border border-zinc-200 bg-white p-4 sm:col-span-2">
			<p class="text-xs font-semibold text-zinc-500">Budget rhythm</p>
			<div class="mt-3 grid grid-cols-3 gap-2">
				{#each [['Weekly', cadenceCounts.weekly], ['Every 2 weeks', cadenceCounts.biweekly], ['Monthly', cadenceCounts.monthly]] as rhythm (rhythm[0])}
					<div class="rounded-xl bg-zinc-50 px-3 py-2 dark:bg-zinc-950">
						<p class="text-lg font-semibold">{rhythm[1]}</p>
						<p class="truncate text-[11px] text-zinc-400">{rhythm[0]}</p>
					</div>
				{/each}
			</div>
		</div>
	</section>

	{#if form?.error}
		<p
			class="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
		>
			{form.error}
		</p>
	{/if}

	{#if editorOpen}
		<section class="rounded-2xl border border-[var(--theme-accent)] bg-white p-4 sm:p-5">
			<div class="mb-4 flex items-start justify-between">
				<div>
					<h2 class="text-sm font-semibold">{editing ? 'Edit budget' : 'Create a budget'}</h2>
					<p class="mt-0.5 text-xs text-zinc-500">
						Choose a group and how often its spending limit resets.
					</p>
				</div>
				<button
					type="button"
					onclick={() => (editorOpen = false)}
					class="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
					aria-label="Close budget editor"
				>
					<X size={16} />
				</button>
			</div>
			<form
				method="POST"
				action={editing ? '?/update' : '?/create'}
				use:enhance={() => {
					return async ({ update, result }) => {
						await update();
						if (result.type === 'success') editorOpen = false;
					};
				}}
				class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
			>
				{#if editing}<input type="hidden" name="id" value={editing.id} />{/if}
				<label class="flex flex-col gap-1.5 text-xs font-semibold text-zinc-500">
					Category group
					<CustomSelect
						name="groupId"
						bind:value={groupId}
						label="Budget category group"
						options={groupOptions}
					/>
				</label>
				<label class="flex flex-col gap-1.5 text-xs font-semibold text-zinc-500">
					Budget period
					<CustomSelect
						name="cadence"
						bind:value={cadence}
						label="Budget period"
						options={[
							{ value: 'weekly', label: 'Weekly', description: 'Resets every week' },
							{
								value: 'biweekly',
								label: 'Every 2 weeks',
								description: 'Matches a biweekly pay cycle'
							},
							{ value: 'monthly', label: 'Monthly', description: 'Resets each calendar month' }
						]}
					/>
				</label>
				<label class="flex flex-col gap-1.5 text-xs font-semibold text-zinc-500">
					Amount
					<input
						name="amount"
						type="number"
						min="0.01"
						step="0.01"
						required
						bind:value={amount}
						placeholder="500.00"
						class="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900"
					/>
				</label>
				<label class="flex flex-col gap-1.5 text-xs font-semibold text-zinc-500">
					Custom name <span class="font-normal text-zinc-400">(optional)</span>
					<input
						name="name"
						bind:value={name}
						placeholder="Household essentials"
						class="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900"
					/>
				</label>
				<div class="flex items-center gap-3 sm:col-span-2">
					<input type="hidden" name="isActive" value={isActive ? '1' : '0'} />
					<CustomSwitch bind:checked={isActive} label="Budget is active" />
					<span class="text-xs text-zinc-500">Include this budget in planning and Stats.</span>
				</div>
				<div class="flex justify-end gap-2 sm:col-span-2">
					<button
						type="button"
						onclick={() => (editorOpen = false)}
						class="rounded-lg px-3 py-2 text-sm font-medium text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
					>
						Cancel
					</button>
					<button
						type="submit"
						class="rounded-lg bg-[var(--theme-accent)] px-4 py-2 text-sm font-semibold text-white"
					>
						{editing ? 'Save changes' : 'Create budget'}
					</button>
				</div>
			</form>
		</section>
	{/if}

	<section class="grid gap-3 lg:grid-cols-2">
		{#each data.budgets as budget (budget.id)}
			{@const item = identity(budget)}
			<article
				class="rounded-2xl border border-zinc-200 bg-white p-4 {budget.isActive
					? ''
					: 'opacity-60'}"
			>
				<div class="flex items-start gap-3">
					<span
						class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
						style="color: {item.color}; background: {item.color}18"
					>
						<CategoryIcon name={item.icon} size={18} />
					</span>
					<div class="min-w-0 flex-1">
						<div class="flex items-center gap-2">
							<h2 class="truncate text-sm font-semibold">{item.name}</h2>
							{#if !budget.isActive}
								<span
									class="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-500 dark:bg-zinc-800"
									>Paused</span
								>
							{/if}
						</div>
						<p class="mt-0.5 truncate text-xs text-zinc-400">
							{item.subject}{budget.name ? ` · ${cadenceLabel(budget.cadence)}` : ''}
						</p>
						<p class="mt-3 text-xl font-semibold tabular-nums">
							{formatCurrency(budget.amount, data.currency)}
							<span class="text-xs font-normal text-zinc-400">
								/ {budget.cadence === 'biweekly' ? '2 weeks' : budget.cadence.replace('ly', '')}
							</span>
						</p>
					</div>
					<div class="flex items-center gap-0.5">
						<button
							type="button"
							onclick={() => openEdit(budget)}
							class="rounded-lg p-2 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800"
							aria-label="Edit {item.name}"
						>
							<Pencil size={14} />
						</button>
						<form method="POST" action="?/toggle" use:enhance>
							<input type="hidden" name="id" value={budget.id} />
							<input type="hidden" name="isActive" value={budget.isActive ? '0' : '1'} />
							<button
								type="submit"
								class="rounded-lg p-2 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800"
								aria-label={budget.isActive ? `Pause ${item.name}` : `Resume ${item.name}`}
							>
								{#if budget.isActive}<CirclePause size={14} />{:else}<Gauge size={14} />{/if}
							</button>
						</form>
						<form method="POST" action="?/delete" use:enhance>
							<input type="hidden" name="id" value={budget.id} />
							<button
								type="submit"
								class="rounded-lg p-2 text-zinc-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
								aria-label="Delete {item.name}"
								onclick={async (event) => {
									const button = event.currentTarget;
									event.preventDefault();
									if (
										await confirmAction({
											title: `Delete "${item.name}"?`,
											message:
												'This removes the budget only. Transactions, categories, and groups are unchanged.',
											confirmLabel: 'Delete budget',
											danger: true
										})
									)
										button.form?.requestSubmit(button);
								}}
							>
								<Trash2 size={14} />
							</button>
						</form>
					</div>
				</div>
			</article>
		{:else}
			<div class="rounded-2xl border border-dashed border-zinc-300 py-16 text-center lg:col-span-2">
				<Gauge size={24} class="mx-auto text-zinc-300" />
				<p class="mt-3 text-sm font-semibold">No budgets yet</p>
				<p class="mt-1 text-xs text-zinc-400">
					Start with one category you want to keep an eye on.
				</p>
				<button
					type="button"
					onclick={openCreate}
					class="mt-4 rounded-lg bg-[var(--theme-accent)] px-3 py-2 text-sm font-semibold text-white"
				>
					Create your first budget
				</button>
			</div>
		{/each}
	</section>
</div>
