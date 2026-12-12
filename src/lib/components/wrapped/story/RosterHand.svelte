<script lang="ts">
	import { onMount } from 'svelte';
	import ChevronLeft from 'lucide-svelte/icons/chevron-left';
	import ChevronRight from 'lucide-svelte/icons/chevron-right';
	import { getHeroSlug } from '$lib/hero-assets';
	import { heroColours } from '$lib/data/heroColours';
	import type { WrappedGroupStory } from '$lib/wrapped-group-story';
	import PlayerCard from './PlayerCard.svelte';
	import Sparks from './Sparks.svelte';

	type Props = {
		roster: WrappedGroupStory['roster'];
		year: number;
		// The viewer's own player, if any: the hand opens on their card.
		currentPlayerId: number | null;
	};

	let { roster, year, currentPlayerId }: Props = $props();

	let hand = $derived(
		roster.flatMap((entry) => (entry.card ? [{ ...entry, card: entry.card }] : []))
	);

	const startIndex = () => {
		const own = hand.findIndex((entry) => entry.player.id === currentPlayerId);
		// Otherwise open in the middle, so the hand fans out both ways.
		return own >= 0 ? own : Math.floor((hand.length - 1) / 2);
	};
	let selected = $state(0);
	// Until the viewer browses, follow their own player (known only once the
	// saved profile has loaded).
	let browsed = false;
	$effect(() => {
		if (!browsed) selected = startIndex();
	});

	let current = $derived(hand[selected]);

	const select = (index: number) => {
		browsed = true;
		selected = Math.max(0, Math.min(hand.length - 1, index));
	};

	const accentOf = (img: string | null | undefined) =>
		heroColours[getHeroSlug(img) ?? ''] ?? 'var(--accent)';

	// The hand starts as a stacked deck and is dealt out once the slide opens.
	let dealt = $state(false);
	onMount(() => {
		const frame = requestAnimationFrame(() => (dealt = true));
		return () => cancelAnimationFrame(frame);
	});

	// Cards fan out from a point far below the hand, like cards held in a hand.
	// The selected card lifts out, and its neighbours part to make room.
	const placement = (index: number) => {
		const offset = dealt ? index - selected : 0;
		const distance = Math.abs(offset);
		const angle = offset === 0 ? 0 : offset * 5 + Math.sign(offset) * 5;
		const lift = offset === 0 ? -6 : 4 + distance * 1.5;
		const scale = offset === 0 ? 1.04 : 0.88;
		return {
			transform: `translateX(-50%) translateY(${lift}%) rotate(${angle}deg) scale(${scale})`,
			z: dealt ? 100 - distance : index === selected ? 100 : 50,
			hidden: distance > 5
		};
	};

	// Browse with the arrow keys while the hand has focus, without moving the
	// story to another slide.
	const handleKey = (event: KeyboardEvent) => {
		if (event.key === 'ArrowLeft') select(selected - 1);
		else if (event.key === 'ArrowRight') select(selected + 1);
		else if (event.key === 'Home') select(0);
		else if (event.key === 'End') select(hand.length - 1);
		else return;
		event.preventDefault();
	};

	let touchStart: number | null = null;
	const handleTouchStart = (event: TouchEvent) => {
		touchStart = event.touches[0].clientX;
	};
	const handleTouchEnd = (event: TouchEvent) => {
		if (touchStart === null) return;
		const dx = event.changedTouches[0].clientX - touchStart;
		touchStart = null;
		if (Math.abs(dx) > 40) select(selected + (dx < 0 ? 1 : -1));
	};
</script>

{#if current}
	<div class="flex w-full flex-col items-center gap-3">
		<!-- Key and swipe handlers catch events from the card buttons inside. -->
		<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
		<div
			class="hand relative"
			role="group"
			aria-roledescription="hand of cards"
			aria-label="Everyone's cards. Use the arrow keys to look through them."
			data-story-ignore
			data-story-swipe-ignore
			onkeydown={handleKey}
			ontouchstart={handleTouchStart}
			ontouchend={handleTouchEnd}
		>
			{#each hand as entry, index (entry.player.id)}
				{@const place = placement(index)}
				<div
					class="card-slot absolute bottom-[2%] left-1/2 w-[var(--card-w)]"
					class:dim={index !== selected}
					class:invisible={place.hidden}
					style:transform={place.transform}
					style:z-index={place.z}
					style:--accent={accentOf(entry.topHero?.img)}
				>
					<PlayerCard
						card={entry.card}
						hero={entry.topHero}
						player={entry.player}
						{year}
						label={entry.player.id === currentPlayerId ? 'Your type' : 'Player type'}
						foil={entry.card.foil}
						flipped
						still={index !== selected}
						onflip={() => select(index)}
					/>
					{#if index === selected && entry.card.foil}
						<Sparks count={40} trigger={selected} />
					{/if}
				</div>
			{/each}
		</div>

		<div class="flex w-full max-w-xl flex-col items-center gap-3 text-center" style:--accent={accentOf(current.topHero?.img)}>
			<div class="flex items-center gap-4">
				<button
					type="button"
					class="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-zinc-100 transition-colors hover:bg-white/20 disabled:opacity-30"
					aria-label="Previous card"
					disabled={selected === 0}
					onclick={() => select(selected - 1)}
				>
					<ChevronLeft class="h-5 w-5" />
				</button>
				<span class="min-w-16 font-display text-sm font-semibold text-zinc-400 tabular-nums" aria-live="polite"
					>{selected + 1} of {hand.length}</span
				>
				<button
					type="button"
					class="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-zinc-100 transition-colors hover:bg-white/20 disabled:opacity-30"
					aria-label="Next card"
					disabled={selected === hand.length - 1}
					onclick={() => select(selected + 1)}
				>
					<ChevronRight class="h-5 w-5" />
				</button>
			</div>
			<p class="text-sm text-zinc-300 md:text-base">
				<span class="font-display font-bold text-white">{current.player.username}</span>
				<span class="text-zinc-500">·</span>
				{current.card.evidence}
			</p>
			<a
				href="/wrapped/{year}/{current.player.id}"
				class="rounded-full bg-[var(--accent)] px-5 py-2 font-display text-sm font-bold text-zinc-950 transition-opacity hover:opacity-90"
				>Play {current.player.username}’s Wrapped</a
			>
		</div>
	</div>
{/if}

<style>
	/* Sized from the viewport height too, so the hand and its controls fit. */
	.hand {
		--card-w: min(40vw, 23vh, 13rem);
		/* Full width with headroom for the glow, so the clip has no visible edge. */
		/* Centred by the column's items-center, overflowing it equally both ways. */
		width: 100vw;
		flex-shrink: 0;
		margin-top: -2.5rem;
		height: calc(var(--card-w) * 1.4 * 1.14 + 2.5rem);
		/* The fanned-out cards fade off the bottom, like a hand held below the frame. */
		overflow: clip;
		mask-image: linear-gradient(to bottom, black calc(100% - 2.5rem), transparent);
	}
	.card-slot {
		transform-origin: 50% 170%;
		transition:
			transform 650ms cubic-bezier(0.2, 0.8, 0.2, 1),
			filter 300ms ease;
	}
	.card-slot.dim {
		filter: brightness(0.6) saturate(0.8);
	}
	.card-slot.dim:hover {
		filter: brightness(0.85);
	}
	@media (prefers-reduced-motion: reduce) {
		.card-slot {
			transition: none;
		}
	}
</style>
