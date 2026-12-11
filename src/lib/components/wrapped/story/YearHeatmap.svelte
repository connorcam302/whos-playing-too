<script lang="ts">
	import HoverTip from './HoverTip.svelte';
	import WinLoss from './WinLoss.svelte';

	type Props = {
		year: number;
		daily: number[];
		dailyWins: number[];
		dailyLosses?: number[];
		// Unix seconds of the last moment covered; days after it have not happened yet.
		dataThrough: number;
	};

	let { year, daily, dailyWins, dailyLosses, dataThrough }: Props = $props();

	const dayLabel = (index: number) =>
		new Date(Date.UTC(year, 0, 1 + index)).toLocaleDateString('en-GB', {
			weekday: 'short',
			day: 'numeric',
			month: 'short',
			timeZone: 'UTC'
		});

	// Columns are Monday-first weeks; the first column is padded to 1 January.
	let offset = $derived((new Date(Date.UTC(year, 0, 1)).getUTCDay() + 6) % 7);
	let max = $derived(Math.max(1, ...daily));
	let cells = $derived([...Array(offset).fill(null), ...daily] as (number | null)[]);
	let activeDays = $derived(daily.filter((value) => value > 0).length);
	let elapsedDays = $derived(
		Math.min(
			daily.length,
			Math.max(1, Math.ceil((dataThrough * 1000 - Date.UTC(year, 0, 1)) / 86400000))
		)
	);
	const months = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
	let monthColumns = $derived(
		months.map((label, month) => ({
			label,
			column:
				Math.floor(
					(offset + Math.round((Date.UTC(year, month, 1) - Date.UTC(year, 0, 1)) / 86400000)) / 7
				) + 1
		}))
	);
</script>

<figure class="flex w-full flex-col gap-1.5">
	<div
		class="grid gap-[2px] text-[9px] text-zinc-500"
		style="grid-template-columns: repeat({Math.ceil(cells.length / 7)}, minmax(0, 1fr));"
		aria-hidden="true"
	>
		{#each monthColumns as month}
			<span style="grid-column: {month.column};">{month.label}</span>
		{/each}
	</div>
	<HoverTip>
		<div
			class="grid grid-flow-col gap-[2px]"
			style="grid-template-rows: repeat(7, minmax(0, 1fr));"
			aria-hidden="true"
		>
			{#each cells as value, index (index)}
				<span
					class="aspect-square rounded-[2px] hover:ring-1 hover:ring-white {value === null
						? ''
						: value === 0
							? 'bg-white/[0.06]'
							: 'bg-[var(--accent)]'}"
					style:opacity={value ? 0.3 + (value / max) * 0.7 : undefined}
					data-tip={value === null || index - offset >= elapsedDays ? undefined : index - offset}
				></span>
			{/each}
		</div>
		{#snippet tip(day: number)}
			<p class="font-semibold text-white">{dayLabel(day)}</p>
			<WinLoss games={daily[day]} wins={dailyWins[day]} losses={dailyLosses?.[day]} />
		{/snippet}
	</HoverTip>
	<figcaption class="text-xs text-zinc-400">
		Played on {activeDays} of {elapsedDays} days. Brighter squares mean more games. Hover or tap a day.
	</figcaption>
</figure>
