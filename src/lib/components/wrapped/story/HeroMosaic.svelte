<script lang="ts">
	import { getHeroIcon, getHeroSlug } from '$lib/hero-assets';
	import { formatDayMonth } from '../format';
	import HoverTip from './HoverTip.svelte';
	import WinLoss from './WinLoss.svelte';

	type Props = {
		heroes: { id: number; name: string; img: string }[];
		played: { id: number; games: number; wins: number; firstPlayed: number }[];
		// An extra tooltip line for a played hero, e.g. who played it most.
		note?: (heroId: number) => string | null;
	};

	let { heroes, played, note }: Props = $props();

	let order = $derived(new Map(played.map((hero, index) => [hero.id, index])));
	let byId = $derived(new Map(played.map((hero) => [hero.id, hero])));
	let tiles = $derived(
		heroes
			.map((hero) => ({ ...hero, slug: getHeroSlug(hero.img) }))
			.filter((hero) => hero.slug !== null)
			.sort((a, b) => a.name.localeCompare(b.name))
	);
	// The whole mosaic lights up within about 2.5 seconds, whatever its size.
	let step = $derived(Math.min(40, 2500 / Math.max(1, played.length)));
</script>

<HoverTip>
<ul class="mosaic grid gap-1" aria-label="Heroes played this year">
	{#each tiles as hero, index (hero.id)}
		{@const position = order.get(hero.id)}
		<li
			class="tile relative aspect-square overflow-hidden rounded-sm {position === undefined
				? 'unplayed'
				: 'played'}"
			style:--delay="{(position ?? 0) * step + 300}ms"
			data-tip={index}
		>
			<img src={getHeroIcon(hero.slug!)} alt={position === undefined ? '' : hero.name} class="h-full w-full" loading="lazy" />
		</li>
	{/each}
</ul>
	{#snippet tip(index: number)}
		{@const hero = tiles[index]}
		{@const stats = byId.get(hero.id)}
		<p class="font-semibold text-white">{hero.name}</p>
		{#if stats}
			<WinLoss games={stats.games} wins={stats.wins} />
			<p class="text-zinc-400">First picked {formatDayMonth(stats.firstPlayed)}</p>
			{#if note?.(hero.id)}<p class="text-zinc-400">{note(hero.id)}</p>{/if}
		{:else}
			<p class="text-zinc-400">Not played this year</p>
		{/if}
	{/snippet}
</HoverTip>

<style>
	.mosaic {
		grid-template-columns: repeat(10, minmax(0, 1fr));
	}
	@media (min-width: 640px) {
		.mosaic {
			grid-template-columns: repeat(14, minmax(0, 1fr));
		}
	}
	@media (min-width: 768px) {
		.mosaic {
			grid-template-columns: repeat(16, minmax(0, 1fr));
		}
	}
	.tile {
		background: rgba(255, 255, 255, 0.04);
	}
	.unplayed img {
		filter: grayscale(1) brightness(0.45);
		opacity: 0.35;
	}
	.played {
		box-shadow: 0 0 0 1px color-mix(in srgb, var(--accent) 70%, transparent);
		animation: light 500ms ease-out both;
		animation-delay: var(--delay);
	}
	@keyframes light {
		from {
			filter: grayscale(1) brightness(0.4);
			transform: scale(0.85);
			box-shadow: 0 0 0 0 transparent;
		}
		60% {
			transform: scale(1.12);
			box-shadow: 0 0 14px 2px var(--accent);
		}
		to {
			filter: none;
			transform: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.played {
			animation: none;
		}
	}
</style>
