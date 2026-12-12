<script lang="ts">
	import { onMount, untrack, type Snippet } from 'svelte';
	import { page } from '$app/state';
	import { replaceState } from '$app/navigation';
	import Check from 'lucide-svelte/icons/check';
	import Download from 'lucide-svelte/icons/download';
	import Link from 'lucide-svelte/icons/link';
	import RotateCcw from 'lucide-svelte/icons/rotate-ccw';
	import Share2 from 'lucide-svelte/icons/share-2';
	import { currentPlayer } from '$lib/current-player';
	import { getRoleIcon, getRoleName } from '$lib/functions';
	import { getHeroRender, getHeroSlug } from '$lib/hero-assets';
	import { heroColours } from '$lib/data/heroColours';
	import { GROUP_HERO_GAMES, type WrappedGroupStory } from '$lib/wrapped-group-story';
	import { formatDayMonth, monthNames } from '../format';
	import StoryDeck from './StoryDeck.svelte';
	import StorySlide from './StorySlide.svelte';
	import CountUp from './CountUp.svelte';
	import HeroRender from './HeroRender.svelte';
	import HeroMosaic from './HeroMosaic.svelte';
	import HeroTicker from './HeroTicker.svelte';
	import YearHeatmap from './YearHeatmap.svelte';
	import Sparks from './Sparks.svelte';
	import GameTicket from './GameTicket.svelte';
	import HoverTip from './HoverTip.svelte';
	import WinLoss from './WinLoss.svelte';
	import SideCard from './SideCard.svelte';
	import AwardFlip from './AwardFlip.svelte';

	type Props = {
		story: WrappedGroupStory;
		heroes: { id: number; name: string; img: string }[];
	};

	let { story, heroes }: Props = $props();

	const accents = {
		sky: '#0ea5e9',
		amber: '#f59e0b',
		cornflower: '#6495ed',
		cyan: '#66d9ef',
		purple: '#a855f7',
		rose: '#fb7185'
	};
	const weekdayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
	const stackNames = ['Solo', 'Duo', 'Trio', '4-stack', '5-stack'];

	const heroAccent = (img: string | null | undefined, fallback: string) =>
		heroColours[getHeroSlug(img) ?? ''] ?? fallback;
	const slugOf = (img: string | null | undefined) => getHeroSlug(img);
	const shortDate = (timestamp: number) => formatDayMonth(timestamp);
	const dayDate = (day: number) =>
		new Date(Date.UTC(story.year, 0, 1 + day)).toLocaleDateString('en-GB', {
			weekday: 'long',
			day: 'numeric',
			month: 'long',
			timeZone: 'UTC'
		});
	const signed = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : '±'}${Math.abs(value)}`;
	const compact = (value: number) =>
		value >= 1_000_000
			? `${Math.round(value / 100_000) / 10}m`
			: value >= 10_000
				? `${Math.round(value / 1000)}k`
				: value.toLocaleString('en-GB');
	const hourLabel = (hour: number) =>
		`${String(hour).padStart(2, '0')}:00–${String((hour + 1) % 24).padStart(2, '0')}:00`;
	const winRateOf = (count: { wins: number; losses: number }) =>
		count.wins + count.losses > 0 ? Math.round((count.wins / (count.wins + count.losses)) * 1000) / 10 : 0;

	let index = $state(0);
	let copied = $state(false);
	let revealed = $state<boolean[]>([]);
	let revealCount = $state(0);

	let totals = $derived(story.totals);
	let previous = $derived(story.previousTotals);
	let previousLabel = $derived(
		story.isComplete ? `${story.year - 1}` : `this point in ${story.year - 1}`
	);
	let byPicks = $derived(story.heroPool.slice().sort((a, b) => b.games - a.games));
	let topHero = $derived(byPicks[0] ?? null);
	let poolById = $derived(new Map(story.heroPool.map((hero) => [hero.id, hero])));
	let peakWeekday = $derived(
		story.weekdays.reduce((best, count, day) => (count.games > story.weekdays[best].games ? day : best), 0)
	);
	let bestWeekday = $derived(
		story.weekdays
			.map((count, day) => ({ day, ...count, winRate: winRateOf(count) }))
			.filter((entry) => entry.wins + entry.losses >= 20)
			.sort((a, b) => b.winRate - a.winRate)[0] ?? null
	);
	let maxWeekday = $derived(Math.max(1, ...story.weekdays.map((count) => count.games)));
	let maxHourly = $derived(Math.max(1, ...story.hourly.map((count) => count.games)));
	let maxRoster = $derived(Math.max(1, ...story.roster.map((entry) => entry.games)));
	let maxRole = $derived(Math.max(1, ...story.roles.map((role) => role.games)));
	let elapsedDays = $derived(
		Math.min(
			story.daily.length,
			Math.max(1, Math.ceil((story.dataThrough * 1000 - Date.UTC(story.year, 0, 1)) / 86400000))
		)
	);
	let busiestMonth = $derived.by(() => {
		const months = Array(12).fill(0) as number[];
		story.daily.forEach((count, day) => {
			months[new Date(Date.UTC(story.year, 0, 1 + day)).getUTCMonth()] += count.games;
		});
		const peak = Math.max(...months);
		return peak > 0 ? { month: months.indexOf(peak), games: peak } : null;
	});
	let stackTogether = $derived(story.stackSizes.slice(1).filter((size) => size.games >= 10));
	let bestStackSize = $derived(
		story.stackSizes
			.map((size, position) => ({ ...size, position }))
			.filter((size) => size.games >= 10)
			.sort((a, b) => b.winRate - a.winRate)[0] ?? null
	);
	let awardsShown = $derived(story.awards.slice(0, 9));

	// The group summary card; the version busts caches when new games arrive.
	let summaryUrl = $derived(`/wrapped/${story.year}/group/summary.png?v=${story.dataThrough}`);
	let summaryLoaded = $state(false);
	let canShareFiles = $state(false);

	onMount(() => {
		try {
			canShareFiles =
				typeof navigator.canShare === 'function' &&
				navigator.canShare({ files: [new File([''], 'card.png', { type: 'image/png' })] });
		} catch {
			canShareFiles = false;
		}
	});

	const shareCard = async () => {
		try {
			const blob = await (await fetch(summaryUrl)).blob();
			const file = new File([blob], `wrapped-${story.year}-group.png`, { type: 'image/png' });
			await navigator.share({ files: [file], title: `whos-playing Wrapped ${story.year}` });
		} catch {
			// Cancelled or not allowed: the Download button still works.
		}
	};

	const copyLink = async () => {
		try {
			const url = new URL(page.url);
			url.searchParams.delete('slide');
			url.hash = '';
			await navigator.clipboard.writeText(url.href);
			copied = true;
			setTimeout(() => (copied = false), 2000);
		} catch {
			copied = false;
		}
	};

	const reveal = (position: number) => {
		if (revealed[position]) return;
		revealed[position] = true;
		revealCount += 1;
	};
	const revealAll = () => {
		awardsShown.forEach((_award, position) => reveal(position));
	};

	type SlideDefinition = {
		id: string;
		accent: string;
		kicker: string;
		label: string;
		backdrop?: string | null;
		wide?: boolean;
		posters?: (string | null)[];
		background?: Snippet;
		content: Snippet;
	};

	let slides = $derived(
		[
			{
				id: 'intro',
				accent: accents.sky,
				kicker: `Wrapped ${story.year}`,
				label: `The group's ${story.year}`,
				background: introBackground,
				wide: Boolean(topHero),
				posters: [slugOf(topHero?.img)],
				content: intro
			},
			{
				id: 'numbers',
				accent: accents.amber,
				kicker: 'By the numbers',
				label: `${totals.games} games together`,
				wide: true,
				content: numbers
			},
			{
				id: 'first-game',
				accent: heroAccent(story.firstGame.players[0]?.hero.img, accents.cornflower),
				kicker: 'Where it began',
				label: `The first game was on ${shortDate(story.firstGame.startTime)}`,
				backdrop: story.firstGame.players[0]?.hero.img,
				wide: true,
				content: firstGame
			},
			{
				id: 'calendar',
				accent: accents.amber,
				kicker: 'Our season',
				label: `Dota on ${story.activeDays} days`,
				content: calendar
			},
			{
				id: 'week',
				accent: accents.cyan,
				kicker: 'Dota night',
				label: `${weekdayNames[peakWeekday]} is Dota night`,
				content: week
			},
			{
				id: 'roster',
				accent: accents.sky,
				kicker: 'The roster',
				label: `${totals.activePlayers} players`,
				content: roster
			},
			topHero && {
				id: 'heroes',
				accent: heroAccent(topHero.img, accents.purple),
				kicker: 'Our heroes',
				label: `The most picked hero was ${topHero.name}`,
				wide: true,
				posters: [slugOf(topHero.img)],
				content: heroesSlide
			},
			story.bestHero && {
				id: 'weapon',
				accent: heroAccent(story.bestHero.img, accents.cornflower),
				kicker: 'Weapon and curse',
				label: `Our best hero was ${story.bestHero.name}`,
				wide: true,
				posters: [slugOf(story.bestHero.img), slugOf(story.worstHero?.img)],
				content: weapon
			},
			{
				id: 'positions',
				accent: accents.cyan,
				kicker: 'Positions',
				label: 'Picks and win rates by position',
				content: positions
			},
			{
				id: 'stacks',
				accent: accents.purple,
				kicker: 'Better together?',
				label: 'How the group queued',
				wide: true,
				content: stacks
			},
			story.civilWars.games > 0 && {
				id: 'civil-war',
				accent: accents.rose,
				kicker: 'Civil war',
				label: `${story.civilWars.games} games against each other`,
				wide: true,
				content: civilWar
			},
			story.bestGame && {
				id: 'best-game',
				accent: heroAccent(story.bestGame.hero.img, accents.amber),
				kicker: 'Game of the year',
				label: `Game of the year: ${story.bestGame.player.username}, ${story.bestGame.impact} impact`,
				backdrop: story.bestGame.hero.img,
				wide: true,
				posters: [slugOf(story.bestGame.hero.img)],
				content: bestGame
			},
			awardsShown.length > 0 && {
				id: 'awards',
				accent: accents.amber,
				kicker: 'The awards',
				label: 'Tap each card to reveal the winner',
				wide: true,
				content: awards
			},
			{
				id: 'roll-call',
				accent: accents.purple,
				kicker: 'Roll call',
				label: 'Every player’s type',
				wide: true,
				content: rollCall
			},
			{
				id: 'share',
				accent: heroAccent(topHero?.img, accents.purple),
				kicker: 'Share it',
				label: 'The group summary card',
				wide: true,
				content: share
			},
			{
				id: 'outro',
				accent: accents.sky,
				kicker: 'That’s a wrap',
				label: 'Now play your own',
				content: outro
			}
		].filter(Boolean) as SlideDefinition[]
	);

	// Each slide has its own URL (?slide=<id>); the first uses the bare URL.
	const requestedSlide = untrack(() =>
		slides.findIndex((slide) => slide.id === page.url.searchParams.get('slide'))
	);
	if (requestedSlide > 0) index = requestedSlide;

	let current = $derived(slides[Math.min(index, slides.length - 1)]);

	$effect(() => {
		const id = index === 0 ? null : current.id;
		if (page.url.searchParams.get('slide') === id) return;
		const url = new URL(page.url);
		if (id === null) url.searchParams.delete('slide');
		else url.searchParams.set('slide', id);
		try {
			replaceState(url, page.state);
		} catch {
			// The router is not ready during the first render; the next change syncs it.
		}
	});

	$effect(() => {
		for (const slug of slides[index + 1]?.posters ?? []) {
			if (slug) new Image().src = getHeroRender(slug).poster;
		}
	});
</script>

<svelte:head>
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link
		href="https://fonts.googleapis.com/css2?family=Poppins:wght@600;700;800;900&display=swap"
		rel="stylesheet"
	/>
</svelte:head>

{#snippet headline(text: string, delay = 120)}
	<h2
		class="reveal font-display text-5xl leading-[0.95] font-black tracking-tight uppercase md:text-7xl"
		style="--delay: {delay}ms"
	>
		{text}
	</h2>
{/snippet}

{#snippet lead(text: string, delay = 260)}
	<p class="reveal max-w-xl text-lg text-zinc-300 md:text-xl" style="--delay: {delay}ms">{text}</p>
{/snippet}

{#snippet tile(label: string, value: number, note = '', format = compact)}
	<div class="flex flex-col rounded-xl border border-white/10 bg-black/40 px-4 py-3 backdrop-blur">
		<dt class="text-[11px] tracking-wide text-zinc-500 uppercase">{label}</dt>
		<dd class="font-display text-3xl font-black text-[var(--accent)] tabular-nums md:text-4xl">
			<CountUp {value} {format} />
		</dd>
		{#if note}<dd class="text-xs text-zinc-400">{note}</dd>{/if}
	</div>
{/snippet}

{#snippet heroStage(img: string, name: string, size = 'w-[56vw] max-w-[22rem] md:w-full md:max-w-[26rem]')}
	{@const slug = slugOf(img)}
	{#if slug}
		<HeroRender {slug} alt={name} class="reveal mx-auto {size}" />
	{/if}
{/snippet}

{#snippet introBackground()}
	<HeroTicker heroes={byPicks.slice(0, 24)} />
{/snippet}

{#snippet intro()}
	<div class="grid items-center gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-10">
		<div class="order-2 flex flex-col gap-5 md:order-1">
			<div class="reveal flex -space-x-3" style="--delay: 60ms">
				{#each story.roster.slice(0, 8) as entry (entry.player.id)}
					<img src={entry.player.image} alt="" class="h-12 w-12 rounded-xl ring-4 ring-[#0b0d11] md:h-14 md:w-14" />
				{/each}
			</div>
			{@render headline('This was')}
			<h2
				class="reveal -mt-3 font-display text-5xl leading-[0.95] font-black tracking-tight text-[var(--accent)] uppercase md:text-7xl"
				style="--delay: 200ms"
			>
				our {story.year}{story.isComplete ? '.' : ' so far.'}
			</h2>
			{@render lead(
				`${totals.games.toLocaleString('en-GB')} games. ${totals.activePlayers} of us. ${totals.hours.toLocaleString('en-GB')} hours in the lobby.`,
				380
			)}
			<p class="reveal text-sm text-zinc-500" style="--delay: 520ms">Tap, swipe or use the arrow keys.</p>
		</div>
		{#if topHero}
			<div class="order-1 md:order-2">{@render heroStage(topHero.img, topHero.name, 'w-[46vw] max-w-[18rem] md:w-full md:max-w-[26rem]')}</div>
		{/if}
	</div>
{/snippet}

{#snippet numbers()}
	{@render headline('By the numbers')}
	{@render lead(
		`${Math.round((totals.hours / 24) * 10) / 10} days of Dota between us${previous ? `, ${signed(totals.games - previous.games)} games on ${previousLabel}` : ''}.`
	)}
	<dl class="reveal grid grid-cols-2 gap-3 md:grid-cols-4" style="--delay: 380ms">
		{@render tile('Games', totals.games, `${totals.appearances.toLocaleString('en-GB')} appearances`)}
		{@render tile('Hours', totals.hours, `${Math.round((totals.hours / Math.max(1, totals.games)) * 60)} minutes a game`)}
		{@render tile('Kills', story.sums.kills, `${Math.round((story.sums.kills / Math.max(1, totals.hours)) * 10) / 10} an hour`)}
		{@render tile('Deaths', story.sums.deaths, `${compact(story.sums.deaths * 30)}s spent dead (about)`)}
		{@render tile('Assists', story.sums.assists)}
		{@render tile('Gold earned', story.sums.gold)}
		{@render tile('Hero damage', story.sums.heroDamage)}
		{@render tile('Heroes picked', totals.heroesPlayed, `of ${heroes.length || totals.heroesPlayed}`)}
	</dl>
	{#if previous}
		<p class="reveal text-sm text-zinc-400" style="--delay: 500ms">
			Win rate {totals.winRate}% ({signed(Math.round((totals.winRate - previous.winRate) * 10) / 10)} points on {previousLabel}).
		</p>
	{/if}
{/snippet}

{#snippet firstGame()}
	{@render headline(shortDate(story.firstGame.startTime))}
	{@render lead(
		`The group’s first game of ${story.year}: ${story.firstGame.players.map((entry) => entry.player.username).join(', ')}. ${story.firstGame.won ? 'A win to start the year.' : 'A loss. Not the start anyone wanted.'}`
	)}
	<div class="grid gap-3 md:grid-cols-2">
		<SideCard side={story.firstGame} label="Game 1" class="reveal" style="--delay: 380ms" />
		{#if story.lastGame.matchId !== story.firstGame.matchId}
			<SideCard
				side={story.lastGame}
				label="{story.isComplete ? 'Last' : 'Latest'} · game {totals.games.toLocaleString('en-GB')}"
				class="reveal"
				style="--delay: 480ms"
			/>
		{/if}
	</div>
{/snippet}

{#snippet calendar()}
	{@render headline(`${story.activeDays} days of Dota`)}
	{@render lead(
		`Someone was in a game on ${story.activeDays} of ${elapsedDays} days${busiestMonth ? `. ${monthNames[busiestMonth.month]} was the busiest month, with ${busiestMonth.games} games` : ''}.`
	)}
	<div class="reveal" style="--delay: 380ms">
		<YearHeatmap
			year={story.year}
			daily={story.daily.map((count) => count.games)}
			dailyWins={story.daily.map((count) => count.wins)}
			dailyLosses={story.daily.map((count) => count.losses)}
			dataThrough={story.dataThrough}
		/>
	</div>
	{#if story.dayRun && story.dayRun.length > 1}
		<p class="reveal text-base text-zinc-300" style="--delay: 500ms">
			Longest run: <strong class="text-white">{story.dayRun.length} days in a row</strong> with a game,
			{dayDate(story.dayRun.start)} to {dayDate(story.dayRun.end)}.
		</p>
	{/if}
	{#if story.busiestDay}
		<p class="reveal text-sm text-zinc-400" style="--delay: 600ms">
			Biggest day: {story.busiestDay.games} games on {dayDate(story.busiestDay.day)}.
		</p>
	{/if}
{/snippet}

{#snippet week()}
	{@render headline(`${weekdayNames[peakWeekday]} is Dota night`)}
	{@render lead(`${story.weekdays[peakWeekday].games} games on ${weekdayNames[peakWeekday]}s, more than any other day.`)}
	<HoverTip class="reveal" label="Games by weekday">
		<div class="grid grid-cols-7 gap-2" style="--delay: 360ms">
			{#each story.weekdays as count, day (day)}
				<button
					type="button"
					data-tip={day}
					class="flex cursor-default flex-col items-center gap-1 rounded-md hover:bg-white/5 focus-visible:bg-white/10 focus-visible:outline-none"
					aria-label="{weekdayNames[day]}: {count.games} games"
				>
					<span class="flex h-24 w-full items-end">
						<span
							class="block w-full rounded-sm bg-[var(--accent)]"
							style:height="{8 + (count.games / maxWeekday) * 92}%"
							style:opacity={day === peakWeekday ? 1 : 0.5}
						></span>
					</span>
					<span class="text-xs text-zinc-400">{weekdayNames[day].slice(0, 3)}</span>
				</button>
			{/each}
		</div>
		{#snippet tip(day: number)}
			<p class="font-semibold text-white">{weekdayNames[day]}</p>
			<WinLoss games={story.weekdays[day].games} wins={story.weekdays[day].wins} losses={story.weekdays[day].losses} />
		{/snippet}
	</HoverTip>
	<div class="reveal flex flex-col gap-1" style="--delay: 460ms">
		<p class="text-xs tracking-wide text-zinc-400 uppercase">By start hour, UK time</p>
		<HoverTip label="Games by start hour">
			<div class="flex h-16 items-end gap-0.5">
				{#each story.hourly as count, hour (hour)}
					<button
						type="button"
						data-tip={hour}
						class="flex h-full flex-1 cursor-default items-end rounded-sm hover:bg-white/5 focus-visible:bg-white/10 focus-visible:outline-none"
						aria-label="{hourLabel(hour)}: {count.games} games"
					>
						<span
							class="block w-full rounded-sm bg-[var(--accent)]"
							style:height="{count.games === 0 ? 4 : 8 + (count.games / maxHourly) * 92}%"
							style:opacity={count.games === 0 ? 0.12 : 0.6}
						></span>
					</button>
				{/each}
			</div>
			{#snippet tip(hour: number)}
				<p class="font-semibold text-white">{hourLabel(hour)}</p>
				<WinLoss games={story.hourly[hour].games} wins={story.hourly[hour].wins} losses={story.hourly[hour].losses} />
			{/snippet}
		</HoverTip>
		<div class="grid text-[10px] text-zinc-500 tabular-nums" style="grid-template-columns: repeat(24, minmax(0, 1fr));" aria-hidden="true">
			{#each [0, 6, 12, 18] as hour}<span style="grid-column: {hour + 1};">{String(hour).padStart(2, '0')}</span>{/each}
		</div>
	</div>
	{#if bestWeekday && bestWeekday.day !== peakWeekday}
		<p class="reveal text-sm text-zinc-300" style="--delay: 540ms">
			But the group won most on <strong class="text-white">{weekdayNames[bestWeekday.day]}s</strong>: {bestWeekday.winRate}%.
		</p>
	{/if}
{/snippet}

{#snippet roster()}
	{@render headline(`${totals.activePlayers} of us`)}
	{@render lead('Who put the hours in. Tap a name to play their Wrapped.')}
	<ol class="reveal flex flex-col gap-1.5" style="--delay: 360ms">
		{#each story.roster as entry, position (entry.player.id)}
			<li>
				<a
					href="/wrapped/{story.year}/{entry.player.id}"
					class="grid grid-cols-[1.25rem_1.75rem_minmax(0,7rem)_minmax(0,1fr)_7rem] items-center gap-2 rounded-lg px-1 py-0.5 text-sm hover:bg-white/5 md:gap-3"
				>
					<span class="text-right text-xs tabular-nums text-zinc-500">{position + 1}</span>
					<img src={entry.player.image} alt="" class="h-7 w-7 rounded" />
					<span class="truncate text-zinc-200">{entry.player.username}</span>
					<span class="h-2 rounded-full bg-white/10">
						<span
							class="block h-full rounded-full {position === 0 ? 'bg-[var(--accent)]' : 'bg-white/40'}"
							style:width="{(entry.games / maxRoster) * 100}%"
						></span>
					</span>
					<span class="text-right text-xs tabular-nums text-zinc-400">
						<strong class="text-white">{entry.games}</strong> · {entry.winRate}% · {Math.round(entry.hours)}h
					</span>
				</a>
			</li>
		{/each}
	</ol>
{/snippet}

{#snippet heroesSlide()}
	{#if topHero}
		<div class="grid items-center gap-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:gap-10">
			<div class="order-2 flex flex-col gap-5 md:order-1">
				{@render headline(topHero.name)}
				{@render lead(
					`Picked ${topHero.games} times and won ${Math.round((topHero.wins / topHero.games) * 1000) / 10}%. ${topHero.topPlayer.player.username} played it most, ${topHero.topPlayer.games} times.`
				)}
				<p class="reveal font-display text-lg font-bold" style="--delay: 320ms">
					{story.heroPool.length} of {heroes.length || story.heroPool.length} heroes picked
				</p>
				{#if heroes.length > 0}
					<div class="reveal" style="--delay: 380ms">
						<HeroMosaic
							{heroes}
							played={story.heroPool}
							note={(id) => {
								const hero = poolById.get(id);
								return hero ? `Most by ${hero.topPlayer.player.username} (${hero.topPlayer.games})` : null;
							}}
						/>
					</div>
				{/if}
			</div>
			<div class="order-1 md:order-2">{@render heroStage(topHero.img, topHero.name)}</div>
		</div>
	{/if}
{/snippet}

{#snippet weapon()}
	{#if story.bestHero}
		{@render headline('Weapon and curse')}
		{@render lead(`Heroes the group picked ${GROUP_HERO_GAMES}+ times: the best and worst win rates.`)}
		<div class="grid grid-cols-2 gap-4 md:gap-10">
			{#each [
				{ hero: story.bestHero, label: 'Our weapon', colour: 'text-green-400' },
				{ hero: story.worstHero, label: 'Our curse', colour: 'text-red-400' }
			] as entry (entry.label)}
				{#if entry.hero}
					<div class="reveal flex flex-col items-center gap-2 text-center" style="--delay: {entry.label === 'Our weapon' ? 300 : 460}ms">
						{@render heroStage(entry.hero.img, entry.hero.name, 'w-full max-w-[16rem]')}
						<p class="text-xs tracking-widest text-zinc-400 uppercase">{entry.label}</p>
						<p class="font-display text-2xl font-black uppercase md:text-3xl">{entry.hero.name}</p>
						<p class="font-display text-4xl font-black {entry.colour}">{entry.hero.winRate}%</p>
						<p class="text-sm text-zinc-400">across {entry.hero.games} picks</p>
					</div>
				{/if}
			{/each}
		</div>
	{/if}
{/snippet}

{#snippet positions()}
	{@const top = story.roles.slice().sort((a, b) => b.games - a.games)[0]}
	{@render headline(`${getRoleName(top.role)} gets picked`)}
	{@render lead('Every position the group played, its win rate, and who played it most.')}
	<div class="reveal flex flex-col gap-2" style="--delay: 380ms">
		{#each story.roles as entry (entry.role)}
			<div class="grid grid-cols-[1.5rem_6.5rem_minmax(0,1fr)_3.5rem] items-center gap-3 text-sm md:grid-cols-[1.5rem_8rem_minmax(0,1fr)_4rem_9rem]">
				<img src={getRoleIcon(entry.role)} alt="" class="h-5 w-5" />
				<span class="text-zinc-300">{getRoleName(entry.role)}</span>
				<span class="h-2 rounded-full bg-white/10">
					<span
						class="block h-full rounded-full {entry.role === top.role ? 'bg-[var(--accent)]' : 'bg-white/40'}"
						style:width="{(entry.games / maxRole) * 100}%"
					></span>
				</span>
				<span class="text-right tabular-nums">{entry.winRate}%</span>
				<span class="col-span-4 -mt-1 flex items-center gap-1.5 pl-9 text-xs text-zinc-400 md:col-span-1 md:mt-0 md:pl-0">
					{#if entry.topPlayer}
						<img src={entry.topPlayer.player.image} alt="" class="h-4 w-4 rounded" />
						{entry.topPlayer.player.username} · {entry.topPlayer.games}
					{/if}
				</span>
			</div>
		{/each}
	</div>
	<p class="reveal text-xs text-zinc-500" style="--delay: 460ms">Bars are picks; percentages are win rates.</p>
{/snippet}

{#snippet stacks()}
	<div class="grid gap-8 md:grid-cols-2 md:gap-12">
		<div class="flex flex-col gap-5">
			{@render headline(
				bestStackSize && bestStackSize.position > 0 ? 'Better together.' : 'Maybe queue alone.'
			)}
			{@render lead(
				bestStackSize
					? `The best win rate came from ${stackNames[bestStackSize.position].toLowerCase()} games: ${bestStackSize.winRate}%.`
					: 'Win rate by how many of us were in the game.'
			)}
			<div class="reveal grid grid-cols-5 gap-2" style="--delay: 360ms">
				{#each story.stackSizes as size, position (position)}
					<div class="flex flex-col items-center gap-1">
						<span class="font-display text-sm font-bold tabular-nums">{size.games ? `${size.winRate}%` : '—'}</span>
						<span class="flex h-24 w-full items-end rounded bg-white/5">
							<span
								class="block w-full rounded {position === bestStackSize?.position ? 'bg-[var(--accent)]' : 'bg-white/35'}"
								style:height="{size.games ? Math.max(6, size.winRate) : 0}%"
							></span>
						</span>
						<span class="text-[11px] text-zinc-400">{stackNames[position]}</span>
						<span class="text-[11px] tabular-nums text-zinc-500">{size.games} games</span>
					</div>
				{/each}
			</div>
			{#if stackTogether.length === 0}
				<p class="text-sm text-zinc-500">Not enough stacked games to compare.</p>
			{/if}
		</div>
		<div class="flex flex-col gap-4">
			{#if story.topStacks.length > 0}
				<div class="reveal flex flex-col gap-2" style="--delay: 460ms">
					<p class="text-xs tracking-wide text-zinc-400 uppercase">Most played lineups</p>
					{#each story.topStacks as stack (stack.players.map((player) => player.id).join('-'))}
						<div class="flex items-center gap-3 rounded-xl border border-white/10 bg-black/40 px-3 py-2">
							<span class="flex -space-x-2">
								{#each stack.players as player (player.id)}
									<img src={player.image} alt="" class="h-8 w-8 rounded-lg ring-2 ring-[#0b0d11]" />
								{/each}
							</span>
							<span class="min-w-0 flex-1 truncate text-sm">{stack.players.map((player) => player.username).join(', ')}</span>
							<span class="text-right text-xs tabular-nums text-zinc-400">
								<strong class="text-white">{stack.games}</strong> · {stack.winRate}%
							</span>
						</div>
					{/each}
				</div>
			{/if}
			{#if story.bestDuo}
				<p class="reveal text-sm text-zinc-300" style="--delay: 560ms">
					Best duo: <strong class="text-white">{story.bestDuo.players.map((player) => player.username).join(' & ')}</strong>,
					{story.bestDuo.winRate}% over {story.bestDuo.games} games.
				</p>
			{/if}
		</div>
	</div>
{/snippet}

{#snippet civilWar()}
	{@const leader = story.civilWars.standings[0]}
	<div class="grid gap-8 md:grid-cols-2 md:gap-12">
		<div class="flex flex-col gap-5">
			<p class="reveal font-display text-8xl leading-none font-black text-[var(--accent)] md:text-[7.5rem]" style="--delay: 80ms">
				<CountUp value={story.civilWars.games} />
			</p>
			{@render headline(story.civilWars.games === 1 ? 'game against each other' : 'games against each other', 200)}
			{@render lead(`Tracked players on both teams. ${leader ? `${leader.player.username} came out on top.` : ''}`, 320)}
			<ol class="reveal flex flex-col gap-1" style="--delay: 420ms">
				{#each story.civilWars.standings.slice(0, 6) as entry (entry.player.id)}
					<li class="grid grid-cols-[1.5rem_minmax(0,1fr)_5rem] items-center gap-2 text-sm">
						<img src={entry.player.image} alt="" class="h-6 w-6 rounded" />
						<span class="truncate">{entry.player.username}</span>
						<span class="text-right tabular-nums">
							<span class="text-green-400">{entry.wins}W</span>
							<span class="text-red-400">{entry.losses}L</span>
						</span>
					</li>
				{/each}
			</ol>
		</div>
		{#if story.civilWars.latest}
			<div class="reveal flex flex-col gap-3" style="--delay: 520ms">
				<p class="text-xs tracking-wide text-zinc-400 uppercase">Latest civil war</p>
				{#each story.civilWars.latest.teams as team, position (position)}
					<SideCard side={team} label={team.won ? 'Winners' : 'Losers'} />
				{/each}
			</div>
		{/if}
	</div>
{/snippet}

{#snippet bestGame()}
	{#if story.bestGame}
		<div class="grid items-center gap-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:gap-10">
			<div class="order-2 flex flex-col gap-5 md:order-1">
				<p class="reveal relative w-fit font-display text-8xl leading-none font-black text-[var(--accent)] md:text-[7.5rem]" style="--delay: 80ms">
					<CountUp value={story.bestGame.impact} />
					<Sparks />
				</p>
				{@render headline(`impact. ${story.bestGame.player.username}.`, 200)}
				<div class="grid gap-3 lg:grid-cols-2">
					<GameTicket game={story.bestGame} label="Game of the year" class="reveal" style="--delay: 340ms" />
					<div class="reveal flex flex-col gap-3" style="--delay: 440ms">
						{#if story.fastestWin}
							<div class="rounded-xl border border-white/10 bg-black/40 p-3 text-sm">
								<p class="text-xs tracking-wide text-zinc-400 uppercase">Fastest win</p>
								<a href="/match/{story.fastestWin.matchId}" class="font-display text-2xl font-black text-white hover:text-[var(--accent)]">
									{Math.floor(story.fastestWin.duration / 60)}:{String(story.fastestWin.duration % 60).padStart(2, '0')}
								</a>
								<p class="text-xs text-zinc-400">
									{story.fastestWin.players.map((entry) => `${entry.player.username} (${entry.hero.name})`).join(', ')},
									{shortDate(story.fastestWin.startTime)}
								</p>
							</div>
						{/if}
						{#if story.longestGame}
							<div class="rounded-xl border border-white/10 bg-black/40 p-3 text-sm">
								<p class="text-xs tracking-wide text-zinc-400 uppercase">Longest game</p>
								<a href="/match/{story.longestGame.matchId}" class="font-display text-2xl font-black text-white hover:text-[var(--accent)]">
									{Math.floor(story.longestGame.duration / 60)}:{String(story.longestGame.duration % 60).padStart(2, '0')}
								</a>
								<p class="text-xs text-zinc-400">
									{story.longestGame.won ? 'Won' : 'Lost'} by
									{story.longestGame.players.map((entry) => entry.player.username).join(', ')},
									{shortDate(story.longestGame.startTime)}
								</p>
							</div>
						{/if}
					</div>
				</div>
			</div>
			<div class="order-1 md:order-2">{@render heroStage(story.bestGame.hero.img, story.bestGame.hero.name)}</div>
		</div>
	{/if}
{/snippet}

{#snippet awards()}
	<div class="flex flex-wrap items-end justify-between gap-3">
		{@render headline('The awards')}
		{#if revealCount < awardsShown.length}
			<button
				type="button"
				onclick={revealAll}
				class="reveal flex h-10 items-center rounded-full bg-white/10 px-4 font-display text-sm font-bold hover:bg-white/20"
				style="--delay: 200ms"
			>
				Reveal all
			</button>
		{/if}
	</div>
	<div class="reveal grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3" style="--delay: 260ms" data-story-ignore>
		{#each awardsShown as award, position (award.key)}
			<div class="relative">
				<AwardFlip {award} revealed={revealed[position] ?? false} onreveal={() => reveal(position)} />
				{#if revealed[position]}<Sparks count={14} trigger={position} />{/if}
			</div>
		{/each}
	</div>
{/snippet}

{#snippet rollCall()}
	{@render headline('Roll call')}
	{@render lead('Everyone’s player type this year. Tap a card to play their Wrapped.')}
	<div class="reveal grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4" style="--delay: 360ms">
		{#each story.roster as entry (entry.player.id)}
			{@const slug = slugOf(entry.topHero?.img)}
			{@const hasFoil = entry.mainFoil || entry.sideFoils.length > 0}
			<a
				href="/wrapped/{story.year}/{entry.player.id}"
				class="group relative flex min-h-24 flex-col justify-end overflow-hidden rounded-xl border p-2.5 transition-colors {hasFoil
					? 'foil-border border-transparent'
					: 'border-white/10 hover:border-[var(--accent)]'}"
				style:--hero={heroColours[slug ?? ''] ?? 'var(--accent)'}
			>
				{#if entry.topHero}
					<img src={entry.topHero.img} alt="" class="absolute inset-0 h-full w-full object-cover opacity-30 transition-opacity group-hover:opacity-50" />
				{/if}
				<span class="absolute inset-0 bg-gradient-to-t from-black/90 to-transparent"></span>
				<span class="relative flex items-center gap-2">
					<img src={entry.player.image} alt="" class="h-7 w-7 rounded" />
					<span class="truncate font-display text-sm font-bold">{entry.player.username}</span>
				</span>
				<!-- Foil marks sit on the exact card that is foil, as in the player's hand. -->
				<span class="relative mt-1 flex flex-wrap items-center gap-1.5 font-display text-xs font-black text-[var(--hero)] uppercase">
					{entry.archetype || 'The Cameo'}
					{#if entry.mainFoil}
						<span class="foil-chip rounded-full px-1.5 py-px text-[9px] tracking-wider text-zinc-950">Foil</span>
					{/if}
				</span>
				{#each entry.sideFoils as name (name)}
					<span class="relative mt-0.5 flex flex-wrap items-center gap-1.5 font-display text-[10px] font-bold text-zinc-300 uppercase">
						Also {name}
						<span class="foil-chip rounded-full px-1.5 py-px text-[9px] font-black tracking-wider text-zinc-950">Foil</span>
					</span>
				{/each}
			</a>
		{/each}
	</div>
{/snippet}

{#snippet share()}
	<div class="grid items-center gap-8 md:grid-cols-[minmax(0,1fr)_auto] md:gap-12">
		<div class="order-2 flex flex-col gap-5 md:order-1">
			{@render headline('Our year on one card.')}
			{@render lead('The group’s numbers, top heroes, best lineup and award winners. For the group chat.')}
			<div class="reveal flex flex-wrap gap-2" style="--delay: 380ms">
				{#if canShareFiles}
					<button
						type="button"
						onclick={shareCard}
						class="flex h-11 items-center gap-2 rounded-full bg-[var(--accent)] px-5 font-display text-sm font-bold text-zinc-950 hover:opacity-90"
					>
						<Share2 class="h-4 w-4" /> Share card
					</button>
				{/if}
				<a
					href="{summaryUrl}&download"
					download
					class="flex h-11 items-center gap-2 rounded-full px-5 font-display text-sm font-bold {canShareFiles
						? 'bg-white/10 hover:bg-white/20'
						: 'bg-[var(--accent)] text-zinc-950 hover:opacity-90'}"
				>
					<Download class="h-4 w-4" /> Download
				</a>
				<button
					type="button"
					onclick={copyLink}
					class="flex h-11 items-center gap-2 rounded-full bg-white/10 px-5 font-display text-sm font-bold hover:bg-white/20"
				>
					{#if copied}<Check class="h-4 w-4" /> Copied{:else}<Link class="h-4 w-4" /> Copy link{/if}
				</button>
			</div>
		</div>
		<div class="reveal order-1 mx-auto w-[min(62vw,19rem)] md:order-2 md:w-[23rem]" style="--delay: 120ms">
			<div class="relative aspect-[4/5] overflow-hidden rounded-2xl bg-white/5 shadow-[0_30px_80px_-20px_var(--accent)] ring-1 ring-white/15">
				{#if !summaryLoaded}
					<div class="absolute inset-0 flex items-center justify-center text-sm text-zinc-500">Printing the card…</div>
				{/if}
				<img
					src={summaryUrl}
					alt="whos-playing Wrapped {story.year} group summary card"
					width="1080"
					height="1350"
					class="relative h-full w-full transition-opacity duration-500"
					class:opacity-0={!summaryLoaded}
					onload={() => (summaryLoaded = true)}
				/>
			</div>
		</div>
	</div>
{/snippet}

{#snippet outro()}
	{@render headline(story.isComplete ? `See you in ${story.year + 1}.` : `${story.year} isn’t over yet.`)}
	{@render lead(
		story.isComplete ? 'Same stack next year. Probably the same heroes too.' : 'Plenty of time for one more. Go queue.'
	)}
	<div class="reveal flex flex-wrap gap-2" style="--delay: 380ms">
		{#if $currentPlayer !== null && story.roster.some((entry) => entry.player.id === $currentPlayer)}
			<a
				href="/wrapped/{story.year}/{$currentPlayer}"
				class="flex h-11 items-center gap-2 rounded-full bg-[var(--accent)] px-5 font-display text-sm font-bold text-zinc-950 hover:opacity-90"
				>Play your Wrapped</a
			>
		{/if}
		<button
			type="button"
			onclick={() => {
				revealed = [];
				revealCount = 0;
				index = 0;
			}}
			class="flex h-11 items-center gap-2 rounded-full bg-white/10 px-5 font-display text-sm font-bold hover:bg-white/20"
		>
			<RotateCcw class="h-4 w-4" /> Replay
		</button>
		<a
			href="/wrapped/{story.year}"
			class="flex h-11 items-center gap-2 rounded-full bg-white/10 px-5 font-display text-sm font-bold hover:bg-white/20"
			>Full breakdown</a
		>
	</div>
	<p class="reveal text-sm text-zinc-400" style="--delay: 460ms">Or pick someone’s Wrapped:</p>
	<div class="reveal flex flex-wrap gap-2" style="--delay: 520ms">
		{#each story.roster as entry (entry.player.id)}
			<a
				href="/wrapped/{story.year}/{entry.player.id}"
				class="flex items-center gap-2 rounded-full bg-black/40 py-1 pr-3 pl-1 text-sm hover:bg-white/10"
			>
				<img src={entry.player.image} alt="" class="h-6 w-6 rounded-full" />
				{entry.player.username}
			</a>
		{/each}
	</div>
{/snippet}

<StoryDeck
	count={slides.length}
	bind:index
	accent={current.accent}
	title="Wrapped {story.year} · The group"
	slideLabel="Slide {index + 1} of {slides.length}: {current.label}"
	closeHref="/wrapped/{story.year}"
>
	{#key current.id}
		<StorySlide
			accent={current.accent}
			kicker={current.kicker}
			backdrop={current.backdrop ?? null}
			wide={current.wide ?? false}
			background={current.background}
		>
			{@render current.content()}
		</StorySlide>
	{/key}
</StoryDeck>

<style>
	.foil-chip {
		background-image: linear-gradient(90deg, #f0abfc, #fde68a, #86efac, #7dd3fc, #c4b5fd);
	}
	.foil-border {
		background:
			linear-gradient(#0b0d11, #0b0d11) padding-box,
			linear-gradient(120deg, #f0abfc, #fde68a, #86efac, #7dd3fc, #c4b5fd) border-box;
	}
</style>
