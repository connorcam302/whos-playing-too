<script lang="ts">
	import { onMount } from 'svelte';
	import { getHeroSlug } from '$lib/hero-assets';
	import type { WrappedArchetype } from '$lib/wrapped-story';
	import type { WrappedPlayerRef } from '$lib/wrapped';
	import HeroRender from './HeroRender.svelte';
	import { prefersReducedMotion } from './motion';

	type Props = {
		card: WrappedArchetype;
		hero: { name: string; img: string } | null;
		player: WrappedPlayerRef;
		year: number;
		// Shown on the face, e.g. "Your type" or "Also".
		label: string;
		// The year's one foil of this card type.
		foil?: boolean;
		flipped: boolean;
		// Resting tilt of the face-down card, in degrees.
		tilt?: number;
		// Show the still hero art instead of the animated render.
		still?: boolean;
		onflip: () => void;
	};

	let {
		card,
		hero,
		player,
		year,
		label,
		foil = false,
		flipped,
		tilt = 0,
		still = false,
		onflip
	}: Props = $props();

	let heroSlug = $derived(getHeroSlug(hero?.img));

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
		if ($prefersReducedMotion || !foil) return;
		const orientation = (event: DeviceOrientationEvent) => {
			if (event.gamma === null || event.beta === null) return;
			pointer = {
				x: Math.max(0, Math.min(100, 50 + event.gamma * 1.5)),
				y: Math.max(0, Math.min(100, 50 + (event.beta - 45) * 1.5))
			};
		};
		window.addEventListener('deviceorientation', orientation);
		return () => window.removeEventListener('deviceorientation', orientation);
	});

	// A foil card leans toward the pointer, like tilting a real card in the light.
	let leanX = $derived(foil && flipped && !$prefersReducedMotion ? ((pointer.x - 50) / 50) * 8 : 0);
	let leanY = $derived(
		foil && flipped && !$prefersReducedMotion ? ((50 - pointer.y) / 50) * 8 : 0
	);
</script>

<!-- Every size inside the card is in container units, so it scales with its width. -->
<button
	type="button"
	class="card-scene @container block aspect-[5/7] w-full outline-none focus-visible:ring-4 focus-visible:ring-[var(--accent)]"
	aria-pressed={flipped}
	aria-label={flipped
		? `${label}: ${card.name}${foil ? ', the only foil this year' : ''}`
		: `Flip card: ${label}`}
	onpointermove={track}
	onpointerleave={() => (pointer = { x: 50, y: 50 })}
	style:--mx="{pointer.x}%"
	style:--my="{pointer.y}%"
	style:--tilt="{tilt}deg"
	style:--lean-x="{leanX}deg"
	style:--lean-y="{leanY}deg"
	onclick={(event) => {
		event.stopPropagation();
		onflip();
	}}
>
	<div class="lean h-full w-full">
	<div class="card-inner relative h-full w-full" class:flipped>
		<!-- Back: the same for every card, foil or not, so nothing shows before the flip. -->
		<div
			class="card-face card-back absolute inset-0 flex flex-col items-center justify-between rounded-[6cqw] border-2 border-[var(--accent)] py-[8cqw]"
		>
			<span
				class="font-display text-[4.5cqw] font-semibold tracking-[0.3em] text-zinc-400 uppercase"
				>whos-playing</span
			>
			<div class="flex flex-col items-center gap-[4cqw]">
				<div
					class="flex aspect-square w-[38cqw] items-center justify-center rounded-full border-[1.5cqw] border-dashed border-[var(--accent)]/70 bg-zinc-950/70"
				>
					<img src="/logo.png" alt="" class="w-1/2" />
				</div>
				<span class="font-display text-[5.5cqw] font-semibold text-zinc-200">Tap to flip</span>
			</div>
			<span class="font-display text-[7cqw] font-black tracking-[0.35em] text-[var(--accent)]"
				>{year}</span
			>
		</div>
		<!-- Front: filled in only once flipped, so a face-down card gives nothing away. -->
		<div
			class="card-face card-front absolute inset-0 flex flex-col overflow-hidden rounded-[6cqw] border-2 text-left {foil && flipped
				? 'silver border-zinc-300'
				: 'border-[var(--accent)] bg-zinc-950'}"
		>
			{#if flipped}
				<div
					class="art relative shrink-0 overflow-hidden {foil
						? 'm-[3cqw] mb-0 h-[54%] rounded-[3.5cqw] bg-zinc-950 ring-1 ring-zinc-400'
						: 'h-[56%]'}"
				>
					<div class="absolute inset-0 bg-[radial-gradient(circle_at_50%_70%,var(--accent),transparent_70%)] opacity-40"></div>
					<!-- The animated render only mounts face up: video ignores backface hiding in some browsers. -->
					{#if flipped && heroSlug}
						<div class="absolute top-[-6%] left-1/2 w-[118%] -translate-x-1/2">
							<HeroRender slug={heroSlug} alt={hero?.name ?? ''} class="w-full" animate={!still} />
						</div>
					{:else if flipped && hero}
						<img src={hero.img} alt="" class="h-full w-full object-cover" />
					{/if}
					<div class="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-zinc-950 to-transparent"></div>
					<img
						src={player.image}
						alt=""
						class="absolute bottom-[3cqw] left-[4cqw] w-[16cqw] rounded-[2cqw] ring-2 {foil
							? 'ring-zinc-300'
							: 'ring-[var(--accent)]'}"
					/>
					<span
						class="absolute top-[3cqw] left-[4cqw] max-w-[92%] truncate rounded-full px-[3cqw] py-[0.8cqw] font-display text-[3.8cqw] font-black tracking-wider uppercase {foil
							? 'bg-zinc-200 text-zinc-900'
							: 'bg-black/60 text-zinc-200'}">{foil ? `${label} · 1 of 1 foil` : label}</span
					>
				</div>
				<div class="relative flex min-h-0 flex-1 flex-col gap-[1.5cqw] px-[6cqw] pt-[3cqw] pb-[3.5cqw]">
					<span
						class="truncate font-display text-[4.5cqw] font-semibold tracking-wide uppercase {foil
							? 'text-zinc-600'
							: 'text-zinc-400'}">{player.username}</span
					>
					<!-- Name and headline stat side by side, like a trading card's name and HP. -->
					<div class="flex items-start justify-between gap-[3cqw]">
						<span
							class="font-display text-[9cqw] leading-[0.95] font-black uppercase {foil
								? 'text-zinc-900'
								: 'text-[var(--accent)]'}">{card.name}</span
						>
						<span class="flex shrink-0 flex-col items-end leading-none">
							<span
								class="font-display text-[9cqw] font-black tabular-nums {foil
									? 'text-zinc-900'
									: 'text-white'}">{card.stat.value}</span
							>
							<span
								class="mt-[0.8cqw] font-display text-[3.2cqw] font-bold tracking-wider uppercase {foil
									? 'text-zinc-600'
									: 'text-zinc-400'}">{card.stat.label}</span
							>
						</span>
					</div>
					<span
						class="mt-auto line-clamp-2 text-[5cqw] leading-tight italic {foil
							? 'text-zinc-700'
							: 'text-zinc-300'}">{card.tagline}</span
					>
					<!-- Set line along the foot, like the edition and number on a trading card. -->
					<div
						class="flex items-center justify-between gap-[2cqw] border-t pt-[1.5cqw] whitespace-nowrap font-display text-[3.4cqw] font-bold tracking-[0.2em] uppercase {foil
							? 'border-zinc-400 text-zinc-600'
							: 'border-white/10 text-zinc-500'}"
					>
						<span class="truncate">Wrapped {year}</span>
						{#if foil}<span class="shrink-0 text-zinc-800">★ 1/1</span>{/if}
					</div>
				</div>
				{#if foil}
					{@render shine()}
				{/if}
			{/if}
		</div>
	</div>
	</div>
</button>

<!-- The holographic layers over a silver face: rainbow bands, sparkle and glare. -->
{#snippet shine()}
	<div class="holo pointer-events-none absolute inset-0" aria-hidden="true"></div>
	<div class="sparkle pointer-events-none absolute inset-0" aria-hidden="true"></div>
	<div class="glare pointer-events-none absolute inset-0" aria-hidden="true"></div>
{/snippet}

<style>
	.card-scene {
		perspective: 1200px;
	}
	.card-inner {
		transform-style: preserve-3d;
		transition: transform 900ms cubic-bezier(0.2, 0.8, 0.2, 1);
		transform: rotateY(0deg) rotateZ(var(--tilt, 0deg));
	}
	.card-inner.flipped {
		transform: rotateY(180deg) rotateZ(0deg);
	}
	/* A foil card leans toward the pointer; separate from the slower flip. */
	.lean {
		transform-style: preserve-3d;
		transform: rotateY(var(--lean-x, 0deg)) rotateX(var(--lean-y, 0deg));
		transition: transform 160ms ease-out;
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
	/* Brushed silver: a metallic gradient that shifts with the pointer, under a
	   fine diagonal grain. */
	.silver {
		background-color: #d4d4d8;
		background-image:
			repeating-linear-gradient(
				45deg,
				rgba(255, 255, 255, 0.12) 0 1px,
				rgba(0, 0, 0, 0.05) 1px 2px,
				transparent 2px 4px
			),
			linear-gradient(
				125deg,
				#a1a1aa 0%,
				#f4f4f5 22%,
				#c4c4cc 40%,
				#fafafa 55%,
				#a1a1aa 75%,
				#e4e4e7 100%
			);
		background-size:
			auto,
			220% 220%;
		background-position:
			0 0,
			var(--mx) var(--my);
		box-shadow: 0 0 50px rgba(228, 228, 231, 0.35);
	}
	/* Rainbow bands that slide across the card as it moves. */
	.holo {
		background-image: repeating-linear-gradient(
			115deg,
			#f472b6 0%,
			#fcd34d 4%,
			#6ee7b7 8%,
			#7dd3fc 12%,
			#a78bfa 16%,
			#f472b6 20%
		);
		background-size: 300% 300%;
		background-position: var(--mx) var(--my);
		mix-blend-mode: multiply;
		opacity: 0.85;
		mask-image: radial-gradient(
			farthest-corner circle at var(--mx) var(--my),
			black 10%,
			rgba(0, 0, 0, 0.35) 45%,
			rgba(0, 0, 0, 0.15) 100%
		);
	}
	/* Glitter: a fine dot grid that catches the light near the pointer. */
	.sparkle {
		background-image:
			radial-gradient(circle, rgba(255, 255, 255, 0.9) 0 0.6px, transparent 1.2px),
			radial-gradient(circle, rgba(255, 255, 255, 0.6) 0 0.5px, transparent 1px);
		background-size:
			9px 9px,
			13px 13px;
		background-position:
			0 0,
			4px 6px;
		mix-blend-mode: overlay;
		mask-image: radial-gradient(circle at var(--mx) var(--my), black, transparent 45%);
	}
	.glare {
		background: radial-gradient(
			circle at var(--mx) var(--my),
			rgba(255, 255, 255, 0.55),
			transparent 45%
		);
		mix-blend-mode: soft-light;
	}
	@media (prefers-reduced-motion: reduce) {
		.card-inner,
		.lean {
			transition: none;
		}
	}
</style>
