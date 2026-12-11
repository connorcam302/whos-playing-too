<script lang="ts">
	import type { WrappedAward } from '$lib/wrapped';

	type Props = {
		award: WrappedAward;
	};

	let { award }: Props = $props();

	let href = $derived(award.matchId ? `/match/${award.matchId}` : `/player/${award.player.id}`);
	let toneClasses = $derived(
		award.tone === 'highlight'
			? 'border-amber-400/40 bg-amber-500/[0.06] hover:border-amber-300/60'
			: 'border-zinc-800 bg-zinc-950/40 hover:border-zinc-600'
	);
</script>

<a
	{href}
	class="flex flex-col gap-3 rounded-md border p-3 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring {toneClasses}"
>
	<div class="flex items-start justify-between gap-2">
		<div class="flex min-w-0 flex-col">
			<span
				class="font-display text-sm font-semibold {award.tone === 'highlight'
					? 'text-amber-200'
					: 'text-foreground'}">{award.title}</span
			>
			<span class="text-xs text-muted-foreground">{award.description}</span>
		</div>
		{#if award.tone === 'notorious'}
			<span class="shrink-0 rounded-sm bg-zinc-800 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-zinc-400"
				>Notorious</span
			>
		{/if}
	</div>
	<div class="flex items-center gap-3">
		<img
			src={award.hero?.img ?? award.player.image}
			alt=""
			class="h-10 shrink-0 rounded-sm object-cover ring-1 ring-zinc-800 {award.hero ? 'w-16' : 'w-10'}"
		/>
		<div class="flex min-w-0 flex-col">
			<span class="truncate text-sm font-semibold text-foreground">{award.player.username}</span>
			{#if award.detail}<span class="text-xs text-muted-foreground">{award.detail}</span>{/if}
		</div>
		<span class="ml-auto shrink-0 text-lg font-semibold tabular-nums text-foreground">{award.value}</span>
	</div>
</a>
