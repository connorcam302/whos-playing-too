<script lang="ts">
	import { getRoleName } from '$lib/functions';
	import type { WrappedGame } from '$lib/wrapped';

	type Props = {
		label: string;
		game: WrappedGame;
		showPlayer?: boolean;
	};

	let { label, game, showPlayer = false }: Props = $props();

	const date = (timestamp: number) =>
		new Date(timestamp * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
	const duration = (seconds: number) =>
		`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
</script>

<a
	href="/match/{game.matchId}"
	class="flex flex-col gap-2 rounded-md border border-zinc-800 bg-zinc-950/40 p-3 outline-none transition-colors hover:border-zinc-600 focus-visible:ring-2 focus-visible:ring-ring"
>
	<span class="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
	<div class="flex items-center gap-3">
		<img
			src={game.hero.img}
			alt={game.hero.name}
			class="h-12 w-20 shrink-0 rounded-sm object-cover ring-1 ring-zinc-800"
		/>
		<div class="flex min-w-0 flex-col">
			<span class="truncate text-sm font-semibold text-foreground">
				{showPlayer ? `${game.player.username} · ` : ''}{game.hero.name}
			</span>
			<span class="text-xs text-muted-foreground">
				{getRoleName(game.role) ?? 'Unknown role'} · {date(game.startTime)} · {duration(game.duration)}
			</span>
		</div>
	</div>
	<div class="flex items-center justify-between text-sm tabular-nums">
		<span class="text-zinc-300">{game.kills}/{game.deaths}/{game.assists}</span>
		<span class="text-zinc-300">{game.impact} impact</span>
		<span
			class="rounded-sm px-1.5 py-0.5 text-xs font-semibold {game.won
				? 'bg-green-500/20 text-green-400'
				: 'bg-red-500/20 text-red-400'}">{game.won ? 'Won' : 'Lost'}</span
		>
	</div>
</a>
