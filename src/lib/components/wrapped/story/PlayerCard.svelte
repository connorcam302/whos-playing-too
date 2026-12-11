<script lang="ts">
	import { onMount } from 'svelte';
	import { getHeroCrop, getHeroSlug } from '$lib/hero-assets';
	import type { WrappedStory } from '$lib/wrapped-story';
	import { prefersReducedMotion } from './motion';

	type Props = {
		story: WrappedStory;
		flipped: boolean;
		onflip: () => void;
	};

	let { story, flipped, onflip }: Props = $props();

	let player = $derived(story.summary.player);
	let topHero = $derived(story.summary.topHeroes[0]);
	let topHeroSlug = $derived(getHeroSlug(topHero?.img));
	let foil = $derived(story.foil.length > 0);
	let foilLabel = $derived(
		story.rankings.find((ranking) => ranking.key === story.foil[0])?.label.toLowerCase() ?? ''
	);

	// Foil sheen follows the pointer, or the phone's tilt where the browser
	// reports it without a permission prompt.
	let pointer = $state({ x: 50, y: 50 });
	const track = (event: PointerEvent) => {
		const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect();
		pointer = {
			x: ((event.clientX - bounds.left) / bounds.width) * 100,
			y: ((event.clientY - bounds.top) / bounds.height) * 100
		};
	};

	onMount(() => {
		if ($prefersReducedMotion) return;
		const tilt = (event: DeviceOrientationEvent) => {
			if (event.gamma === null || event.beta === null) return;
			pointer = {
				x: Math.max(0, Math.min(100, 50 + event.gamma * 1.5)),
				y: Math.max(0, Math.min(100, 50 + (event.beta - 45) * 1.5))
			};
		};
		window.addEventListener('deviceorientation', tilt);
		return () => window.removeEventListener('deviceorientation', tilt);
	});
</script>

<button
	type="button"
	class="card-scene mx-auto block aspect-[5/7] w-64 outline-none focus-visible:ring-4 focus-visible:ring-[var(--accent)] md:w-72"
	aria-pressed={flipped}
	aria-label={flipped ? `${player.username}: ${story.archetype.name}` : 'Flip your player card'}
	onpointermove={track}
	onpointerleave={() => (pointer = { x: 50, y: 50 })}
	style:--mx="{pointer.x}%"
	style:--my="{pointer.y}%"
	onclick={(event) => {
		event.stopPropagation();
		onflip();
	}}
>
	<div class="card-inner relative h-full w-full" class:flipped>
		<!-- Back -->
		<div
			class="card-face card-back absolute inset-0 flex flex-col items-center justify-between rounded-2xl border-2 border-[var(--accent)] p-5"
		>
			<span class="font-display text-[10px] font-semibold tracking-[0.35em] text-zinc-400 uppercase"
				>whos-playing</span
			>
			<div class="flex flex-col items-center gap-3">
				<div
					class="flex h-24 w-24 items-center justify-center rounded-full border-4 border-dashed border-[var(--accent)]/70 bg-zinc-950/70"
				>
					<img src="/logo.png" alt="" class="h-12 w-12" />
				</div>
				<span class="font-display text-sm font-semibold text-zinc-200">Tap to flip</span>
			</div>
			<span class="font-display text-lg font-black tracking-[0.4em] text-[var(--accent)]"
				>{story.year}</span
			>
		</div>
		<!-- Front -->
		<div
			class="card-face card-front absolute inset-0 flex flex-col overflow-hidden rounded-2xl border-2 border-[var(--accent)] bg-zinc-950 text-left"
		>
			<div class="relative h-[42%] shrink-0">
				{#if topHeroSlug}
					<img src={getHeroCrop(topHeroSlug)} alt="" class="h-full w-full object-cover object-top" />
				{:else if topHero}
					<img src={topHero.img} alt="" class="h-full w-full object-cover" />
				{/if}
				<div class="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/30 to-transparent"></div>
				<img
					src={player.image}
					alt=""
					class="absolute bottom-2 left-3 h-12 w-12 rounded-md ring-2 ring-[var(--accent)]"
				/>
				<span
					class="absolute top-2 right-3 font-display text-xs font-black tracking-[0.3em] text-white/80"
					>{story.year}</span
				>
				{#if foil}
					<span
						class="absolute top-2 left-3 rounded-full bg-white/90 px-2 py-0.5 font-display text-[9px] font-black tracking-widest text-zinc-950 uppercase"
						>Foil · #1 {foilLabel}</span
					>
				{/if}
			</div>
			<div class="flex flex-1 flex-col gap-1.5 px-4 pt-2 pb-4">
				<span class="font-display text-xs font-semibold tracking-wide text-zinc-400 uppercase"
					>{player.username}</span
				>
				<span class="font-display text-2xl leading-none font-black text-[var(--accent)] uppercase"
					>{story.archetype.name}</span
				>
				<span class="text-sm text-zinc-200 italic">{story.archetype.tagline}</span>
				<span class="text-xs text-zinc-400">{story.archetype.evidence}</span>
				<div class="mt-auto grid grid-cols-3 gap-1 border-t border-zinc-800 pt-2 text-center">
					<span class="flex flex-col">
						<span class="font-display text-base font-bold tabular-nums">{story.summary.totals.games}</span>
						<span class="text-[10px] text-zinc-500 uppercase">Games</span>
					</span>
					<span class="flex flex-col">
						<span class="font-display text-base font-bold tabular-nums"
							>{Math.round(story.summary.totals.winRate)}%</span
						>
						<span class="text-[10px] text-zinc-500 uppercase">Won</span>
					</span>
					<span class="flex flex-col">
						<span class="font-display text-base font-bold tabular-nums"
							>{Math.round(story.summary.totals.avgImpact)}</span
						>
						<span class="text-[10px] text-zinc-500 uppercase">Impact</span>
					</span>
				</div>
			</div>
			{#if foil}
				<div class="foil pointer-events-none absolute inset-0 rounded-2xl" aria-hidden="true"></div>
				<div class="glare pointer-events-none absolute inset-0 rounded-2xl" aria-hidden="true"></div>
			{/if}
		</div>
	</div>
</button>

<style>
	.card-scene {
		perspective: 1200px;
	}
	.card-inner {
		transform-style: preserve-3d;
		transition: transform 900ms cubic-bezier(0.2, 0.8, 0.2, 1);
		transform: rotateY(0deg) rotateZ(-3deg);
	}
	.card-inner.flipped {
		transform: rotateY(180deg) rotateZ(0deg);
	}
	.card-face {
		backface-visibility: hidden;
		-webkit-backface-visibility: hidden;
		box-shadow: 0 0 60px color-mix(in srgb, var(--accent) 45%, transparent);
	}
	.card-back {
		background-color: #120d1c;
		background-image:
			repeating-linear-gradient(45deg, color-mix(in srgb, var(--accent) 22%, transparent) 0 1px, transparent 1px 12px),
			repeating-linear-gradient(-45deg, color-mix(in srgb, var(--accent) 22%, transparent) 0 1px, transparent 1px 12px);
	}
	.card-front {
		transform: rotateY(180deg);
	}
	.foil {
		background: linear-gradient(
			115deg,
			transparent 20%,
			rgba(255, 0, 170, 0.5) 32%,
			rgba(255, 200, 0, 0.5) 40%,
			rgba(0, 255, 170, 0.5) 48%,
			rgba(0, 170, 255, 0.5) 56%,
			rgba(170, 0, 255, 0.5) 64%,
			transparent 76%
		);
		background-size: 250% 250%;
		background-position: var(--mx) var(--my);
		mix-blend-mode: color-dodge;
		opacity: 0.55;
		transition: background-position 120ms linear;
	}
	.glare {
		background: radial-gradient(
			circle at var(--mx) var(--my),
			rgba(255, 255, 255, 0.35),
			transparent 45%
		);
		mix-blend-mode: overlay;
	}
	@media (prefers-reduced-motion: reduce) {
		.card-inner {
			transition: none;
		}
		.foil {
			transition: none;
		}
	}
</style>
