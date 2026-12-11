<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import { page } from '$app/state';
	import { replaceState } from '$app/navigation';
	import { Check, Link, RotateCcw, ArrowUpRight } from 'lucide-svelte';
	import { getRoleIcon, getRoleName } from '$lib/functions';
	import { STORY_POOL_GAMES, type WrappedStory } from '$lib/wrapped-story';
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
	import { getHeroRender, getHeroSlug } from '$lib/hero-assets';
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
	let foilLabel = $derived(
		story.rankings.find((ranking) => ranking.key === story.foil[0])?.label.toLowerCase() ?? null
	);
	let cardsUp = $derived(handUp.filter(Boolean).length);

	const flipCard = (position: number) => {
		if (!handUp[position]) {
			handUp[position] = true;
			handFlips[position] += 1;
		}
		selectedCard = position;
	};

	const shortDate = (timestamp: number) => formatDayMonth(timestamp);
	const duration = (seconds: number) =>
		`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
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
				content: streaks
			},
			partner && {
				id: 'people',
				accent: accents.cyan,
				kicker: 'Your people',
				label: `You played most with ${partner.player.username}`,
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
	{@render headline(shortDate(story.firstGame.startTime))}
	{@render lead(
		`Your first game of ${story.year}: ${story.firstGame.hero.name}, ${getRoleName(story.firstGame.role)?.toLowerCase() ?? 'any position'}. You ${story.firstGame.won ? 'won it' : 'lost it'}, going ${story.firstGame.kills}/${story.firstGame.deaths}/${story.firstGame.assists}.`
	)}
	<a
		href="/match/{story.firstGame.matchId}"
		class="reveal flex w-fit items-center gap-3 rounded-xl border border-white/10 bg-black/40 p-2 pr-4 backdrop-blur hover:border-[var(--accent)]"
		style="--delay: 400ms"
	>
		<img src={story.firstGame.hero.img} alt="" class="h-12 w-20 rounded-lg object-cover" />
		<span class="font-display text-sm font-semibold">{story.firstGame.hero.name}</span>
		<span
			class="rounded px-1.5 py-0.5 text-xs font-bold {story.firstGame.won
				? 'bg-green-500/20 text-green-400'
				: 'bg-red-500/20 text-red-400'}">{story.firstGame.won ? 'Won' : 'Lost'}</span
		>
	</a>
	{#if story.lastGame.matchId !== story.firstGame.matchId}
		<p class="reveal text-sm text-zinc-400" style="--delay: 520ms">
			Most recently: {story.lastGame.hero.name} on {shortDate(story.lastGame.startTime)}.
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
			<YearHeatmap year={story.year} daily={story.daily} dataThrough={story.dataThrough} />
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
		<div class="reveal grid gap-0.5" style="grid-template-columns: repeat(24, minmax(0, 1fr)); --delay: 360ms" aria-hidden="true">
			{#each summary.hourly as value}
				<div
					class="h-10 rounded-sm bg-[var(--accent)]"
					style:opacity={value === 0 ? 0.08 : 0.2 + (value / Math.max(1, ...summary.hourly)) * 0.8}
				></div>
			{/each}
		</div>
		<p class="reveal text-sm text-zinc-400" style="--delay: 460ms">
			Game start times, UK time. {lateShare}% of your games started after midnight.
		</p>
	{/if}
{/snippet}

{#snippet main()}
	{#if topHero}
		<div class="grid items-center gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:gap-10">
			<div class="order-2 flex flex-col gap-5 md:order-1">
				{@render headline(topHero.name)}
				{@render lead(
					`${topHero.games} games and ${story.topHeroHours} hours together. You won ${topHero.winRate}% of them.`
				)}
				{#if summary.topHeroes.length > 1}
					<div class="reveal flex flex-wrap items-center gap-2" style="--delay: 420ms">
						<span class="text-sm text-zinc-400">Also on rotation:</span>
						{#each summary.topHeroes.slice(1, 5) as hero (hero.id)}
							<span class="flex items-center gap-1.5 rounded-lg bg-black/40 py-1 pr-2 pl-1 text-sm">
								<img src={hero.img} alt="" class="h-6 w-10 rounded object-cover" />
								{hero.name}
							</span>
						{/each}
					</div>
				{/if}
			</div>
			<div class="order-1 md:order-2">{@render heroStage(topHero.img, topHero.name)}</div>
		</div>
	{/if}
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
	<ol class="reveal flex flex-col gap-2.5" style="--delay: 380ms">
		{#each story.rankings as ranking (ranking.key)}
			<li class="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)_4.5rem] items-center gap-3 text-sm md:grid-cols-[12rem_minmax(0,1fr)_5rem]">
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
			</li>
		{/each}
	</ol>
	<p class="reveal text-xs text-zinc-500" style="--delay: 480ms">Right is higher. For deaths, that isn’t a compliment.</p>
{/snippet}

{#snippet bestGame()}
	{#if summary.bestGame}
		<div class="grid items-center gap-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:gap-10">
			<div class="order-2 flex flex-col gap-5 md:order-1">
				<p class="reveal font-display text-8xl leading-none font-black text-[var(--accent)] md:text-[9rem]" style="--delay: 80ms">
					<CountUp value={summary.bestGame.impact} />
				</p>
				{@render headline('impact. Your best game.', 200)}
				<a
					href="/match/{summary.bestGame.matchId}"
					class="reveal flex flex-wrap items-center gap-4 rounded-2xl border border-white/10 bg-black/40 p-3 backdrop-blur hover:border-[var(--accent)]"
					style="--delay: 360ms"
				>
					<span class="flex flex-col">
						<span class="font-display text-lg font-bold">{summary.bestGame.hero.name}</span>
						<span class="text-sm text-zinc-400">
							{shortDate(summary.bestGame.startTime)} · {duration(summary.bestGame.duration)} ·
							{summary.bestGame.kills}/{summary.bestGame.deaths}/{summary.bestGame.assists}
						</span>
					</span>
					<span
						class="rounded px-2 py-1 text-xs font-bold {summary.bestGame.won
							? 'bg-green-500/20 text-green-400'
							: 'bg-red-500/20 text-red-400'}">{summary.bestGame.won ? 'Won' : 'Lost'}</span
					>
					<span class="ml-auto flex items-center gap-1 text-sm text-[var(--accent)]"
						>Open match <ArrowUpRight class="h-4 w-4" /></span
					>
				</a>
				{#if summary.worstGame}
					<p class="reveal text-sm text-zinc-500" style="--delay: 480ms">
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
	{#if summary.winStreak}
		<p class="reveal relative w-fit font-display text-8xl leading-none font-black text-green-400 md:text-[9rem]" style="--delay: 80ms">
			<CountUp value={summary.winStreak.length} />
			{#if summary.winStreak.length >= 5}<Sparks />{/if}
		</p>
		{@render headline('wins in a row', 200)}
		{@render lead(
			`${shortDate(summary.winStreak.start)} to ${shortDate(summary.winStreak.end)}. Untouchable.`,
			320
		)}
	{/if}
	{#if summary.lossStreak}
		<p class="reveal mt-4 max-w-xl border-t border-white/10 pt-4 text-base text-zinc-300" style="--delay: 460ms">
			And the <strong class="text-red-400">{summary.lossStreak.length}-game</strong> slide from
			{shortDate(summary.lossStreak.start)} to {shortDate(summary.lossStreak.end)}. You kept queueing anyway.
		</p>
	{/if}
{/snippet}

{#snippet people()}
	{#if partner}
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
		{#if summary.topPartners.length > 1}
			<div class="reveal flex flex-wrap gap-2" style="--delay: 420ms">
				{#each summary.topPartners.slice(1, 5) as other (other.player.id)}
					<span class="flex items-center gap-2 rounded-lg bg-black/40 py-1 pr-3 pl-1 text-sm">
						<img src={other.player.image} alt="" class="h-6 w-6 rounded" />
						{other.player.username}
						<span class="tabular-nums text-zinc-500">{other.games}</span>
					</span>
				{/each}
			</div>
		{/if}
		{#if summary.bestPartner && summary.bestPartner.player.id !== partner.player.id}
			<p class="reveal text-sm text-zinc-400" style="--delay: 520ms">
				Lucky charm: {summary.bestPartner.player.username}, {summary.bestPartner.winRate}% won together.
			</p>
		{/if}
		<p class="reveal text-sm text-zinc-500" style="--delay: 600ms">
			{Math.round((summary.soloGames / Math.max(1, totals.games)) * 100)}% of your games had no other tracked player.
		</p>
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
							foilLabel={position === 0 ? foilLabel : null}
							flipped={handUp[position]}
							tilt={position === 1 ? -6 : position === 2 ? 6 : 0}
							onflip={() => flipCard(position)}
						/>
						{#if handUp[position]}
							<Sparks
								count={position === 0 ? (foilLabel ? 48 : 32) : 18}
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
