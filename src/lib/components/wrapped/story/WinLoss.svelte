<script lang="ts">
	// One tooltip line: games, wins and losses, and the win rate. Losses default
	// to games minus wins; the group passes them because a match with tracked
	// players on both teams is one game with a win and a loss.
	type Props = { games: number; wins: number; losses?: number };

	let { games, wins, losses }: Props = $props();

	let lost = $derived(losses ?? games - wins);
</script>

{#if games === 0}
	<p class="text-zinc-400">No games</p>
{:else}
	<p class="tabular-nums">
		{games}
		{games === 1 ? 'game' : 'games'} ·
		<span class="text-green-400">{wins}W</span>
		<span class="text-red-400">{lost}L</span>
		<span class="text-zinc-400">· {Math.round((wins / Math.max(1, wins + lost)) * 1000) / 10}%</span>
	</p>
{/if}
