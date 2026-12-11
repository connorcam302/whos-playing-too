<script lang="ts">
	import { prefersReducedMotion } from './motion';

	type Props = {
		count?: number;
		// Re-trigger the burst by changing this value.
		trigger?: unknown;
	};

	let { count = 28, trigger = 0 }: Props = $props();

	// Deterministic pseudo-random spread so server and client markup agree.
	const spread = (index: number, salt: number) => {
		const value = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
		return value - Math.floor(value);
	};

	let particles = $derived(
		Array.from({ length: count }, (_value, index) => {
			const angle = spread(index, 1) * Math.PI * 2;
			const distance = 120 + spread(index, 2) * 260;
			return {
				dx: Math.cos(angle) * distance,
				dy: Math.sin(angle) * distance * 0.7 - 80,
				size: 3 + spread(index, 3) * 6,
				delay: spread(index, 4) * 220,
				duration: 900 + spread(index, 5) * 900
			};
		})
	);
</script>

{#if !$prefersReducedMotion}
	{#key trigger}
		<span class="pointer-events-none absolute inset-0 block overflow-visible" aria-hidden="true">
			{#each particles as particle}
				<span
					class="spark"
					style:--dx="{particle.dx}px"
					style:--dy="{particle.dy}px"
					style:--size="{particle.size}px"
					style:--delay="{particle.delay}ms"
					style:--duration="{particle.duration}ms"
				></span>
			{/each}
		</span>
	{/key}
{/if}

<style>
	.spark {
		position: absolute;
		left: 50%;
		top: 50%;
		width: var(--size);
		height: var(--size);
		border-radius: 9999px;
		background: var(--accent);
		box-shadow:
			0 0 8px var(--accent),
			0 0 18px color-mix(in srgb, var(--accent) 60%, transparent);
		opacity: 0;
		animation: spark var(--duration) cubic-bezier(0.15, 0.7, 0.3, 1) var(--delay) forwards;
	}
	@keyframes spark {
		0% {
			opacity: 1;
			transform: translate(-50%, -50%) scale(1);
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(0.3);
		}
	}
</style>
