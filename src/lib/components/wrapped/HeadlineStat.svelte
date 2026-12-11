<script lang="ts">
	type Props = {
		label: string;
		value: string;
		detail?: string;
		delta?: { value: number; suffix?: string; invert?: boolean } | null;
		size?: 'lg' | 'md';
	};

	let { label, value, detail, delta = null, size = 'md' }: Props = $props();

	const formatDelta = (value: number, suffix = '') =>
		`${value > 0 ? '+' : value < 0 ? '−' : '±'}${Math.abs(value).toLocaleString('en-GB', { maximumFractionDigits: 1 })}${suffix}`;
</script>

<div class="flex min-w-0 flex-col gap-1 rounded-md border border-zinc-800 bg-zinc-950/40 p-3">
	<span class="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
	<span
		class="font-semibold leading-none tabular-nums text-foreground {size === 'lg'
			? 'text-4xl md:text-5xl'
			: 'text-2xl md:text-3xl'}">{value}</span
	>
	{#if detail || delta}
		<span class="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
			{#if delta}
				<span class="tabular-nums text-zinc-300">{formatDelta(delta.value, delta.suffix)}</span>
				<span>vs last year</span>
			{/if}
			{#if detail}<span>{detail}</span>{/if}
		</span>
	{/if}
</div>
