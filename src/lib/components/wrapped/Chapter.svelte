<script lang="ts">
	import type { Snippet } from 'svelte';

	type Props = {
		id: string;
		index: number;
		eyebrow: string;
		title: string;
		children: Snippet;
	};

	let { id, index, eyebrow, title, children }: Props = $props();
</script>

<section
	{id}
	aria-labelledby="{id}-title"
	class="scroll-mt-20 rounded-lg border border-border bg-card p-4 md:p-6"
>
	<div class="mb-4 flex items-baseline gap-3">
		<span class="font-display text-xs font-semibold tabular-nums text-zinc-500"
			>{String(index).padStart(2, '0')}</span
		>
		<div>
			<p class="text-xs font-medium uppercase tracking-wide text-muted-foreground">{eyebrow}</p>
			<h2 id="{id}-title" class="text-xl font-semibold text-foreground md:text-2xl">{title}</h2>
		</div>
	</div>
	{@render children()}
</section>
