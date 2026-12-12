<script lang="ts">
	import Play from 'lucide-svelte/icons/play';

	// A highlighted link into a full-screen story, styled like the site's cards.
	type Props = {
		href: string;
		title: string;
		description: string;
		avatars: string[];
	};

	let { href, title, description, avatars }: Props = $props();
	let shown = $derived(avatars.slice(0, 4));
</script>

<a
	{href}
	class="group flex items-center gap-3 rounded-md border border-primary/50 bg-primary/[0.05] p-4 outline-none transition-colors hover:border-primary/80 focus-visible:ring-2 focus-visible:ring-ring"
>
	<span class="flex shrink-0 -space-x-2" aria-hidden="true">
		{#each shown as image, index (index)}
			<img
				src={image}
				alt=""
				class="h-9 w-9 rounded-md ring-2 ring-card {index > 0 ? 'hidden sm:block' : ''}"
			/>
		{/each}
	</span>
	<span class="flex min-w-0 flex-col gap-0.5">
		<span class="text-base font-semibold text-foreground">{title}</span>
		<span class="text-xs text-zinc-400">{description}</span>
	</span>
	<span
		class="ml-auto inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground transition-colors group-hover:bg-primary/90"
	>
		<Play class="h-4 w-4" />
		Play
	</span>
</a>
