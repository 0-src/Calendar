<script lang="ts">
	import Minus from '@lucide/svelte/icons/minus';
	import Square from '@lucide/svelte/icons/square';
	import SquareStack from '@lucide/svelte/icons/square-stack';
	import X from '@lucide/svelte/icons/x';
	import { onMount } from 'svelte';
	import logo from '$lib/assets/calendar-mark.svg';

	let enabled = $state(false);
	let maximized = $state(false);
	let appWindow: import('@tauri-apps/api/window').Window | null = null;

	onMount(() => {
		let unlisten: (() => void) | undefined;
		void (async () => {
			const { isTauri } = await import('@tauri-apps/api/core');
			if (!isTauri()) return;

			const { getCurrentWindow } = await import('@tauri-apps/api/window');
			appWindow = getCurrentWindow();
			enabled = true;
			maximized = await appWindow.isMaximized();
			unlisten = await appWindow.onResized(async () => {
				maximized = (await appWindow?.isMaximized()) ?? false;
			});
		})();
		return () => unlisten?.();
	});

	async function toggleMaximize() {
		await appWindow?.toggleMaximize();
		maximized = (await appWindow?.isMaximized()) ?? false;
	}
</script>

{#if enabled}
	<div
		data-tauri-drag-region
		role="toolbar"
		aria-label="Window controls"
		tabindex="-1"
		class="flex h-8 shrink-0 items-center border-b border-zinc-200 bg-white pl-3 dark:border-zinc-800 dark:bg-zinc-900"
		ondblclick={toggleMaximize}
	>
		<span
			data-tauri-drag-region
			class="pointer-events-none flex items-center gap-1.5 text-[11px] font-medium text-zinc-400"
		>
			<img src={logo} alt="" class="size-3.5 rounded-[4px]" />
			Calendar
		</span>
		<div data-tauri-drag-region class="min-w-8 flex-1"></div>
		<button
			type="button"
			class="flex h-8 w-11 items-center justify-center text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
			aria-label="Minimize window"
			onclick={() => appWindow?.minimize()}
		>
			<Minus size={14} strokeWidth={1.7} />
		</button>
		<button
			type="button"
			class="flex h-8 w-11 items-center justify-center text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
			aria-label={maximized ? 'Restore window' : 'Maximize window'}
			onclick={toggleMaximize}
		>
			{#if maximized}
				<SquareStack size={12} strokeWidth={1.7} />
			{:else}
				<Square size={12} strokeWidth={1.7} />
			{/if}
		</button>
		<button
			type="button"
			class="flex h-8 w-11 items-center justify-center text-zinc-500 hover:bg-red-500 hover:text-white"
			aria-label="Close window"
			onclick={() => appWindow?.close()}
		>
			<X size={14} strokeWidth={1.7} />
		</button>
	</div>
{/if}
