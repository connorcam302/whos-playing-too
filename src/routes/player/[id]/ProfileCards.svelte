<script lang="ts">
	import * as Card from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import Play from 'lucide-svelte/icons/play';
	import PlayerCard from '$lib/components/wrapped/story/PlayerCard.svelte';
	import { getHeroSlug } from '$lib/hero-assets';
	import { heroColours } from '$lib/data/heroColours';
	import type { WrappedCollectionYear } from '$lib/wrapped-story';

	type Props = {
		data: { player: { id: number; username: string } };
	};

	let { data }: Props = $props();

	let collection = $state<WrappedCollectionYear[] | null>(null);
	let failed = $state(false);
	// The one card playing its animated render, as "year:position".
	let active = $state<string | null>(null);

	let cardCount = $derived(collection?.reduce((sum, entry) => sum + entry.cards.length, 0) ?? 0);
	let foilCount = $derived(
		collection?.reduce((sum, entry) => sum + entry.cards.filter(({ card }) => card.foil).length, 0) ??
			0
	);

	// Each card glows in its hero's colours, like on the Wrapped slides.
	const accentOf = (img: string | null | undefined) =>
		heroColours[getHeroSlug(img) ?? ''] ?? '#a855f7';

	const load = async (playerId: number) => {
		collection = null;
		failed = false;
		try {
			const response = await fetch(`/api/player/${playerId}/wrapped-cards`);
			if (!response.ok) throw new Error(`Failed to load cards (${response.status})`);
			const result = await response.json();
			// Ignore a slow answer for a profile we've since left.
			if (playerId === data.player.id) collection = result;
		} catch {
			if (playerId === data.player.id) failed = true;
		}
	};

	// Reload when moving between profiles while the tab stays open.
	$effect(() => {
		load(data.player.id);
	});
</script>

<div class="flex w-full min-w-0 flex-col gap-4">
	<Card.Root class="overflow-hidden rounded-md shadow-none" aria-labelledby="card-collection-heading">
		<Card.Header class="flex-row items-center justify-between gap-3 space-y-0 border-b border-zinc-800 px-4 py-3">
			<div class="min-w-0">
				<Card.Title id="card-collection-heading" level={2} class="text-base text-zinc-100">Card collection</Card.Title>
				<Card.Description class="mt-0.5 text-xs text-zinc-500">
					Every player card {data.player.username} has been dealt in Wrapped, one hand a year.
				</Card.Description>
			</div>
			{#if collection && collection.length > 0}
				<div class="flex shrink-0 items-center gap-2">
					<Badge variant="outline" class="rounded-sm px-2 py-1 text-sm tabular-nums text-zinc-300">
						{cardCount} cards
					</Badge>
					{#if foilCount > 0}
						<Badge variant="outline" class="foil-chip rounded-sm border-zinc-300/60 px-2 py-1 text-sm tabular-nums text-zinc-900">
							{foilCount} foil{foilCount === 1 ? '' : 's'}
						</Badge>
					{/if}
				</div>
			{/if}
		</Card.Header>

		{#if failed}
			<Card.Content class="flex flex-col items-start gap-3 px-4 py-6 text-sm text-zinc-400">
				Couldn't load the card collection.
				<Button variant="outline" size="sm" onclick={() => load(data.player.id)}>Try again</Button>
			</Card.Content>
		{:else if collection === null}
			<Card.Content class="flex flex-col gap-4 p-4" aria-label="Loading card collection">
				<Skeleton class="h-5 w-40 rounded-sm" />
				<div class="grid max-w-2xl grid-cols-3 gap-3">
					{#each Array(3) as _}<Skeleton class="aspect-[5/7] w-full rounded-md" />{/each}
				</div>
			</Card.Content>
		{:else if collection.length === 0}
			<Card.Content class="px-4 py-6 text-sm text-zinc-500">
				No cards yet. A hand is dealt in each year's Wrapped to players with games that year.
			</Card.Content>
		{:else}
			<Card.Content class="flex flex-col divide-y divide-zinc-800 p-0">
				{#each collection as entry (entry.year)}
					<section class="flex flex-col gap-3 p-4" aria-labelledby="cards-{entry.year}">
						<div class="flex flex-wrap items-center justify-between gap-2">
							<div class="flex items-center gap-2">
								<h3 id="cards-{entry.year}" class="text-sm font-semibold text-zinc-100">Wrapped {entry.year}</h3>
								{#if !entry.isComplete}
									<Badge variant="outline" class="rounded-sm px-1.5 py-0 text-xs text-zinc-400">Year to date</Badge>
								{/if}
								<span class="text-xs tabular-nums text-zinc-500">{entry.games.toLocaleString()} games</span>
							</div>
							<Button variant="outline" size="sm" href="/wrapped/{entry.year}/{entry.player.id}" class="h-8 gap-1.5">
								<Play class="h-3.5 w-3.5" /> Play {entry.year} Wrapped
							</Button>
						</div>
						<ul class="grid max-w-3xl grid-cols-3 gap-3 sm:gap-5">
							{#each entry.cards as { card, hero }, position (card.key)}
								{@const key = `${entry.year}:${position}`}
								<li class="flex min-w-0 flex-col gap-2" style:--accent={accentOf(hero?.img)}>
									<PlayerCard
										{card}
										{hero}
										player={entry.player}
										year={entry.year}
										label={position === 0 ? 'Player type' : 'Also'}
										foil={card.foil}
										flipped
										still={active !== key}
										onflip={() => (active = active === key ? null : key)}
									/>
									<p class="hidden text-xs leading-snug text-zinc-400 sm:block">{card.evidence}</p>
								</li>
							{/each}
						</ul>
					</section>
				{/each}
			</Card.Content>
		{/if}
	</Card.Root>
</div>

<style>
	:global(.foil-chip) {
		background-image: linear-gradient(115deg, #f9a8d4, #fde68a, #a7f3d0, #bae6fd, #ddd6fe);
	}
</style>
