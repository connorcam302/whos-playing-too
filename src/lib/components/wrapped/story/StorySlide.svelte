<script lang="ts">
	import type { Snippet } from 'svelte';

	type Props = {
		accent: string;
		kicker: string;
		backdrop?: string | null;
		wide?: boolean;
		background?: Snippet;
		children: Snippet;
	};

	let { accent, kicker, backdrop = null, wide = false, background, children }: Props = $props();
</script>

<div class="story-slide absolute inset-0 overflow-x-hidden overflow-y-auto" style:--accent={accent}>
	<div class="pointer-events-none fixed inset-0" aria-hidden="true">
		{#if backdrop}
			<img
				src={backdrop}
				alt=""
				class="absolute inset-0 h-full w-full scale-110 object-cover opacity-25 blur-2xl"
			/>
		{/if}
		{@render background?.()}
		<div class="glow absolute inset-0"></div>
		<div class="grain absolute inset-0"></div>
	</div>
	<div class="relative z-10 mx-auto flex min-h-full w-full {wide ? 'max-w-6xl' : 'max-w-3xl'} flex-col justify-center gap-5 px-6 pt-24 pb-28 md:px-10">
		<p class="reveal font-display text-xs font-semibold tracking-[0.3em] text-[var(--accent)] uppercase md:text-sm" style="--delay: 0ms">
			{kicker}
		</p>
		{@render children()}
	</div>
</div>

<style>
	.glow {
		background:
			radial-gradient(60% 50% at 80% 10%, color-mix(in srgb, var(--accent) 38%, transparent), transparent 70%),
			radial-gradient(50% 45% at 10% 95%, color-mix(in srgb, var(--accent) 22%, transparent), transparent 70%),
			linear-gradient(180deg, rgba(11, 13, 17, 0.35), rgba(11, 13, 17, 0.9));
	}
	.grain {
		opacity: 0.18;
		background-image: repeating-linear-gradient(
				45deg,
				rgba(255, 255, 255, 0.04) 0 1px,
				transparent 1px 14px
			),
			repeating-linear-gradient(-45deg, rgba(255, 255, 255, 0.04) 0 1px, transparent 1px 14px);
	}
	:global(.story-slide .reveal) {
		animation: story-reveal 650ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
		animation-delay: var(--delay, 0ms);
	}
	@keyframes story-reveal {
		from {
			opacity: 0;
			transform: translateY(18px);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		:global(.story-slide .reveal) {
			animation: none;
		}
	}
</style>
