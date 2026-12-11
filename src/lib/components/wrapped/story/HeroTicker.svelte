<script lang="ts">
	type Props = {
		heroes: { id: number; img: string }[];
	};

	let { heroes }: Props = $props();

	let rows = $derived(
		heroes.length === 0
			? []
			: [0, 1, 2].map((row) => {
					const slice = heroes.filter((_hero, index) => index % 3 === row);
					const list = slice.length > 0 ? slice : heroes;
					// Repeat until each row is wide enough to loop seamlessly.
					const repeated = Array.from(
						{ length: Math.max(2, Math.ceil(16 / list.length)) },
						() => list
					).flat();
					return [...repeated, ...repeated];
				})
	);
</script>

<div class="ticker pointer-events-none absolute inset-0 flex flex-col justify-center gap-3 overflow-hidden" aria-hidden="true">
	{#each rows as row, rowIndex}
		<div class="track flex w-max gap-3" class:reverse={rowIndex % 2 === 1} style:--speed="{70 + rowIndex * 15}s">
			{#each row as hero, index (`${rowIndex}-${index}`)}
				<img src={hero.img} alt="" class="h-20 w-36 shrink-0 rounded-lg object-cover md:h-28 md:w-48" />
			{/each}
		</div>
	{/each}
</div>

<style>
	.ticker {
		opacity: 0.22;
		transform: rotate(-6deg) scale(1.15);
		mask-image: radial-gradient(70% 60% at 50% 50%, black 30%, transparent 100%);
	}
	.track {
		animation: scroll var(--speed) linear infinite;
	}
	.track.reverse {
		animation-direction: reverse;
	}
	@keyframes scroll {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(-50%);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.track {
			animation: none;
		}
	}
</style>
