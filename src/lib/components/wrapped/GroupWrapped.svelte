<script lang="ts">
	import { WRAPPED_THRESHOLDS, type WrappedReport } from '$lib/wrapped';
	import Chapter from './Chapter.svelte';
	import HeadlineStat from './HeadlineStat.svelte';
	import MonthBars from './MonthBars.svelte';
	import HourStrip from './HourStrip.svelte';
	import HeroList from './HeroList.svelte';
	import AwardCard from './AwardCard.svelte';
	import CardDeck from './CardDeck.svelte';
	import StoryBanner from './StoryBanner.svelte';
	import { currentPlayer } from '$lib/current-player';
	import { formatHourRange, formatIsoDate, formatNumber, monthNames } from './format';

	type Props = {
		report: WrappedReport;
	};

	let { report }: Props = $props();

	let group = $derived(report.group);
	let totals = $derived(group.totals);
	let previous = $derived(group.previousTotals);
	let peakHour = $derived(
		group.hourly.reduce((best, value, hour) => (value > group.hourly[best] ? hour : best), 0)
	);
	let mine = $derived(
		$currentPlayer === null
			? null
			: (report.players.find((entry) => entry.player.id === $currentPlayer) ?? null)
	);
	let comparisonNote = $derived(
		group.previousComparison === 'year-to-date'
			? `Changes compare with the same point in ${report.year - 1}.`
			: `Changes compare with ${report.year - 1}.`
	);
</script>

<div class="flex flex-col gap-4">
	<div class="grid gap-3 {mine ? 'lg:grid-cols-[3fr_2fr]' : ''}">
		<StoryBanner
			href="/wrapped/{report.year}/group"
			title="Play the group's Wrapped"
			description="Rivalries, stacks, awards and a card to share."
			avatars={report.players.slice(0, 4).map((entry) => entry.player.image)}
			heroImg={group.topHeroes[0]?.img}
		/>
		{#if mine}
			<StoryBanner
				href="/wrapped/{report.year}/{mine.player.id}"
				title="Play your Wrapped"
				description="Your year as {mine.player.username}, and your player card."
				avatars={[mine.player.image]}
				heroImg={mine.topHeroes[0]?.img}
				compact
			/>
		{/if}
	</div>
	<Chapter id="numbers" index={1} eyebrow="The year in numbers" title="{report.year} for the group">
		<div class="grid grid-cols-2 gap-3 md:grid-cols-4">
			<div class="col-span-2">
				<HeadlineStat
					size="lg"
					label="Games played"
					value={formatNumber(totals.games)}
					delta={previous ? { value: totals.games - previous.games } : null}
					detail="{formatNumber(totals.appearances)} appearances"
				/>
			</div>
			<HeadlineStat
				label="Hours"
				value={formatNumber(totals.hours)}
				delta={previous ? { value: totals.hours - previous.hours } : null}
			/>
			<HeadlineStat
				label="Win rate"
				value="{totals.winRate}%"
				delta={previous ? { value: Math.round((totals.winRate - previous.winRate) * 10) / 10, suffix: 'pp' } : null}
				detail="{formatNumber(totals.wins)} team wins"
			/>
			<HeadlineStat label="Active players" value={String(totals.activePlayers)} />
			<HeadlineStat label="Heroes played" value={String(totals.heroesPlayed)} />
			<HeadlineStat
				label="Average impact"
				value={String(totals.avgImpact)}
				delta={previous ? { value: Math.round((totals.avgImpact - previous.avgImpact) * 10) / 10 } : null}
			/>
			<HeadlineStat
				label="Days of Dota"
				value={formatNumber(Math.round((totals.hours / 24) * 10) / 10)}
				detail="game time, end to end"
			/>
		</div>
		{#if previous}
			<p class="mt-3 text-xs text-muted-foreground">{comparisonNote}</p>
		{/if}
	</Chapter>

	<Chapter id="calendar" index={2} eyebrow="When we played" title="The Dota calendar">
		<div class="grid gap-6 lg:grid-cols-[2fr_1fr]">
			<MonthBars values={group.monthly} highlight={group.busiestMonth} label="Games per month" />
			<div class="flex flex-col gap-3">
				{#if group.busiestMonth !== null}
					<HeadlineStat
						label="Busiest month"
						value={monthNames[group.busiestMonth]}
						detail="{group.monthly[group.busiestMonth]} games"
					/>
				{/if}
				{#if group.busiestDay}
					<HeadlineStat
						label="Busiest day"
						value="{group.busiestDay.games} games"
						detail={formatIsoDate(group.busiestDay.date)}
					/>
				{/if}
			</div>
		</div>
		<div class="mt-6">
			<HourStrip
				values={group.hourly}
				label="Game start times (UK time) · peak {formatHourRange(peakHour)}"
			/>
		</div>
	</Chapter>

	<Chapter id="heroes" index={3} eyebrow="The meta" title="Most played heroes">
		{#if group.topHeroes.length > 0}
			<div class="grid gap-x-8 md:grid-cols-2">
				<HeroList heroes={group.topHeroes.slice(0, 5)} />
				<HeroList heroes={group.topHeroes.slice(5, 10)} start={5} />
			</div>
		{:else}
			<p class="text-sm text-muted-foreground">No heroes played yet.</p>
		{/if}
	</Chapter>

	<Chapter id="stacks" index={4} eyebrow="Party up" title="Stacks of the year">
		<div class="grid gap-4 lg:grid-cols-[2fr_1fr]">
			<div class="flex flex-col gap-1.5">
				<span class="text-xs font-medium uppercase tracking-wide text-muted-foreground"
					>Most frequent lineups</span
				>
				{#each group.topStacks as stack, index}
					<div
						class="grid grid-cols-[1.25rem_minmax(0,1fr)_auto] items-center gap-2 rounded-sm border-b border-zinc-900 py-2"
					>
						<span class="text-right text-xs tabular-nums text-zinc-500">{index + 1}</span>
						<span class="flex min-w-0 flex-wrap items-center gap-1.5">
							{#each stack.players as player (player.id)}
								<a
									href="/player/{player.id}"
									class="flex items-center gap-1 rounded-sm bg-zinc-900 py-0.5 pr-2 pl-0.5 text-xs hover:bg-zinc-800"
								>
									<img src={player.image} alt="" class="h-5 w-5 rounded-sm" />
									{player.username}
								</a>
							{/each}
						</span>
						<span class="flex flex-col items-end text-xs tabular-nums">
							<span class="text-foreground">{stack.games} games</span>
							<span class={stack.winRate >= 50 ? 'text-green-500' : 'text-red-400'}
								>{stack.winRate}% won</span
							>
						</span>
					</div>
				{:else}
					<p class="text-sm text-muted-foreground">No lineup played {WRAPPED_THRESHOLDS.stackGames} games together yet.</p>
				{/each}
			</div>
			{#if group.bestDuo}
				<div class="flex flex-col gap-2 self-start rounded-md border border-amber-400/40 bg-amber-500/[0.06] p-4">
					<span class="text-xs font-medium uppercase tracking-wide text-amber-200">Duo of the year</span>
					<div class="flex items-center gap-2">
						{#each group.bestDuo.players as player (player.id)}
							<img src={player.image} alt="" class="h-10 w-10 rounded-sm ring-1 ring-zinc-800" />
						{/each}
					</div>
					<span class="text-lg font-semibold text-foreground">
						{group.bestDuo.players.map((player) => player.username).join(' & ')}
					</span>
					<span class="text-sm tabular-nums text-zinc-300">
						{group.bestDuo.winRate}% across {group.bestDuo.games} games together
					</span>
					<span class="text-xs text-muted-foreground">Best win rate among pairs with {WRAPPED_THRESHOLDS.duoGames}+ games.</span>
				</div>
			{/if}
		</div>
	</Chapter>

	<Chapter id="awards" index={5} eyebrow="Awards" title="The {report.year} honours">
		{#if group.awards.length > 0}
			<div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
				{#each group.awards as award (award.key)}
					<AwardCard {award} />
				{/each}
			</div>
		{:else}
			<p class="text-sm text-muted-foreground">Not enough games for awards yet.</p>
		{/if}
	</Chapter>
	<Chapter id="cards" index={6} eyebrow="Your turn" title="Pick a card">
		<p class="mb-4 max-w-prose text-sm text-muted-foreground">
			Everyone with a game in {report.year} has a face-down player card. Open one for a personal,
			screen-by-screen Wrapped and find out which player type it hides.
		</p>
		<CardDeck year={report.year} players={report.players} currentPlayerId={$currentPlayer} />
	</Chapter>
</div>
