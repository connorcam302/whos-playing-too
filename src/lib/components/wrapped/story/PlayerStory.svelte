<script lang="ts">
	import { onMount, untrack, type Snippet } from 'svelte';
	import { page } from '$app/state';
	import { replaceState } from '$app/navigation';
	import Check from 'lucide-svelte/icons/check';
	import Download from 'lucide-svelte/icons/download';
	import Link from 'lucide-svelte/icons/link';
	import RotateCcw from 'lucide-svelte/icons/rotate-ccw';
	import Share2 from 'lucide-svelte/icons/share-2';
	import { getRoleIcon, getRoleName } from '$lib/functions';
	import {
		STORY_POOL_GAMES,
		type WrappedStory,
		type WrappedStreakGame
	} from '$lib/wrapped-story';
	import { formatDayMonth, formatIsoDate, monthNames, ordinal } from '../format';
	import StoryDeck from './StoryDeck.svelte';
	import StorySlide from './StorySlide.svelte';
	import CountUp from './CountUp.svelte';
	import PlayerCard from './PlayerCard.svelte';
	import HeroRender from './HeroRender.svelte';
	import HeroMosaic from './HeroMosaic.svelte';
	import HeroTicker from './HeroTicker.svelte';
	import YearHeatmap from './YearHeatmap.svelte';
	import Sparks from './Sparks.svelte';
	import GameTicket from './GameTicket.svelte';
	import HoverTip from './HoverTip.svelte';
	import WinLoss from './WinLoss.svelte';
	import { getHeroIcon, getHeroRender, getHeroSlug } from '$lib/hero-assets';
	import { heroColours } from '$lib/data/heroColours';

	type Props = {
		story: WrappedStory;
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

	// Hero slides take their glow from the hero's own colours.
	const heroAccent = (img: string | null | undefined, fallback: string) =>
		heroColours[getHeroSlug(img) ?? ''] ?? fallback;
	const slugOf = (img: string | null | undefined) => getHeroSlug(img);

	let index = $state(0);
	let copied = $state(false);
	// The hand of three cards: which are face up, how often each was flipped
	// (to replay its sparks) and which one the text describes.
	let handUp = $state([false, false, false]);
	let handFlips = $state([0, 0, 0]);
	let selectedCard = $state<number | null>(null);

	let summary = $derived(story.summary);
	let totals = $derived(summary.totals);
	let name = $derived(summary.player.username);
	let topHero = $derived(summary.topHeroes[0] ?? null);
	let bestHero = $derived(
		summary.bestHero && summary.bestHero.id !== topHero?.id ? summary.bestHero : null
	);
	let topRole = $derived(summary.roles[0] ?? null);
	let partner = $derived(summary.topPartners[0] ?? null);
	let days = $derived(Math.round((totals.hours / 24) * 10) / 10);
	let lateShare = $derived(
		Math.round(
			(summary.hourly.slice(0, 5).reduce((sum, value) => sum + value, 0) /
				Math.max(1, totals.games)) *
				100
		)
	);
	let bestRanking = $derived(
		story.rankings
			.filter((ranking) => ranking.key !== 'deaths')
			.slice()
			.sort((a, b) => a.rank - b.rank || b.percentile - a.percentile)[0] ?? null
	);
	let previousLabel = $derived(
		story.isComplete ? `${story.year - 1}` : `this point in ${story.year - 1}`
	);

	// Each card shows a different hero from the top three, except types about
	// the main hero, which show it.
	let cardHeroes = $derived.by(() => {
		const spare = summary.topHeroes.slice(1);
		return story.cards.map((card, position) =>
			position === 0 || card.key === 'one-trick' || card.key === 'loyalist'
				? (summary.topHeroes[0] ?? null)
				: (spare.shift() ?? summary.topHeroes[0] ?? null)
		);
	});
	let cardsUp = $derived(handUp.filter(Boolean).length);

	const flipCard = (position: number) => {
		if (!handUp[position]) {
			handUp[position] = true;
			handFlips[position] += 1;
		}
		selectedCard = position;
	};

	const shortDate = (timestamp: number) => formatDayMonth(timestamp);
	const iconOf = (img: string) => {
		const slug = getHeroSlug(img);
		return slug ? getHeroIcon(slug) : img;
	};
	const hourLabel = (hour: number) =>
		`${String(hour).padStart(2, '0')}:00–${String((hour + 1) % 24).padStart(2, '0')}:00`;
	const stackNames = ['Solo', 'Duo', 'Trio', '4-stack', '5-stack'];

	let maxHourly = $derived(Math.max(1, ...summary.hourly));
	// The hour with the best win rate among hours with at least 10 games.
	let bestHour = $derived(
		summary.hourly
			.map((games, hour) => ({
				hour,
				games,
				winRate: games > 0 ? Math.round((story.hourlyWins[hour] / games) * 1000) / 10 : 0
			}))
			.filter((entry) => entry.games >= 10)
			.sort((a, b) => b.winRate - a.winRate || b.games - a.games)[0] ?? null
	);
	let stackPeak = $derived(story.stackSizes.indexOf(Math.max(...story.stackSizes)));

	// The summary card image; the version busts caches when new games arrive.
	let summaryUrl = $derived(
		`/wrapped/${story.year}/${summary.player.id}/summary.png?v=${story.dataThrough}`
	);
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
			const file = new File([blob], `wrapped-${story.year}.png`, { type: 'image/png' });
			await navigator.share({ files: [file], title: `${name}’s Wrapped ${story.year}` });
		} catch {
			// Cancelled or not allowed: the Download button still works.
		}
	};
	const signed = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : '±'}${Math.abs(value)}`;

	const volumeQuip = () => {
		if (summary.activityRank === 1) return 'Nobody played more. Nobody.';
		if (summary.activityRank <= 3) return `Podium finish: ${ordinal(summary.activityRank)} most in the group.`;
		if (summary.shareOfGroupGames < 10) return 'Quality over quantity. Probably.';
		return `${ordinal(summary.activityRank)} most active of ${summary.activityRankOf}.`;
	};

	const resultQuip = () => {
		if (totals.winRate >= 58) return 'Winning was a habit.';
		if (totals.winRate >= 52) return 'More wins than losses. That counts.';
		if (totals.winRate >= 48) return 'Perfectly balanced, as all things should be.';
		return 'The losses built character.';
	};

	const clockQuip = (hour: number) => {
		if (hour < 5) return 'Sleep is for people who don’t queue.';
		if (hour < 12) return 'A morning Dota player. Rare breed.';
		if (hour < 17) return 'Afternoon games. Living the dream.';
		if (hour < 21) return 'Prime time, every time.';
		return 'One more game. Then bed. Definitely.';
	};

	const copyLink = async () => {
		try {
			// Share the story from the start, not the slide being viewed.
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

	type SlideDefinition = {
		id: string;
		accent: string;
		kicker: string;
		label: string;
		backdrop?: string | null;
		wide?: boolean;
		// Hero slugs whose renders appear on the slide, preloaded one slide ahead.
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
				label: `${name}, this was your ${story.year}`,
				background: introBackground,
				wide: Boolean(topHero),
				posters: [slugOf(topHero?.img)],
				content: intro
			},
			{
				id: 'first-game',
				accent: heroAccent(story.firstGame.hero.img, accents.cornflower),
				kicker: 'Where it began',
				label: `Your first game was on ${shortDate(story.firstGame.startTime)}`,
				backdrop: story.firstGame.hero.img,
				wide: true,
				posters: [slugOf(story.firstGame.hero.img)],
				content: firstGame
			},
			{
				id: 'volume',
				accent: accents.sky,
				kicker: 'Time served',
				label: `${totals.games} games`,
				content: volume
			},
			summary.busiestMonth !== null && {
				id: 'calendar',
				accent: accents.amber,
				kicker: 'Your season',
				label: `Your busiest month was ${monthNames[summary.busiestMonth]}`,
				content: calendar
			},
			summary.favouriteHour !== null && {
				id: 'clock',
				accent: accents.cyan,
				kicker: 'Your Dota o’clock',
				label: `Most of your games started at ${summary.favouriteHour}:00`,
				content: clock
			},
			topHero && {
				id: 'main',
				accent: heroAccent(topHero.img, accents.amber),
				kicker: 'Your main',
				label: `Your most played hero was ${topHero.name}`,
				backdrop: topHero.img,
				wide: true,
				posters: [slugOf(topHero.img)],
				content: main
			},
			story.heroPool.length > 0 &&
				heroes.length > 0 && {
					id: 'pool',
					accent: accents.purple,
					kicker: 'Your hero pool',
					label: `You played ${story.heroPool.length} different heroes`,
					content: pool
				},
			bestHero && {
				id: 'best-hero',
				accent: heroAccent(bestHero.img, accents.cornflower),
				kicker: 'But where you actually won',
				label: `Your best hero was ${bestHero.name}`,
				backdrop: bestHero.img,
				wide: true,
				posters: [slugOf(bestHero.img)],
				content: bestHeroSlide
			},
			topRole && {
				id: 'role',
				accent: accents.cyan,
				kicker: 'Your lane',
				label: `You mostly played ${getRoleName(topRole.role)}`,
				wide: Boolean(story.roleHero),
				posters: [slugOf(story.roleHero?.img)],
				content: role
			},
			{
				id: 'record',
				accent: accents.sky,
				kicker: 'The scoreline',
				label: `${totals.wins} wins and ${totals.losses} losses`,
				content: record
			},
			story.rankings.length > 0 && {
				id: 'rankings',
				accent: accents.purple,
				kicker: 'How you stack up',
				label: 'Your rankings in the group',
				content: rankings
			},
			summary.bestGame && {
				id: 'best-game',
				accent: heroAccent(summary.bestGame.hero.img, accents.amber),
				kicker: 'Game of your year',
				label: `Your best game: ${summary.bestGame.impact} impact`,
				backdrop: summary.bestGame.hero.img,
				wide: true,
				posters: [slugOf(summary.bestGame.hero.img)],
				content: bestGame
			},
			(summary.winStreak || summary.lossStreak) && {
				id: 'streaks',
				accent: accents.rose,
				kicker: 'Runs',
				label: 'Your streaks',
				wide: true,
				content: streaks
			},
			partner && {
				id: 'people',
				accent: accents.cyan,
				kicker: 'Your people',
				label: `You played most with ${partner.player.username}`,
				wide: true,
				content: people
			},
			{
				id: 'card',
				accent: heroAccent(topHero?.img, accents.purple),
				kicker: 'Your hand',
				label:
					selectedCard === null
						? 'Flip your three player cards'
						: `${selectedCard === 0 ? 'You are' : 'You’re also'} ${story.cards[selectedCard].name}`,
				wide: true,
				posters: cardHeroes.map((hero) => slugOf(hero?.img)),
				content: card
			},
			{
				id: 'share',
				accent: heroAccent(topHero?.img, accents.purple),
				kicker: 'Share it',
				label: 'Your Wrapped summary card',
				wide: true,
				content: share
			},
			{
				id: 'outro',
				accent: heroAccent(topHero?.img, accents.sky),
				kicker: 'That’s a wrap',
				label: 'Share your Wrapped',
				backdrop: topHero?.img,
				wide: Boolean(topHero),
				posters: summary.topHeroes.slice(0, 3).map((hero) => slugOf(hero.img)),
				content: outro
			}
		].filter(Boolean) as SlideDefinition[]
	);

	// Each slide has its own URL (?slide=<id>), so any slide can be linked to
	// and a reload keeps the place. The first slide uses the bare story URL.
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

	// Warm the browser cache with the next hero renders so they appear instantly.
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

{#snippet introBackground()}
	<HeroTicker heroes={story.heroPool.slice().sort((a, b) => b.games - a.games).slice(0, 24)} />
{/snippet}

{#snippet heroStage(img: string, name: string, size = 'w-[70vw] max-w-[28rem] md:w-full')}
	{@const slug = slugOf(img)}
	{#if slug}
		<HeroRender {slug} alt={name} class="reveal mx-auto {size}" />
	{:else}
		<img src={img} alt={name} class="reveal w-full max-w-md rounded-2xl ring-2 ring-[var(--accent)]" />
	{/if}
{/snippet}

<!-- A two-column slide: text on the left, the hero's animated render on the right (above on phones). -->
{#snippet withHero(img: string | null | undefined, heroName: string, body: Snippet)}
	{#if img}
		<div class="grid items-center gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-10">
			<div class="order-2 flex flex-col gap-5 md:order-1">{@render body()}</div>
			<div class="order-1 md:order-2">
				{@render heroStage(img, heroName, 'w-[46vw] max-w-[18rem] md:w-full md:max-w-[26rem]')}
			</div>
		</div>
	{:else}
		{@render body()}
	{/if}
{/snippet}

{#snippet intro()}
	{@render withHero(topHero?.img, topHero?.name ?? '', introBody)}
{/snippet}

{#snippet introBody()}
	<img
		src={summary.player.image}
		alt=""
		class="reveal h-20 w-20 rounded-xl ring-4 ring-[var(--accent)] md:h-24 md:w-24"
		style="--delay: 60ms"
	/>
	{@render headline(`${name},`)}
	<h2
		class="reveal -mt-3 font-display text-5xl leading-[0.95] font-black tracking-tight text-[var(--accent)] uppercase md:text-7xl"
		style="--delay: 200ms"
	>
		this was your {story.year}{story.isComplete ? '.' : ' so far.'}
	</h2>
	{@render lead(
		`${totals.games.toLocaleString('en-GB')} games. ${totals.hours.toLocaleString('en-GB')} hours. Let’s relive it.`,
		380
	)}
	<p class="reveal text-sm text-zinc-500" style="--delay: 520ms">Tap, swipe or use the arrow keys.</p>
{/snippet}

{#snippet firstGame()}
	{@render withHero(story.firstGame.hero.img, story.firstGame.hero.name, firstGameBody)}
{/snippet}

{#snippet firstGameBody()}
	{@const span = Math.round((story.lastGame.startTime - story.firstGame.startTime) / 86400)}
	{@const sameGame = story.lastGame.matchId === story.firstGame.matchId}
	{@render headline(shortDate(story.firstGame.startTime))}
	{@render lead(
		`Your first game of ${story.year}: ${story.firstGame.hero.name}, ${getRoleName(story.firstGame.role)?.toLowerCase() ?? 'any position'}. You ${story.firstGame.won ? 'won it' : 'lost it'}, going ${story.firstGame.kills}/${story.firstGame.deaths}/${story.firstGame.assists}${story.firstGame.with.length > 0 ? ` with ${story.firstGame.with.map((mate) => mate.username).join(' and ')}` : ''}.`
	)}
	<div class="grid gap-3 {sameGame ? '' : 'sm:grid-cols-2'}">
		<GameTicket game={story.firstGame} label="Game 1" class="reveal" style="--delay: 380ms" />
		{#if !sameGame}
			<GameTicket
				game={story.lastGame}
				label="{story.isComplete ? 'Last' : 'Latest'} · game {totals.games}"
				class="reveal"
				style="--delay: 480ms"
			/>
		{/if}
	</div>
	{#if !sameGame}
		<p class="reveal text-sm text-zinc-400" style="--delay: 580ms">
			{(totals.games - 1).toLocaleString('en-GB')} games and {span} days between them.
			{story.firstGame.hero.id === story.lastGame.hero.id
				? `${story.firstGame.hero.name} at both ends. Loyal.`
				: `From ${story.firstGame.hero.name} to ${story.lastGame.hero.name}.`}
		</p>
	{/if}
{/snippet}

{#snippet volume()}
	<p
		class="reveal relative w-fit font-display text-8xl leading-none font-black text-[var(--accent)] md:text-[10rem]"
		style="--delay: 100ms"
	>
		<CountUp value={totals.games} />
		{#if summary.activityRank === 1}<Sparks />{/if}
	</p>
	{@render headline('games played', 220)}
	{@render lead(
		`That’s ${totals.hours.toLocaleString('en-GB')} hours in game, or ${days} full days of your life.`,
		360
	)}
	<p class="reveal font-display text-lg font-semibold" style="--delay: 480ms">{volumeQuip()}</p>
	{#if story.previous}
		<p class="reveal text-sm text-zinc-400" style="--delay: 580ms">
			{signed(totals.games - story.previous.games)} games on {previousLabel}.
		</p>
	{/if}
{/snippet}

{#snippet calendar()}
	{#if summary.busiestMonth !== null}
		{@render headline(`${monthNames[summary.busiestMonth]} was your month`)}
		{@render lead(`${summary.monthly[summary.busiestMonth]} games in ${monthNames[summary.busiestMonth]} alone.`)}
		<div class="reveal" style="--delay: 380ms">
			<YearHeatmap
				year={story.year}
				daily={story.daily}
				dailyWins={story.dailyWins}
				dataThrough={story.dataThrough}
			/>
		</div>
		{#if story.busiestDay}
			<p class="reveal text-base text-zinc-300" style="--delay: 520ms">
				Your biggest day: <strong class="text-white">{story.busiestDay.games} games</strong> on
				{formatIsoDate(story.busiestDay.date)}. You won {story.busiestDay.wins}.
			</p>
		{/if}
		{#if story.bestMonth && story.bestMonth.month !== summary.busiestMonth}
			<p class="reveal text-sm text-zinc-400" style="--delay: 620ms">
				Your hottest month was {monthNames[story.bestMonth.month]}: {story.bestMonth.winRate}% won.
			</p>
		{/if}
	{/if}
{/snippet}

{#snippet clock()}
	{#if summary.favouriteHour !== null}
		<p
			class="reveal font-display text-8xl leading-none font-black text-[var(--accent)] tabular-nums md:text-[10rem]"
			style="--delay: 100ms"
		>
			{String(summary.favouriteHour).padStart(2, '0')}:00
		</p>
		{@render headline(clockQuip(summary.favouriteHour), 220)}
		<div class="reveal flex flex-col gap-1" style="--delay: 360ms">
			<HoverTip label="Games by start hour">
				<div class="flex h-24 items-end gap-0.5">
					{#each summary.hourly as value, hour (hour)}
						<button
							type="button"
							class="flex h-full flex-1 cursor-default items-end rounded-sm hover:bg-white/5 focus-visible:bg-white/10 focus-visible:outline-none"
							data-tip={hour}
							aria-label="{hourLabel(hour)}: {value} games, {story.hourlyWins[hour]} won"
						>
							<span
								class="block w-full rounded-sm bg-[var(--accent)] transition-opacity"
								style:height="{value === 0 ? 4 : 8 + (value / maxHourly) * 92}%"
								style:opacity={value === 0 ? 0.12 : hour === summary.favouriteHour ? 1 : 0.55}
							></span>
						</button>
					{/each}
				</div>
				{#snippet tip(hour: number)}
					<p class="font-semibold text-white">{hourLabel(hour)}</p>
					<WinLoss games={summary.hourly[hour]} wins={story.hourlyWins[hour]} />
				{/snippet}
			</HoverTip>
			<div class="grid text-[10px] text-zinc-500 tabular-nums" style="grid-template-columns: repeat(24, minmax(0, 1fr));" aria-hidden="true">
				{#each [0, 6, 12, 18] as hour}
					<span style="grid-column: {hour + 1};">{String(hour).padStart(2, '0')}</span>
				{/each}
			</div>
		</div>
		<p class="reveal text-sm text-zinc-400" style="--delay: 460ms">
			Game start times, UK time. {lateShare}% of your games started after midnight. Hover or tap an hour.
		</p>
		{#if bestHour}
			<p class="reveal text-sm text-zinc-300" style="--delay: 540ms">
				Your winningest hour: <strong class="text-white">{hourLabel(bestHour.hour)}</strong>,
				{bestHour.winRate}% won across {bestHour.games} games.
			</p>
		{/if}
	{/if}
{/snippet}

{#snippet main()}
	{#if topHero}
		<div class="grid items-center gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-10">
			<div class="order-2 flex flex-col gap-5 md:order-1">
				{@render headline(topHero.name)}
				{@render lead(
					`${topHero.games} games and ${story.topHeroHours} hours together. You won ${topHero.winRate}% of them.`
				)}
				{#if story.mainHero}
					{@const hero = story.mainHero}
					<dl class="reveal grid grid-cols-2 gap-2 sm:grid-cols-4" style="--delay: 340ms">
						{@render tile('Average KDA', `${hero.kills}/${hero.deaths}/${hero.assists}`)}
						{@render tile('Impact', `${hero.impact}`, `${signed(Math.round((hero.impact - totals.avgImpact) * 10) / 10)} vs your average`)}
						{@render tile('GPM', hero.gpm === null ? '—' : `${hero.gpm}`)}
						{@render tile('Best run', `${hero.winStreak} W`, 'in a row on it')}
					</dl>
					<div class="reveal flex flex-col gap-1" style="--delay: 420ms">
						<p class="text-xs tracking-wide text-zinc-400 uppercase">{topHero.name}, month by month</p>
						<HoverTip label="{topHero.name} games by month">
							<div class="flex h-16 items-end gap-1">
								{#each hero.monthly as games, month (month)}
									<button
										type="button"
										class="flex h-full flex-1 cursor-default items-end rounded-sm hover:bg-white/5 focus-visible:bg-white/10 focus-visible:outline-none"
										data-tip={month}
										aria-label="{monthNames[month]}: {games} games, {hero.monthlyWins[month]} won"
									>
										<span
											class="block w-full rounded-sm bg-[var(--accent)]"
											style:height="{games === 0 ? 4 : 10 + (games / Math.max(1, ...hero.monthly)) * 90}%"
											style:opacity={games === 0 ? 0.12 : 0.8}
										></span>
									</button>
								{/each}
							</div>
							{#snippet tip(month: number)}
								<p class="font-semibold text-white">{monthNames[month]}</p>
								<WinLoss games={hero.monthly[month]} wins={hero.monthlyWins[month]} />
							{/snippet}
						</HoverTip>
						<div class="flex gap-1 text-center text-[10px] text-zinc-500" aria-hidden="true">
							{#each monthNames as month}<span class="flex-1">{month[0]}</span>{/each}
						</div>
					</div>
					<p class="reveal text-sm text-zinc-400" style="--delay: 500ms">
						First picked on {shortDate(hero.firstPlayed)}{hero.role
							? `, mostly as ${getRoleName(hero.role)?.toLowerCase()}`
							: ''}.
						{#if hero.bestGame}
							Best game on it:
							<a href="/match/{hero.bestGame.matchId}" class="text-[var(--accent)] underline-offset-2 hover:underline"
								>{hero.bestGame.impact} impact, {shortDate(hero.bestGame.startTime)}</a
							>.
						{/if}
					</p>
				{/if}
				{#if summary.topHeroes.length > 1}
					<div class="reveal flex flex-wrap items-center gap-2" style="--delay: 580ms">
						<span class="text-sm text-zinc-400">Also on rotation:</span>
						{#each summary.topHeroes.slice(1, 5) as other (other.id)}
							<span class="flex items-center gap-1.5 rounded-lg bg-black/40 py-1 pr-2 pl-1 text-sm">
								<img src={other.img} alt="" class="h-6 w-10 rounded object-cover" />
								{other.name}
								<span class="tabular-nums text-zinc-500">{other.games}</span>
							</span>
						{/each}
					</div>
				{/if}
			</div>
			<div class="order-1 md:order-2">{@render heroStage(topHero.img, topHero.name)}</div>
		</div>
	{/if}
{/snippet}

{#snippet tile(label: string, value: string, note = '')}
	<div class="flex flex-col rounded-xl border border-white/10 bg-black/40 px-3 py-2 backdrop-blur">
		<dt class="text-[10px] tracking-wide text-zinc-500 uppercase">{label}</dt>
		<dd class="font-display text-lg font-bold tabular-nums">{value}</dd>
		{#if note}<dd class="text-[11px] text-zinc-400">{note}</dd>{/if}
	</div>
{/snippet}

{#snippet pool()}
	{@const newest = story.heroPool[story.heroPool.length - 1]}
	<div class="flex flex-wrap items-end gap-x-4 gap-y-1">
		<p class="reveal font-display text-7xl leading-none font-black text-[var(--accent)] md:text-8xl" style="--delay: 80ms">
			<CountUp value={story.heroPool.length} />
		</p>
		<p class="reveal pb-2 font-display text-2xl font-black text-zinc-500 uppercase md:text-3xl" style="--delay: 140ms">
			of {heroes.length} heroes
		</p>
	</div>
	<div class="reveal" style="--delay: 200ms">
		<HeroMosaic {heroes} played={story.heroPool} />
	</div>
	{#if newest && story.heroPool.length > 1}
		<p class="reveal text-sm text-zinc-300" style="--delay: 320ms">
			Hero number {story.heroPool.length}: <strong class="text-white">{newest.name}</strong>, first
			picked on {shortDate(newest.firstPlayed)}.
			{#if heroes.length - story.heroPool.length > 0}
				{heroes.length - story.heroPool.length} still to try.
			{:else}
				You played every hero. Respect.
			{/if}
		</p>
	{/if}
{/snippet}

{#snippet bestHeroSlide()}
	{#if bestHero}
		<div class="grid items-center gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:gap-10">
			<div class="order-2 flex flex-col gap-5 md:order-1">
				{@render headline(bestHero.name)}
				<p class="reveal font-display text-6xl font-black text-[var(--accent)]" style="--delay: 260ms">
					<CountUp value={bestHero.winRate} decimals={1} suffix="%" />
				</p>
				{@render lead(`won across ${bestHero.games} games. Maybe play it more?`, 360)}
			</div>
			<div class="order-1 md:order-2">{@render heroStage(bestHero.img, bestHero.name)}</div>
		</div>
	{/if}
{/snippet}

{#snippet role()}
	{@render withHero(story.roleHero?.img, story.roleHero?.name ?? '', roleBody)}
{/snippet}

{#snippet roleBody()}
	{#if topRole}
		<img src={getRoleIcon(topRole.role)} alt="" class="reveal h-24 w-24" style="--delay: 60ms" />
		{@render headline(getRoleName(topRole.role) ?? 'Flex')}
		{@render lead(
			`${Math.round((topRole.games / totals.games) * 100)}% of your games, at a ${topRole.winRate}% win rate.`
		)}
		{#if story.roleHero}
			<p class="reveal -mt-2 text-sm text-zinc-400" style="--delay: 340ms">
				Your go-to there: <strong class="text-white">{story.roleHero.name}</strong>, {story.roleHero.games}
				{story.roleHero.games === 1 ? 'game' : 'games'}.
			</p>
		{/if}
		<div class="reveal flex flex-col gap-2" style="--delay: 420ms">
			{#each summary.roles as entry (entry.role)}
				<div class="grid grid-cols-[1.5rem_7rem_minmax(0,1fr)_4.5rem] items-center gap-3 text-sm">
					<img src={getRoleIcon(entry.role)} alt="" class="h-5 w-5" />
					<span class="text-zinc-300">{getRoleName(entry.role)}</span>
					<span class="h-2 rounded-full bg-white/10">
						<span
							class="block h-full rounded-full {entry.role === topRole.role ? 'bg-[var(--accent)]' : 'bg-white/40'}"
							style:width="{(entry.games / topRole.games) * 100}%"
						></span>
					</span>
					<span class="text-right tabular-nums text-zinc-400">{entry.games}</span>
				</div>
			{/each}
		</div>
	{/if}
{/snippet}

{#snippet record()}
	<div class="reveal flex items-end gap-4 font-display font-black tabular-nums" style="--delay: 100ms">
		<span class="text-7xl text-green-400 md:text-9xl"><CountUp value={totals.wins} /></span>
		<span class="pb-3 text-3xl text-zinc-500 md:pb-5">–</span>
		<span class="text-7xl text-red-400 md:text-9xl"><CountUp value={totals.losses} /></span>
	</div>
	<p class="reveal -mt-2 text-sm tracking-wide text-zinc-400 uppercase" style="--delay: 160ms">
		Wins – losses
	</p>
	{@render headline(resultQuip(), 240)}
	{@render lead(
		`${totals.winRate}% win rate. ${totals.kills.toLocaleString('en-GB')} kills, ${totals.deaths.toLocaleString('en-GB')} deaths, ${totals.assists.toLocaleString('en-GB')} assists.`,
		380
	)}
	{#if story.previous}
		<p class="reveal text-sm text-zinc-400" style="--delay: 500ms">
			{signed(Math.round((totals.winRate - story.previous.winRate) * 10) / 10)} points on {previousLabel}.
		</p>
	{/if}
{/snippet}

{#snippet rankings()}
	{#if bestRanking?.rank === 1}
		<div class="relative h-0 w-40"><Sparks /></div>
	{/if}
	{#if bestRanking}
		{@render headline(
			bestRanking.rank === 1
				? `#1 for ${bestRanking.label.toLowerCase()}`
				: `${ordinal(bestRanking.rank)} for ${bestRanking.label.toLowerCase()}`
		)}
	{/if}
	{@render lead(`Ranked against the ${story.rankings[0]?.of ?? 0} players with ${STORY_POOL_GAMES}+ games.`)}
	<HoverTip class="reveal" label="Rankings">
		<ol class="flex flex-col gap-1" style="--delay: 380ms">
			{#each story.rankings as ranking, position (ranking.key)}
				<li>
					<button
						type="button"
						class="grid w-full cursor-default grid-cols-[minmax(0,9rem)_minmax(0,1fr)_4.5rem] items-center gap-3 rounded-lg px-2 py-1 text-left text-sm hover:bg-white/5 focus-visible:bg-white/10 focus-visible:outline-none md:grid-cols-[12rem_minmax(0,1fr)_5rem]"
						data-tip={position}
						aria-label="{ranking.label}: {ranking.rank} of {ranking.of}. Show leaderboard"
					>
					<span class="truncate text-zinc-300">{ranking.label}</span>
					<span class="relative h-2 rounded-full bg-white/10">
						<span
							class="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#0b0d11] bg-[var(--accent)]"
							style:left="{ranking.percentile * 100}%"
						></span>
					</span>
					<span class="text-right font-display font-bold tabular-nums">
						{ranking.rank}<span class="text-xs font-normal text-zinc-500">/{ranking.of}</span>
					</span>
					</button>
				</li>
			{/each}
		</ol>
		{#snippet tip(position: number)}
			{@const ranking = story.rankings[position]}
			<p class="mb-1.5 font-semibold text-white">{ranking.label}</p>
			<ol class="flex w-56 flex-col gap-0.5">
				{#each story.leaderboards[ranking.key] ?? [] as entry (entry.player.id)}
					<li
						class="grid grid-cols-[1.25rem_1rem_minmax(0,1fr)_auto] items-center gap-2 rounded px-1 {entry.player.id ===
						summary.player.id
							? 'bg-white/10 font-semibold text-white'
							: 'text-zinc-300'}"
					>
						<span class="text-right tabular-nums text-zinc-500">{entry.rank}</span>
						<img src={entry.player.image} alt="" class="h-4 w-4 rounded" />
						<span class="truncate">{entry.player.username}</span>
						<span class="tabular-nums">{entry.value}</span>
					</li>
				{/each}
			</ol>
		{/snippet}
	</HoverTip>
	<p class="reveal text-xs text-zinc-500" style="--delay: 480ms">
		Right is higher. For deaths, that isn’t a compliment. Hover or tap a row for the full leaderboard.
	</p>
{/snippet}

{#snippet bestGame()}
	{#if summary.bestGame}
		{@const game = story.bestGame}
		<div class="grid items-center gap-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:gap-10">
			<div class="order-2 flex flex-col gap-5 md:order-1">
				<p class="reveal font-display text-8xl leading-none font-black text-[var(--accent)] md:text-[7.5rem]" style="--delay: 80ms">
					<CountUp value={summary.bestGame.impact} />
				</p>
				{@render headline('impact. Your best game.', 200)}
				{#if game}
					{@const comparisons = [
						{ label: 'Kills', value: game.kills, average: story.perGame.kills },
						{ label: 'Deaths', value: game.deaths, average: story.perGame.deaths },
						{ label: 'Assists', value: game.assists, average: story.perGame.assists },
						{ label: 'GPM', value: game.gpm, average: story.perGame.gpm },
						{ label: 'Hero damage', value: game.heroDamage, average: story.perGame.heroDamage }
					].filter((row) => row.value !== null && row.average !== null && row.average > 0)}
					<p class="reveal -mt-2 text-sm text-zinc-400" style="--delay: 260ms">
						{Math.round((game.impact / Math.max(1, totals.avgImpact)) * 10) / 10}× your average impact of {totals.avgImpact}.
					</p>
					<div class="grid gap-4 lg:grid-cols-2">
					<GameTicket {game} label="Game of the year" class="reveal" style="--delay: 340ms" />
					<div class="reveal flex flex-col gap-1.5" style="--delay: 440ms">
						<p class="text-xs tracking-wide text-zinc-400 uppercase">That game vs your average</p>
						{#each comparisons as row (row.label)}
							{@const ratio = row.value! / row.average!}
							<div class="grid grid-cols-[5.5rem_minmax(0,1fr)_5rem] items-center gap-2 text-sm">
								<span class="text-zinc-300">{row.label}</span>
								<span class="relative h-2 rounded-full bg-white/10">
									<span
										class="absolute inset-y-0 left-0 rounded-full bg-[var(--accent)]"
										style:width="{Math.min(100, ratio * 50)}%"
									></span>
									<span class="absolute -top-1 h-4 w-0.5 bg-white/70" style="left: 50%;" title="Your average"></span>
								</span>
								<span class="text-right tabular-nums">
									{row.value!.toLocaleString('en-GB')}
									<span class="text-xs text-zinc-500">{Math.round(ratio * 10) / 10}×</span>
								</span>
							</div>
						{/each}
						<p class="text-[11px] text-zinc-500">The white line is your average game.</p>
					</div>
					</div>
				{/if}
				{#if summary.worstGame}
					<p class="reveal text-sm text-zinc-500" style="--delay: 540ms">
						And the one we don’t mention: {summary.worstGame.hero.name}, {summary.worstGame.impact} impact,
						{shortDate(summary.worstGame.startTime)}.
					</p>
				{/if}
			</div>
			<div class="order-1 md:order-2">
				{@render heroStage(summary.bestGame.hero.img, summary.bestGame.hero.name)}
			</div>
		</div>
	{/if}
{/snippet}

{#snippet streaks()}
	<div class="grid gap-6 md:grid-cols-2 md:gap-10">
	<div class="flex flex-col gap-5">
	{#if summary.winStreak}
		<p class="reveal relative w-fit font-display text-8xl leading-none font-black text-green-400 md:text-[7.5rem]" style="--delay: 80ms">
			<CountUp value={summary.winStreak.length} />
			{#if summary.winStreak.length >= 5}<Sparks />{/if}
		</p>
		{@render headline('wins in a row', 200)}
		{@render lead(
			`${shortDate(summary.winStreak.start)} to ${shortDate(summary.winStreak.end)}. Untouchable.`,
			320
		)}
		{#if story.winStreakGames.length > 0}
			{@render streakHeroes(story.winStreakGames, 'border-green-400', 400)}
		{/if}
	{/if}
	</div>
	{#if summary.lossStreak}
		<div class="reveal flex flex-col gap-3 border-t border-white/10 pt-4 md:justify-end md:border-t-0 md:border-l md:pt-0 md:pl-10" style="--delay: 600ms">
			<p class="font-display text-5xl leading-none font-black text-red-400 md:text-6xl">{summary.lossStreak.length}</p>
			<p class="font-display text-xl font-black uppercase">losses in a row</p>
			<p class="text-base text-zinc-300">
				{shortDate(summary.lossStreak.start)} to {shortDate(summary.lossStreak.end)}. You kept queueing anyway.
			</p>
			{#if story.lossStreakGames.length > 0}
				{@render streakHeroes(story.lossStreakGames, 'border-red-400', 0)}
			{/if}
		</div>
	{/if}
	</div>
	{#if story.form.results.length > 1}
		<div class="reveal flex flex-col gap-1.5" style="--delay: 500ms">
			<p class="text-xs tracking-wide text-zinc-400 uppercase">Your year, game by game</p>
			<div class="relative pt-5">
				<div class="flex h-10 items-stretch overflow-hidden rounded" aria-hidden="true">
					{#each story.form.results as result, position (position)}
						<span class="min-w-0 flex-1 {result === 'W' ? 'bg-green-500/70' : 'bg-red-500/60'}"></span>
					{/each}
				</div>
				{#each [
					{ start: story.form.winStreakStart, length: summary.winStreak?.length ?? 0, label: 'Best run', colour: 'text-green-300' },
					{ start: story.form.lossStreakStart, length: summary.lossStreak?.length ?? 0, label: 'Worst run', colour: 'text-red-300' }
				] as run (run.label)}
					{#if run.start !== null && run.length > 0}
						<span
							class="pointer-events-none absolute top-5 bottom-0 rounded-sm ring-2 ring-white"
							style:left="{(run.start / story.form.results.length) * 100}%"
							style:width="max(3px, {(run.length / story.form.results.length) * 100}%)"
						></span>
						<span
							class="absolute top-0 -translate-x-1/2 text-[10px] font-semibold whitespace-nowrap {run.colour}"
							style:left="clamp(2rem, {((run.start + run.length / 2) / story.form.results.length) * 100}%, calc(100% - 2rem))"
							>{run.label}</span
						>
					{/if}
				{/each}
			</div>
			<p class="text-xs text-zinc-500">
				{story.form.results.length.toLocaleString('en-GB')} games, January on the left. Green is a win.
			</p>
		</div>
	{/if}
{/snippet}

<!-- The heroes of a streak in order, with each game's KDA on hover or tap. -->
{#snippet streakHeroes(games: WrappedStreakGame[], ring: string, delay: number)}
	{@const shown = games.slice(0, 16)}
	{@const kills = games.reduce((sum, game) => sum + game.kills, 0)}
	{@const deaths = games.reduce((sum, game) => sum + game.deaths, 0)}
	{@const assists = games.reduce((sum, game) => sum + game.assists, 0)}
	<div class="reveal flex flex-col gap-2" style="--delay: {delay}ms">
		<HoverTip label="Heroes in the streak">
			<div class="flex flex-wrap gap-1.5">
				{#each shown as game, position (game.matchId)}
					<button
						type="button"
						data-tip={position}
						aria-label="{game.hero.name}, {game.won ? 'won' : 'lost'}, {game.kills}/{game.deaths}/{game.assists}"
						class="block h-9 w-9 cursor-default overflow-hidden rounded-md border-2 {ring}"
					>
						<img src={iconOf(game.hero.img)} alt="" class="h-full w-full object-cover" />
					</button>
				{/each}
				{#if games.length > shown.length}
					<span class="flex h-9 items-center px-1 text-xs text-zinc-400">+{games.length - shown.length}</span>
				{/if}
			</div>
			{#snippet tip(position: number)}
				{@const game = shown[position]}
				<p class="font-semibold text-white">Game {position + 1}: {game.hero.name}</p>
				<p class="tabular-nums">
					<span class={game.won ? 'text-green-400' : 'text-red-400'}>{game.won ? 'Won' : 'Lost'}</span>
					· {game.kills}/{game.deaths}/{game.assists}
				</p>
			{/snippet}
		</HoverTip>
		<p class="text-xs text-zinc-400 tabular-nums">
			{new Set(games.map((game) => game.hero.id)).size}
			{new Set(games.map((game) => game.hero.id)).size === 1 ? 'hero' : 'heroes'} · {kills}/{deaths}/{assists} across the run
		</p>
	</div>
{/snippet}

{#snippet people()}
	{#if partner}
		<div class="grid gap-6 md:grid-cols-2 md:items-center md:gap-12">
		<div class="flex flex-col gap-5">
		<div class="reveal flex items-center gap-3" style="--delay: 60ms">
			<img
				src={summary.player.image}
				alt=""
				class="h-24 w-24 rotate-[-4deg] rounded-2xl ring-4 ring-white/80 md:h-32 md:w-32"
			/>
			<span class="font-display text-4xl font-black text-[var(--accent)]" aria-hidden="true">+</span>
			<img
				src={partner.player.image}
				alt=""
				class="h-24 w-24 rotate-[4deg] rounded-2xl ring-4 ring-[var(--accent)] shadow-[0_0_40px_var(--accent)] md:h-32 md:w-32"
			/>
		</div>
		{@render headline(`You & ${partner.player.username}`)}
		{@render lead(
			`${partner.games} games together. ${story.partnerHours} hours side by side. ${partner.winRate}% won.`
		)}
		{#if story.partner}
			{@const detail = story.partner}
			<dl class="reveal grid grid-cols-2 gap-2 sm:grid-cols-3" style="--delay: 360ms">
				{#if detail.winRateWithout !== null}
					{@render tile(
						'Without them',
						`${detail.winRateWithout}%`,
						`${signed(Math.round((partner.winRate - detail.winRateWithout) * 10) / 10)} points with them`
					)}
				{/if}
				{#if detail.topHero}
					{@render tile('Your pick together', detail.topHero.name, `${detail.topHero.games} games`)}
				{/if}
				{@render tile('First together', shortDate(detail.first), `Latest ${shortDate(detail.last)}`)}
			</dl>
		{/if}
		</div>
		<div class="flex flex-col gap-5">
		{#if summary.topPartners.length > 1}
			<div class="reveal flex flex-col gap-1.5" style="--delay: 440ms">
				<p class="text-xs tracking-wide text-zinc-400 uppercase">Your squad</p>
				{#each summary.topPartners.slice(0, 5) as other (other.player.id)}
					<div class="grid grid-cols-[1.5rem_minmax(0,7rem)_minmax(0,1fr)_6rem] items-center gap-3 text-sm">
						<img src={other.player.image} alt="" class="h-6 w-6 rounded" />
						<span class="truncate text-zinc-200">{other.player.username}</span>
						<span class="h-2 rounded-full bg-white/10">
							<span
								class="block h-full rounded-full {other.player.id === partner.player.id ? 'bg-[var(--accent)]' : 'bg-white/40'}"
								style:width="{(other.games / partner.games) * 100}%"
							></span>
						</span>
						<span class="text-right text-xs tabular-nums text-zinc-400">{other.games} · {other.winRate}%</span>
					</div>
				{/each}
			</div>
		{/if}
		{#if summary.bestPartner && summary.bestPartner.player.id !== partner.player.id}
			<p class="reveal text-sm text-zinc-400" style="--delay: 520ms">
				Lucky charm: {summary.bestPartner.player.username}, {summary.bestPartner.winRate}% won together.
			</p>
		{/if}
		<div class="reveal flex flex-col gap-1.5" style="--delay: 600ms">
			<p class="text-xs tracking-wide text-zinc-400 uppercase">How you queued</p>
			<div class="grid grid-cols-5 gap-2">
				{#each story.stackSizes as games, size (size)}
					<div class="flex flex-col gap-1">
						<div class="flex h-14 items-end rounded bg-white/5">
							<div
								class="w-full rounded {size === stackPeak ? 'bg-[var(--accent)]' : 'bg-white/35'}"
								style:height="{games === 0 ? 0 : 8 + (games / Math.max(1, ...story.stackSizes)) * 92}%"
							></div>
						</div>
						<span class="text-center text-[11px] text-zinc-400">{stackNames[size]}</span>
						<span class="text-center text-xs font-semibold tabular-nums">{games}</span>
					</div>
				{/each}
			</div>
		</div>
		</div>
		</div>
	{/if}
{/snippet}

{#snippet card()}
	<!-- Main card in the middle, raised; the side cards fan out either side. -->
	<div class="flex flex-col gap-6 md:gap-8">
		<div class="reveal mx-auto grid w-full max-w-3xl grid-cols-3 items-end gap-2 md:gap-6" style="--delay: 80ms" data-story-ignore>
			{#each [1, 0, 2] as position (position)}
				{@const card = story.cards[position]}
				{#if card}
					<div
						class="relative transition-transform duration-300 {position === 0 ? '-translate-y-3 md:-translate-y-6' : ''} {selectedCard === position ? 'z-10 scale-105' : ''}"
					>
						<PlayerCard
							{card}
							hero={cardHeroes[position]}
							player={summary.player}
							year={story.year}
							label={position === 0 ? 'Your type' : 'Also'}
							foil={card.foil}
							flipped={handUp[position]}
							tilt={position === 1 ? -6 : position === 2 ? 6 : 0}
							onflip={() => flipCard(position)}
						/>
						{#if handUp[position]}
							<Sparks
								count={card.foil ? 48 : position === 0 ? 32 : 18}
								trigger={handFlips[position]}
							/>
						{/if}
					</div>
				{/if}
			{/each}
		</div>
		<div class="mx-auto flex w-full max-w-2xl flex-col gap-3 md:items-center md:text-center">
			{#if selectedCard !== null && story.cards[selectedCard]}
				{@const card = story.cards[selectedCard]}
				{#key selectedCard}
					<p class="reveal text-sm tracking-wide text-zinc-400 uppercase">
						{selectedCard === 0 ? 'You are' : 'You’re also'}
					</p>
					<h2
						class="reveal font-display text-4xl leading-[0.95] font-black text-[var(--accent)] uppercase md:text-6xl"
						style="--delay: 80ms"
					>
						{card.name}
					</h2>
					<p class="reveal text-lg text-zinc-200 italic" style="--delay: 160ms">{card.tagline}</p>
					<p class="reveal text-sm text-zinc-400" style="--delay: 220ms">{card.evidence}</p>
					{#if card.foil}
						<p class="reveal text-sm font-semibold text-zinc-200" style="--delay: 260ms">
							1 of 1: the only foil {card.name} in the group this year.
						</p>
					{/if}
				{/key}
				{#if cardsUp < story.cards.length}
					<p class="text-sm text-zinc-500">
						{story.cards.length - cardsUp} still face down.
					</p>
				{:else if summary.personas.length > 0}
					<ul class="reveal flex flex-wrap gap-2 md:justify-center" style="--delay: 300ms" aria-label="Also">
						{#each summary.personas as persona (persona.key)}
							<li class="rounded-full border border-white/15 px-3 py-1 text-xs text-zinc-300">{persona.label}</li>
						{/each}
					</ul>
				{/if}
			{:else}
				{@render headline('Three cards. Face down.', 120)}
				{@render lead(
					'The middle one is your type, and most people get one nobody else has. The other two are what else your year says about you. Tap to flip.',
					240
				)}
			{/if}
		</div>
	</div>
{/snippet}

{#snippet share()}
	<div class="grid items-center gap-8 md:grid-cols-[minmax(0,1fr)_auto] md:gap-12">
		<div class="order-2 flex flex-col gap-5 md:order-1">
			{@render headline('Your year on one card.')}
			{@render lead('Your type, your numbers and your top five heroes. Post it in the group chat and wait.')}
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
					<div class="absolute inset-0 flex items-center justify-center text-sm text-zinc-500">Dealing your card…</div>
				{/if}
				<img
					src={summaryUrl}
					alt="{name}’s Wrapped {story.year} summary card"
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
	{#if summary.topHeroes.length > 1}
		<div class="grid items-center gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-10">
			<div class="order-2 flex flex-col gap-5 md:order-1">{@render outroBody()}</div>
			<!-- The year's top three heroes, the main one in front. -->
			<div class="order-1 flex items-end justify-center md:order-2" aria-hidden="true">
				{#each [1, 0, 2] as position (position)}
					{@const hero = summary.topHeroes[position]}
					{@const slug = slugOf(hero?.img)}
					{#if hero && slug}
						<div
							class="reveal {position === 0
								? 'z-10 w-[40vw] max-w-[16rem]'
								: '-mx-[6vw] w-[30vw] max-w-[12rem] md:-mx-10'}"
							style="--delay: {position === 0 ? 120 : 260}ms"
						>
							<HeroRender {slug} alt="" class="w-full" />
						</div>
					{/if}
				{/each}
			</div>
		</div>
	{:else}
		{@render withHero(topHero?.img, topHero?.name ?? '', outroBody)}
	{/if}
{/snippet}

{#snippet outroBody()}
	{@render headline(story.isComplete ? `See you in ${story.year + 1}.` : `${story.year} isn’t over yet.`)}
	{@render lead(story.isComplete ? 'Same time next year. Same stack, hopefully.' : 'There’s still time. Go queue.')}
	<div
		class="reveal flex flex-wrap items-center gap-4 rounded-2xl border border-white/10 bg-black/50 p-4 backdrop-blur"
		style="--delay: 360ms"
	>
		<img src={summary.player.image} alt="" class="h-14 w-14 rounded-xl ring-2 ring-[var(--accent)]" />
		<div class="flex min-w-0 flex-col">
			<span class="font-display text-lg font-bold">{name}</span>
			<span class="text-sm text-[var(--accent)]">{story.archetype.name}</span>
		</div>
		<dl class="ml-auto grid grid-cols-3 gap-4 text-center">
			<div><dt class="text-[10px] text-zinc-500 uppercase">Games</dt><dd class="font-display font-bold tabular-nums">{totals.games}</dd></div>
			<div><dt class="text-[10px] text-zinc-500 uppercase">Won</dt><dd class="font-display font-bold tabular-nums">{totals.winRate}%</dd></div>
			<div><dt class="text-[10px] text-zinc-500 uppercase">Main</dt><dd class="font-display font-bold">{topHero?.name ?? '—'}</dd></div>
		</dl>
	</div>
	<div class="reveal flex flex-wrap gap-2" style="--delay: 460ms">
		<button
			type="button"
			onclick={copyLink}
			class="flex h-11 items-center gap-2 rounded-full bg-[var(--accent)] px-5 font-display text-sm font-bold text-zinc-950 hover:opacity-90"
		>
			{#if copied}<Check class="h-4 w-4" /> Copied{:else}<Link class="h-4 w-4" /> Copy link{/if}
		</button>
		<button
			type="button"
			onclick={() => {
				handUp = [false, false, false];
				selectedCard = null;
				index = 0;
			}}
			class="flex h-11 items-center gap-2 rounded-full bg-white/10 px-5 font-display text-sm font-bold hover:bg-white/20"
		>
			<RotateCcw class="h-4 w-4" /> Replay
		</button>
		<a
			href="/wrapped/{story.year}?player={summary.player.id}"
			class="flex h-11 items-center gap-2 rounded-full bg-white/10 px-5 font-display text-sm font-bold hover:bg-white/20"
			>Full breakdown</a
		>
		<a
			href="/wrapped/{story.year}"
			class="flex h-11 items-center gap-2 rounded-full bg-white/10 px-5 font-display text-sm font-bold hover:bg-white/20"
			>Group Wrapped</a
		>
	</div>
{/snippet}

<StoryDeck
	count={slides.length}
	bind:index
	accent={current.accent}
	title="Wrapped {story.year} · {name}"
	slideLabel="Slide {index + 1} of {slides.length}: {current.label}"
	closeHref="/wrapped/{story.year}?player={summary.player.id}"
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
