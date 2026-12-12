<script lang="ts">
	import ArrowUpRight from 'lucide-svelte/icons/arrow-up-right';
	import { getHeroIcon, getHeroSlug } from '$lib/hero-assets';
	import type { WrappedGroupSide } from '$lib/wrapped-group-story';

	// The group's side of a match: result, when and how long, and each tracked
	// player with their hero and KDA. Links to the match.
	type Props = {
		side: WrappedGroupSide;
		label: string;
		class?: string;
		style?: string;
	};

	let { side, label, class: className = '', style = '' }: Props = $props();

	const iconOf = (img: string) => {
		const slug = getHeroSlug(img);
		return slug ? getHeroIcon(slug) : img;
	};
	let when = $derived(
		new Date(side.startTime * 1000).toLocaleString('en-GB', {
			weekday: 'short',
			day: 'numeric',
			month: 'short',
			hour: '2-digit',
			minute: '2-digit',
			timeZone: 'Europe/London'
		})
	);
	let minutes = $derived(
		`${Math.floor(side.duration / 60)}:${String(side.duration % 60).padStart(2, '0')}`
	);
</script>

<a
	href="/match/{side.matchId}"
	class="flex min-w-0 flex-col gap-2 rounded-2xl border border-white/10 bg-black/50 p-3 backdrop-blur transition-colors hover:border-[var(--accent)] {className}"
	{style}
>
	<div class="flex items-center justify-between gap-2">
		<span class="font-display text-[10px] font-bold tracking-widest text-zinc-300 uppercase">{label}</span>
		<span
			class="rounded px-1.5 py-0.5 text-[11px] font-bold {side.won
				? 'bg-green-500/25 text-green-300'
				: 'bg-red-500/25 text-red-300'}">{side.won ? 'Won' : 'Lost'}</span
		>
	</div>
	<p class="text-xs text-zinc-400">{when} · {minutes}</p>
	<ul class="flex flex-col gap-1">
		{#each side.players as entry (entry.player.id)}
			<li class="grid grid-cols-[1.5rem_minmax(0,1fr)_1.75rem_4.5rem] items-center gap-2 text-sm">
				<img src={entry.player.image} alt="" class="h-6 w-6 rounded" />
				<span class="truncate">{entry.player.username}</span>
				<img src={iconOf(entry.hero.img)} alt={entry.hero.name} title={entry.hero.name} class="h-7 w-7 rounded" />
				<span class="text-right text-xs tabular-nums text-zinc-400">
					{entry.kills}/{entry.deaths}/{entry.assists}
				</span>
			</li>
		{/each}
	</ul>
	<span class="flex items-center justify-end gap-1 text-xs text-[var(--accent)]">
		Open match <ArrowUpRight class="h-3.5 w-3.5" />
	</span>
</a>
