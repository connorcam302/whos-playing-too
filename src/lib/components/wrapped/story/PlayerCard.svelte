<script lang="ts">
	import type { WrappedStory } from '$lib/wrapped-story';

	type Props = {
		story: WrappedStory;
		flipped: boolean;
		onflip: () => void;
	};

	let { story, flipped, onflip }: Props = $props();

	let player = $derived(story.summary.player);
	let topHero = $derived(story.summary.topHeroes[0]);
</script>

<button
	type="button"
	class="card-scene mx-auto block aspect-[5/7] w-64 outline-none focus-visible:ring-4 focus-visible:ring-[var(--accent)] md:w-72"
	aria-pressed={flipped}
	aria-label={flipped ? `${player.username}: ${story.archetype.name}` : 'Flip your player card'}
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
				{#if topHero}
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
	@media (prefers-reduced-motion: reduce) {
		.card-inner {
			transition: none;
		}
	}
</style>
