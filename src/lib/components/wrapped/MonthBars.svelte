<script lang="ts">
	type Props = {
		values: number[];
		highlight?: number | null;
		label: string;
		unit?: string;
	};

	let { values, highlight = null, label, unit = 'games' }: Props = $props();

	const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
	let max = $derived(Math.max(1, ...values));
</script>

<figure class="flex flex-col gap-2">
	<figcaption class="text-xs font-medium uppercase tracking-wide text-muted-foreground">
		{label}
	</figcaption>
	<div class="grid h-36 grid-cols-12 items-end gap-1 md:gap-2" aria-hidden="true">
		{#each values as value, index}
			<div class="flex h-full flex-col items-center justify-end gap-1">
				<span class="text-[10px] tabular-nums text-muted-foreground">{value || ''}</span>
				<div
					class="w-full rounded-t-sm {index === highlight ? 'bg-primary' : 'bg-zinc-600'}"
					style:height="{Math.max(value > 0 ? 2 : 0, (value / max) * 100)}%"
				></div>
			</div>
		{/each}
	</div>
	<div class="grid grid-cols-12 gap-1 text-center text-[10px] text-muted-foreground md:gap-2" aria-hidden="true">
		{#each months as month}<span>{month}</span>{/each}
	</div>
	<table class="sr-only">
		<caption>{label}</caption>
		<tbody>
			{#each values as value, index}
				<tr><th scope="row">{months[index]}</th><td>{value} {unit}</td></tr>
			{/each}
		</tbody>
	</table>
</figure>
