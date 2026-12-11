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
	class="scroll-mt-20 rounded-md border border-border bg-card p-4"
>
	<div class="mb-4 flex flex-col gap-0.5">
		<h2 id="{id}-title" class="text-base font-semibold text-foreground">
			<span class="mr-1 tabular-nums text-zinc-500">{String(index).padStart(2, '0')}</span>
			{title}
		</h2>
		<p class="text-xs text-zinc-400">{eyebrow}</p>
	</div>
	{@render children()}
</section>
