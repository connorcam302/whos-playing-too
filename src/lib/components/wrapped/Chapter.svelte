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
	<div class="mb-4 flex flex-col gap-0.5">
		<p class="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
			<span class="font-display font-semibold tabular-nums text-sky-400"
				>{String(index).padStart(2, '0')}</span
			>
			<span aria-hidden="true" class="h-px w-4 bg-zinc-700"></span>
			{eyebrow}
		</p>
		<h2 id="{id}-title" class="text-xl font-semibold text-foreground md:text-2xl">{title}</h2>
	</div>
	{@render children()}
</section>
