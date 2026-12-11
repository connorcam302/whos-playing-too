<script lang="ts">
	import ArrowUpRight from 'lucide-svelte/icons/arrow-up-right';
	import { getRoleName } from '$lib/functions';
	import { getHeroCrop, getHeroSlug } from '$lib/hero-assets';
	import type { WrappedStoryGame } from '$lib/wrapped-story';

	// A match as a ticket: hero art, result, date, KDA and economy, and the
	// tracked teammates in the game. The whole ticket links to the match.
	type Props = {
		game: WrappedStoryGame;
		label: string;
		class?: string;
		style?: string;
	};

	let { game, label, class: className = '', style = '' }: Props = $props();

	let slug = $derived(getHeroSlug(game.hero.img));
	let when = $derived(
		new Date(game.startTime * 1000).toLocaleString('en-GB', {
			weekday: 'short',
			day: 'numeric',
			month: 'short',
			hour: '2-digit',
			minute: '2-digit',
			timeZone: 'Europe/London'
		})
	);
	let minutes = $derived(
		`${Math.floor(game.duration / 60)}:${String(game.duration % 60).padStart(2, '0')}`
	);
</script>

<a
	href="/match/{game.matchId}"
	class="ticket group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-black/50 backdrop-blur transition-colors hover:border-[var(--accent)] {className}"
	{style}
>
	<div class="relative h-24 shrink-0 overflow-hidden">
		<img
			src={slug ? getHeroCrop(slug) : game.hero.img}
			alt=""
			class="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
		/>
		<div class="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent"></div>
		<span
			class="absolute top-2 left-3 rounded-full bg-black/60 px-2 py-0.5 font-display text-[10px] font-bold tracking-widest text-zinc-200 uppercase"
			>{label}</span
		>
		<span
			class="absolute top-2 right-3 rounded px-1.5 py-0.5 text-[11px] font-bold {game.won
				? 'bg-green-500/25 text-green-300'
				: 'bg-red-500/25 text-red-300'}">{game.won ? 'Won' : 'Lost'}</span
		>
		<span class="absolute bottom-2 left-3 font-display text-lg leading-none font-black"
			>{game.hero.name}</span
		>
	</div>
	<div class="flex flex-col gap-2 p-3">
		<p class="text-xs text-zinc-400">
			{when} · {minutes} · {getRoleName(game.role) ?? 'Any position'}
		</p>
		<dl class="grid grid-cols-3 gap-2 text-center">
			<div>
				<dt class="text-[10px] text-zinc-500 uppercase">KDA</dt>
				<dd class="font-display text-sm font-bold tabular-nums">
					{game.kills}/{game.deaths}/{game.assists}
				</dd>
			</div>
			<div>
				<dt class="text-[10px] text-zinc-500 uppercase">Impact</dt>
				<dd class="font-display text-sm font-bold tabular-nums">{game.impact}</dd>
			</div>
			<div>
				<dt class="text-[10px] text-zinc-500 uppercase">GPM</dt>
				<dd class="font-display text-sm font-bold tabular-nums">{game.gpm ?? '—'}</dd>
			</div>
		</dl>
		<div class="flex items-center justify-between gap-2 border-t border-white/10 pt-2 text-xs">
			{#if game.with.length > 0}
				<span class="flex min-w-0 items-center gap-1.5 text-zinc-400">
					<span class="flex -space-x-1.5">
						{#each game.with.slice(0, 4) as mate (mate.id)}
							<img src={mate.image} alt={mate.username} title={mate.username} class="h-5 w-5 rounded ring-2 ring-black" />
						{/each}
					</span>
					<span class="truncate">with {game.with.map((mate) => mate.username).join(', ')}</span>
				</span>
			{:else}
				<span class="text-zinc-500">No tracked teammates</span>
			{/if}
			<ArrowUpRight class="h-4 w-4 shrink-0 text-[var(--accent)]" />
		</div>
	</div>
</a>
