<script lang="ts">
	import type { WrappedAward } from '$lib/wrapped';

	// A face-down award: tap to reveal the winner. Face up, it links to the
	// award's match or the winner's profile.
	type Props = {
		award: WrappedAward;
		revealed: boolean;
		onreveal: () => void;
	};

	let { award, revealed, onreveal }: Props = $props();

	let href = $derived(award.matchId ? `/match/${award.matchId}` : `/player/${award.player.id}`);
	let tone = $derived(
		award.tone === 'highlight'
			? 'border-amber-400/60'
			: award.tone === 'notorious'
				? 'border-rose-400/50'
				: 'border-white/20'
	);
</script>

<div class="award-scene relative h-36 md:h-40">
	<div class="award-inner relative h-full w-full" class:revealed>
		<button
			type="button"
			class="award-face absolute inset-0 flex flex-col items-start justify-between rounded-2xl border-2 bg-[#120d1c] p-3 text-left {tone}"
			onclick={(event) => {
				event.stopPropagation();
				onreveal();
			}}
			aria-label="Reveal: {award.title}"
			tabindex={revealed ? -1 : 0}
		>
			<span class="font-display text-[10px] font-semibold tracking-[0.25em] text-zinc-500 uppercase">Award</span>
			<span class="font-display text-lg leading-tight font-black uppercase">{award.title}</span>
			<span class="text-xs text-zinc-400">{award.description}</span>
		</button>
		<a
			{href}
			class="award-face award-front absolute inset-0 flex flex-col justify-between gap-2 overflow-hidden rounded-2xl border-2 bg-zinc-950 p-3 {tone}"
			tabindex={revealed ? 0 : -1}
			aria-hidden={!revealed}
		>
			{#if award.hero}
				<img src={award.hero.img} alt="" class="absolute inset-0 h-full w-full object-cover opacity-25" />
			{/if}
			<span class="relative font-display text-xs font-bold tracking-wide text-zinc-300 uppercase">{award.title}</span>
			<span class="relative flex items-center gap-2">
				<img src={award.player.image} alt="" class="h-9 w-9 rounded-lg ring-2 ring-[var(--accent)]" />
				<span class="min-w-0">
					<span class="block truncate font-display text-base font-black">{award.player.username}</span>
					{#if award.detail}<span class="block truncate text-[11px] text-zinc-400">{award.detail}</span>{/if}
				</span>
			</span>
			<span class="relative font-display text-2xl font-black text-[var(--accent)] tabular-nums">{award.value}</span>
		</a>
	</div>
</div>

<style>
	.award-scene {
		perspective: 1000px;
	}
	.award-inner {
		transform-style: preserve-3d;
		transition: transform 700ms cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	.award-inner.revealed {
		transform: rotateY(180deg);
	}
	.award-face {
		backface-visibility: hidden;
		-webkit-backface-visibility: hidden;
	}
	.award-front {
		transform: rotateY(180deg);
	}
	@media (prefers-reduced-motion: reduce) {
		.award-inner {
			transition: none;
		}
	}
</style>
