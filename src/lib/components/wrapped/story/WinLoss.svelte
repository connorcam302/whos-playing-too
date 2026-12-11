<script lang="ts">
	// One tooltip line: games, wins and losses, and the win rate.
	type Props = { games: number; wins: number };

	let { games, wins }: Props = $props();
</script>

{#if games === 0}
	<p class="text-zinc-400">No games</p>
{:else}
	<p class="tabular-nums">
		{games}
		{games === 1 ? 'game' : 'games'} ·
		<span class="text-green-400">{wins}W</span>
		<span class="text-red-400">{games - wins}L</span>
		<span class="text-zinc-400">· {Math.round((wins / games) * 1000) / 10}%</span>
	</p>
{/if}
