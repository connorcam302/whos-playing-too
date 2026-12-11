<script lang="ts">
	import type { WrappedPlayer } from '$lib/wrapped';

	type Props = {
		year: number;
		players: WrappedPlayer[];
		currentPlayerId: number | null;
	};

	let { year, players, currentPlayerId }: Props = $props();

	let sorted = $derived(
		players
			.slice()
			.sort(
				(a, b) =>
					Number(b.player.id === currentPlayerId) - Number(a.player.id === currentPlayerId) ||
					a.player.username.localeCompare(b.player.username)
			)
	);
</script>

<ul class="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
	{#each sorted as entry, position (entry.player.id)}
		<li>
			<a
				href="/wrapped/{year}/{entry.player.id}"
				class="deck-card group relative flex aspect-[5/7] flex-col items-center justify-between rounded-md border p-2 outline-none focus-visible:ring-2 focus-visible:ring-ring {entry
					.player.id === currentPlayerId
					? 'border-primary'
					: 'border-zinc-700 hover:border-zinc-500'}"
				style:--tilt="{((position % 5) - 2) * 1.2}deg"
				aria-label="Play {entry.player.username}'s Wrapped"
			>
				<span class="text-[9px] tracking-[0.25em] text-zinc-500 uppercase">{year}</span>
				<img
					src={entry.player.image}
					alt=""
					class="h-10 w-10 rounded-md ring-1 ring-zinc-700 transition-transform group-hover:scale-110"
				/>
				<span class="w-full truncate text-center text-xs font-semibold text-zinc-200"
					>{entry.player.username}</span
				>
				{#if entry.player.id === currentPlayerId}
					<span
						class="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full bg-primary px-2 text-[10px] font-bold text-primary-foreground"
						>You</span
					>
				{/if}
			</a>
		</li>
	{/each}
</ul>

<style>
	.deck-card {
		background-color: #18181b;
		background-image:
			repeating-linear-gradient(45deg, rgba(255, 255, 255, 0.04) 0 1px, transparent 1px 9px),
			repeating-linear-gradient(-45deg, rgba(255, 255, 255, 0.04) 0 1px, transparent 1px 9px);
		transform: rotate(var(--tilt));
		transition: transform 200ms ease;
	}
	.deck-card:hover,
	.deck-card:focus-visible {
		transform: rotate(0deg) translateY(-4px);
	}
	@media (prefers-reduced-motion: reduce) {
		.deck-card,
		.deck-card:hover {
			transform: none;
			transition: none;
		}
	}
</style>
