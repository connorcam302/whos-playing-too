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
		// Set for a foil card: the metric the player ranked first for.
		foilLabel?: string | null;
		flipped: boolean;
		// Resting tilt of the face-down card, in degrees.
		tilt?: number;
		onflip: () => void;
	};

	let {
		card,
		hero,
		player,
		year,
		label,
		foilLabel = null,
		flipped,
		tilt = 0,
		onflip
	}: Props = $props();

	let heroSlug = $derived(getHeroSlug(hero?.img));
	let foil = $derived(foilLabel !== null);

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
</script>

<!-- Every size inside the card is in container units, so it scales with its width. -->
<button
	type="button"
	class="card-scene @container block aspect-[5/7] w-full outline-none focus-visible:ring-4 focus-visible:ring-[var(--accent)]"
	aria-pressed={flipped}
	aria-label={flipped ? `${label}: ${card.name}` : `Flip card: ${label}`}
	onpointermove={track}
	onpointerleave={() => (pointer = { x: 50, y: 50 })}
	style:--mx="{pointer.x}%"
	style:--my="{pointer.y}%"
	style:--tilt="{tilt}deg"
	onclick={(event) => {
		event.stopPropagation();
		onflip();
	}}
>
	<div class="card-inner relative h-full w-full" class:flipped>
		<!-- Back -->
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
		<!-- Front -->
		<div
			class="card-face card-front absolute inset-0 flex flex-col overflow-hidden rounded-[6cqw] border-2 text-left {foil
				? 'foil-edge border-transparent'
				: 'border-[var(--accent)] bg-zinc-950'}"
		>
			<div class="art relative h-[56%] shrink-0 overflow-hidden">
				<div class="absolute inset-0 bg-[radial-gradient(circle_at_50%_70%,var(--accent),transparent_70%)] opacity-40"></div>
				<!-- The animated render only mounts face up: video ignores backface hiding in some browsers. -->
				{#if flipped && heroSlug}
					<div class="absolute top-[-6%] left-1/2 w-[118%] -translate-x-1/2">
						<HeroRender slug={heroSlug} alt={hero?.name ?? ''} class="w-full" />
					</div>
				{:else if flipped && hero}
					<img src={hero.img} alt="" class="h-full w-full object-cover" />
				{/if}
				<div class="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-zinc-950 to-transparent"></div>
				<img
					src={player.image}
					alt=""
					class="absolute bottom-[3cqw] left-[5cqw] w-[16cqw] rounded-[2cqw] ring-2 ring-[var(--accent)]"
				/>
				<span
					class="absolute top-[4cqw] right-[5cqw] font-display text-[4.5cqw] font-black tracking-[0.25em] text-white/80"
					>{year}</span
				>
				<span
					class="absolute top-[4cqw] left-[5cqw] max-w-[70%] truncate rounded-full px-[3cqw] py-[0.8cqw] font-display text-[3.8cqw] font-black tracking-wider uppercase {foil
						? 'foil-chip text-zinc-950'
						: 'bg-black/60 text-zinc-200'}">{foil ? `Foil · #1 ${foilLabel}` : label}</span
				>
			</div>
			<div class="flex min-h-0 flex-1 flex-col gap-[1.5cqw] px-[6cqw] pt-[2cqw] pb-[5cqw]">
				<span
					class="truncate font-display text-[4.5cqw] font-semibold tracking-wide text-zinc-400 uppercase"
					>{player.username}</span
				>
				<span
					class="font-display text-[9cqw] leading-[0.95] font-black text-[var(--accent)] uppercase"
					>{card.name}</span
				>
				<span class="mt-auto line-clamp-2 text-[5cqw] leading-tight text-zinc-300 italic"
					>{card.tagline}</span
				>
			</div>
			{#if foil}
				<div class="foil pointer-events-none absolute inset-0 rounded-[6cqw]" aria-hidden="true"></div>
				<div class="glare pointer-events-none absolute inset-0 rounded-[6cqw]" aria-hidden="true"></div>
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
		transform: rotateY(0deg) rotateZ(var(--tilt, 0deg));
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
	/* Foil: a holographic edge, rainbow bands that show only around the
	   pointer (or the phone's tilt), and a soft glare. Kept faint so the art
	   and text stay readable. */
	.foil-edge {
		background:
			linear-gradient(#09090b, #09090b) padding-box,
			linear-gradient(
					120deg,
					#f0abfc,
					#fde68a,
					#86efac,
					#7dd3fc,
					#c4b5fd,
					#f0abfc
				)
				border-box;
		background-size:
			100% 100%,
			300% 300%;
		background-position:
			0 0,
			var(--mx) var(--my);
	}
	.foil-chip {
		background-image: linear-gradient(90deg, #f0abfc, #fde68a, #86efac, #7dd3fc, #c4b5fd);
	}
	.foil {
		background: repeating-linear-gradient(
			115deg,
			#f0abfc 0%,
			#fde68a 3%,
			#86efac 6%,
			#7dd3fc 9%,
			#c4b5fd 12%,
			#f0abfc 15%
		);
		background-size: 300% 300%;
		background-position: var(--mx) var(--my);
		mix-blend-mode: color-dodge;
		opacity: 0.22;
		mask-image: radial-gradient(circle at var(--mx) var(--my), black, transparent 55%);
		transition: background-position 120ms linear;
	}
	.glare {
		background: radial-gradient(
			circle at var(--mx) var(--my),
			rgba(255, 255, 255, 0.22),
			transparent 40%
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
