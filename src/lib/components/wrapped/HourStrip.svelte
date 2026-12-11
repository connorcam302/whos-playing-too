<script lang="ts">
	type Props = {
		values: number[];
		label: string;
	};

	let { values, label }: Props = $props();

	let max = $derived(Math.max(1, ...values));
	const formatHour = (hour: number) => `${String(hour).padStart(2, '0')}:00`;
</script>

<figure class="flex flex-col gap-2">
	<figcaption class="text-xs font-medium uppercase tracking-wide text-muted-foreground">
		{label}
	</figcaption>
	<div class="grid gap-0.5" style="grid-template-columns: repeat(24, minmax(0, 1fr));">
		{#each values as value, hour}
			<div
				class="h-8 rounded-sm bg-primary"
				style:opacity={value === 0 ? 0.06 : 0.15 + (value / max) * 0.85}
				title="{formatHour(hour)}: {value} games"
			></div>
		{/each}
	</div>
	<div class="flex justify-between text-[10px] text-muted-foreground" aria-hidden="true">
		<span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>23:00</span>
	</div>
	<table class="sr-only">
		<caption>{label}</caption>
		<tbody>
			{#each values as value, hour}
				<tr><th scope="row">{formatHour(hour)}</th><td>{value} games</td></tr>
			{/each}
		</tbody>
	</table>
</figure>
