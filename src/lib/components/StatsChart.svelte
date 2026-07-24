<script lang="ts">
	import { Chart, type ChartConfiguration } from 'chart.js/auto';

	let {
		config,
		label = 'Chart'
	}: {
		config: ChartConfiguration;
		label?: string;
	} = $props();

	let canvasEl: HTMLCanvasElement;

	$effect(() => {
		const chart = new Chart(canvasEl, config);

		function applyTheme() {
			const dark = document.documentElement.classList.contains('dark');
			const muted = dark ? '#71717a' : '#898781';
			const grid = dark ? 'rgba(113, 113, 122, 0.16)' : 'rgba(113, 113, 122, 0.12)';

			for (const scale of Object.values(chart.options.scales ?? {})) {
				if (!scale) continue;
				if (scale.ticks) scale.ticks.color = muted;
				if (scale.grid && scale.grid.display !== false) scale.grid.color = grid;
			}
			if (chart.options.plugins?.legend?.labels) {
				chart.options.plugins.legend.labels.color = dark ? '#a1a1aa' : '#52514e';
			}
			chart.update('none');
		}

		applyTheme();
		const observer = new MutationObserver(applyTheme);
		observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

		return () => {
			observer.disconnect();
			chart.destroy();
		};
	});
</script>

<canvas bind:this={canvasEl} aria-label={label}></canvas>
