<script lang="ts">
	import { getRoleIcon, getRoleName } from '$lib/functions';
	import { WRAPPED_THRESHOLDS, type WrappedPlayer, type WrappedReport } from '$lib/wrapped';
	import Chapter from './Chapter.svelte';
	import HeadlineStat from './HeadlineStat.svelte';
	import MonthBars from './MonthBars.svelte';
	import HourStrip from './HourStrip.svelte';
	import HeroList from './HeroList.svelte';
	import GameCard from './GameCard.svelte';
	import { formatDayMonth, formatHourRange, formatNumber, monthNames, ordinal } from './format';

	type Props = {
		report: WrappedReport;
		wrapped: WrappedPlayer;
	};

	let { report, wrapped }: Props = $props();

	let totals = $derived(wrapped.totals);
	let topRole = $derived(wrapped.roles[0]);
	let maxRoleGames = $derived(Math.max(1, ...wrapped.roles.map((role) => role.games)));
	let soloShare = $derived(Math.round((wrapped.soloGames / Math.max(1, totals.games)) * 100));
</script>

<div class="flex flex-col gap-4">
	<a
		href="/wrapped/{report.year}/{wrapped.player.id}"
		class="story-banner group flex items-center gap-4 overflow-hidden rounded-lg border border-purple-500/50 p-4 outline-none hover:border-purple-400 focus-visible:ring-2 focus-visible:ring-ring md:p-5"
	>
		<span
			class="banner-card flex aspect-[5/7] w-14 shrink-0 items-center justify-center rounded-md border border-purple-400 transition-transform group-hover:-rotate-6 md:w-16"
			aria-hidden="true"
		>
			<img src={wrapped.player.image} alt="" class="h-8 w-8 rounded" />
		</span>
		<span class="flex min-w-0 flex-col">
			<span class="font-display text-lg font-semibold text-foreground md:text-xl"
				>Play {wrapped.player.username}'s Wrapped</span
			>
			<span class="text-sm text-muted-foreground"
				>Screen by screen, with a player card to flip at the end.</span
			>
		</span>
		<span
			class="ml-auto shrink-0 rounded-full bg-purple-500 px-4 py-2 font-display text-sm font-semibold text-white"
			>Play</span
		>
	</a>
	<Chapter
		id="you"
		index={1}
		eyebrow="Your year"
		title="{wrapped.player.username}'s {report.year}"
	>
		<div class="flex flex-col gap-4">
			<div class="flex flex-wrap items-center gap-3">
				<img
					src={wrapped.player.image}
					alt=""
					class="h-14 w-14 rounded-md ring-1 ring-zinc-700"
				/>
				<p class="max-w-prose text-sm text-zinc-300">
					You were the <strong class="text-foreground">{ordinal(wrapped.activityRank)}</strong> most
					active of {wrapped.activityRankOf} players, appearing in
					<strong class="text-foreground">{wrapped.shareOfGroupGames}%</strong> of the group's games.
				</p>
			</div>
			{#if wrapped.personas.length > 0}
				<ul class="flex flex-wrap gap-2" aria-label="Your play style">
					{#each wrapped.personas as persona (persona.key)}
						<li class="flex flex-col rounded-md border border-zinc-700 bg-zinc-900 px-3 py-1.5">
							<span class="font-display text-sm font-semibold text-foreground">{persona.label}</span>
							<span class="text-xs text-muted-foreground">{persona.description}</span>
						</li>
					{/each}
				</ul>
			{/if}
			<div class="grid grid-cols-2 gap-3 md:grid-cols-4">
				<div class="col-span-2">
					<HeadlineStat
						size="lg"
						label="Games played"
						value={formatNumber(totals.games)}
						detail="{formatNumber(totals.hours)} hours in game"
					/>
				</div>
				<HeadlineStat
					label="Win rate"
					value="{totals.winRate}%"
					detail="{totals.wins}–{totals.losses}"
				/>
				<HeadlineStat label="Average impact" value={String(totals.avgImpact)} />
				<HeadlineStat label="KDA" value={String(totals.kda)} />
				<HeadlineStat label="Kills" value={formatNumber(totals.kills)} />
				<HeadlineStat label="Deaths" value={formatNumber(totals.deaths)} />
				<HeadlineStat label="Assists" value={formatNumber(totals.assists)} />
			</div>
		</div>
	</Chapter>

	<Chapter id="your-heroes" index={2} eyebrow="Your heroes" title="What you played">
		<div class="grid gap-6 lg:grid-cols-[3fr_2fr]">
			<div class="flex flex-col gap-2">
				<span class="text-xs font-medium uppercase tracking-wide text-muted-foreground"
					>Most played · {totals.heroesPlayed} heroes in total</span
				>
				<HeroList heroes={wrapped.topHeroes} />
			</div>
			<div class="flex flex-col gap-3">
				{#if wrapped.bestHero}
					<a
						href="/heroes/{wrapped.bestHero.id}"
						class="flex flex-col gap-2 rounded-md border border-amber-400/40 bg-amber-500/[0.06] p-3 hover:border-amber-300/60"
					>
						<span class="text-xs font-medium uppercase tracking-wide text-amber-200"
							>Best hero</span
						>
						<div class="flex items-center gap-3">
							<img
								src={wrapped.bestHero.img}
								alt=""
								class="h-12 w-20 rounded-sm object-cover ring-1 ring-zinc-800"
							/>
							<div class="flex flex-col">
								<span class="text-lg font-semibold text-foreground">{wrapped.bestHero.name}</span>
								<span class="text-sm tabular-nums text-zinc-300"
									>{wrapped.bestHero.winRate}% in {wrapped.bestHero.games} games</span
								>
							</div>
						</div>
						<span class="text-xs text-muted-foreground">Highest win rate with {WRAPPED_THRESHOLDS.bestHeroGames}+ games.</span>
					</a>
				{/if}
				<div class="flex flex-col gap-2">
					<span class="text-xs font-medium uppercase tracking-wide text-muted-foreground"
						>Positions</span
					>
					{#each wrapped.roles as role (role.role)}
						<div class="grid grid-cols-[1.5rem_6.5rem_minmax(0,1fr)_auto] items-center gap-2 text-sm">
							<img src={getRoleIcon(role.role)} alt="" class="h-5 w-5" />
							<span class="text-zinc-300">{getRoleName(role.role)}</span>
							<span class="h-1.5 rounded-full bg-zinc-900">
								<span
									class="block h-full rounded-full {role.role === topRole?.role
										? 'bg-sky-500'
										: 'bg-zinc-500'}"
									style:width="{(role.games / maxRoleGames) * 100}%"
								></span>
							</span>
							<span class="text-right text-xs tabular-nums text-muted-foreground"
								>{role.games} · {role.winRate}%</span
							>
						</div>
					{/each}
				</div>
			</div>
		</div>
	</Chapter>

	<Chapter id="your-games" index={3} eyebrow="Your moments" title="Games to remember">
		<div class="grid gap-3 md:grid-cols-3">
			{#if wrapped.bestGame}<GameCard label="Best game" game={wrapped.bestGame} />{/if}
			{#if wrapped.longestGame}<GameCard label="Longest game" game={wrapped.longestGame} />{/if}
			{#if wrapped.worstGame}<GameCard label="One to forget" game={wrapped.worstGame} />{/if}
		</div>
		<div class="mt-3 grid gap-3 sm:grid-cols-2">
			<HeadlineStat
				label="Longest winning streak"
				value={wrapped.winStreak ? `${wrapped.winStreak.length} wins` : '—'}
				detail={wrapped.winStreak
					? `${formatDayMonth(wrapped.winStreak.start)} – ${formatDayMonth(wrapped.winStreak.end)}`
					: 'No back-to-back wins'}
			/>
			<HeadlineStat
				label="Longest losing streak"
				value={wrapped.lossStreak ? `${wrapped.lossStreak.length} losses` : '—'}
				detail={wrapped.lossStreak
					? `${formatDayMonth(wrapped.lossStreak.start)} – ${formatDayMonth(wrapped.lossStreak.end)}`
					: 'No back-to-back losses'}
			/>
		</div>
	</Chapter>

	<Chapter id="your-calendar" index={4} eyebrow="Your calendar" title="When you played">
		<div class="grid gap-6 lg:grid-cols-[2fr_1fr]">
			<MonthBars values={wrapped.monthly} highlight={wrapped.busiestMonth} label="Games per month" />
			<div class="flex flex-col gap-3">
				{#if wrapped.busiestMonth !== null}
					<HeadlineStat
						label="Busiest month"
						value={monthNames[wrapped.busiestMonth]}
						detail="{wrapped.monthly[wrapped.busiestMonth]} games"
					/>
				{/if}
				{#if wrapped.favouriteHour !== null}
					<HeadlineStat
						label="Favourite start time"
						value={formatHourRange(wrapped.favouriteHour)}
						detail="UK time"
					/>
				{/if}
			</div>
		</div>
		<div class="mt-6">
			<HourStrip values={wrapped.hourly} label="Game start times (UK time)" />
		</div>
	</Chapter>

	<Chapter id="your-stack" index={5} eyebrow="Your people" title="Who you played with">
		<div class="grid gap-6 lg:grid-cols-[3fr_2fr]">
			<div class="flex flex-col gap-1.5">
				<span class="text-xs font-medium uppercase tracking-wide text-muted-foreground"
					>Most games together</span
				>
				{#each wrapped.topPartners as partner (partner.player.id)}
					<a
						href="/player/{partner.player.id}"
						class="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-2 rounded-sm px-1 py-1 hover:bg-zinc-900/60"
					>
						<img src={partner.player.image} alt="" class="h-8 w-8 rounded-sm" />
						<span class="truncate text-sm font-medium text-foreground">{partner.player.username}</span>
						<span class="flex flex-col items-end text-xs tabular-nums">
							<span class="text-foreground">{partner.games} games</span>
							<span class={partner.winRate >= 50 ? 'text-green-500' : 'text-red-400'}
								>{partner.winRate}% won</span
							>
						</span>
					</a>
				{:else}
					<p class="text-sm text-muted-foreground">No games with other tracked players.</p>
				{/each}
			</div>
			<div class="flex flex-col gap-3">
				{#if wrapped.bestPartner}
					<div class="flex flex-col gap-2 rounded-md border border-amber-400/40 bg-amber-500/[0.06] p-3">
						<span class="text-xs font-medium uppercase tracking-wide text-amber-200"
							>Best partner</span
						>
						<div class="flex items-center gap-3">
							<img src={wrapped.bestPartner.player.image} alt="" class="h-10 w-10 rounded-sm" />
							<span class="text-lg font-semibold text-foreground"
								>{wrapped.bestPartner.player.username}</span
							>
						</div>
						<span class="text-sm tabular-nums text-zinc-300"
							>{wrapped.bestPartner.winRate}% across {wrapped.bestPartner.games} games</span
						>
						<span class="text-xs text-muted-foreground">Highest win rate with {WRAPPED_THRESHOLDS.partnerGames}+ games together.</span>
					</div>
				{/if}
				<HeadlineStat
					label="Without the group"
					value="{soloShare}%"
					detail="{wrapped.soloGames} games with no other tracked player"
				/>
			</div>
		</div>
	</Chapter>
</div>

<style>
	.story-banner {
		background:
			radial-gradient(80% 140% at 100% 0%, rgba(168, 85, 247, 0.22), transparent 60%),
			var(--card);
	}
	.banner-card {
		background-color: #15131c;
		background-image:
			repeating-linear-gradient(45deg, rgba(168, 85, 247, 0.25) 0 1px, transparent 1px 7px),
			repeating-linear-gradient(-45deg, rgba(168, 85, 247, 0.25) 0 1px, transparent 1px 7px);
		transform: rotate(-3deg);
	}
	@media (prefers-reduced-motion: reduce) {
		.banner-card {
			transition: none;
		}
	}
</style>
