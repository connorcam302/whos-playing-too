// Personal Wrapped "story" data: player types, group rankings and personal facts.
// Pure and deterministic; built from the same rows as the report in `wrapped.ts`.
import {
	getLocalParts,
	type WrappedGame,
	type WrappedPlayer,
	type WrappedPlayerRef,
	type WrappedReport,
	type WrappedRow
} from './wrapped';

// People need this many games to be ranked against the group or given a type.
export const STORY_POOL_GAMES = 10;
export const STORY_BEST_MONTH_GAMES = 10;
export const STORY_TYPE_THRESHOLD = 0.5;
// The two extra cards in a player's hand need a weaker fit than their main type.
export const STORY_SIDE_CARD_THRESHOLD = 0.4;
export const STORY_HAND_SIZE = 3;
// The most foils a year, and how close to its type's peak score a main type
// must be to foil: only #1 in the group at a stat, or a complete fit.
export const FOILS_PER_YEAR = 5;
export const FOIL_FIT = 0.98;

export type WrappedArchetypeKey =
	| 'farmer'
	| 'mid-menace'
	| 'frontliner'
	| 'playmaker'
	| 'guardian'
	| 'assassin'
	| 'kamikaze'
	| 'glass-cannon'
	| 'closer'
	| 'difference-maker'
	| 'grinder'
	| 'one-trick'
	| 'hoarder'
	| 'night-shift'
	| 'lone-wolf'
	| 'stack-captain'
	| 'all-rounder'
	| 'regular'
	| 'loyalist'
	| 'cameo';

export type WrappedArchetype = {
	key: WrappedArchetypeKey;
	name: string;
	tagline: string;
	evidence: string;
	score: number;
	// The card's headline number, shown in its corner like a trading card's HP.
	stat: WrappedCardStat;
	// The year's one foil of this card type: only its best holder gets it.
	foil: boolean;
};

export type WrappedCardStat = { value: string; label: string };

export type WrappedRankingKey =
	| 'games'
	| 'win-rate'
	| 'impact'
	| 'kills'
	| 'deaths'
	| 'assists'
	| 'gpm'
	| 'hero-damage'
	| 'heroes';

export type WrappedRanking = {
	key: WrappedRankingKey;
	label: string;
	value: string;
	rank: number;
	of: number;
	// 0 = lowest in the group, 1 = highest.
	percentile: number;
};

// Who was on each side of a match: every tracked player, smurf accounts and
// players hidden from group stats included, as the match page shows them.
export type WrappedSideRow = Pick<
	WrappedRow,
	'matchId' | 'team' | 'playerId' | 'username' | 'playerImage'
>;

export type WrappedLeaderboardEntry = {
	player: WrappedPlayerRef;
	value: string;
	rank: number;
};

// A game with the extra numbers the story shows, and the tracked teammates.
export type WrappedStoryGame = WrappedGame & {
	gpm: number | null;
	heroDamage: number | null;
	with: WrappedPlayerRef[];
};

export type WrappedStreakGame = {
	matchId: number;
	won: boolean;
	hero: { id: number; name: string; img: string };
	kills: number;
	deaths: number;
	assists: number;
};

export type WrappedStory = {
	year: number;
	isComplete: boolean;
	dataThrough: number;
	groupGames: number;
	summary: WrappedPlayer;
	firstGame: WrappedStoryGame;
	lastGame: WrappedStoryGame;
	// The highest-impact game, with teammates and economy numbers.
	bestGame: WrappedStoryGame | null;
	// How the player did on their most played hero.
	mainHero: {
		id: number;
		kills: number;
		deaths: number;
		assists: number;
		impact: number;
		gpm: number | null;
		// Games and wins on the hero in each month (index 0 = January).
		monthly: number[];
		monthlyWins: number[];
		firstPlayed: number;
		role: number | null;
		winStreak: number;
		bestGame: WrappedStoryGame | null;
	} | null;
	// Every game in order as W or L, with where the longest runs start.
	form: { results: string; winStreakStart: number | null; lossStreakStart: number | null };
	winStreakGames: WrappedStreakGame[];
	lossStreakGames: WrappedStreakGame[];
	// Games by number of tracked players on the side: index 0 = solo, 4 = five.
	stackSizes: number[];
	partner: {
		winRateWithout: number | null;
		topHero: { id: number; name: string; img: string; games: number } | null;
		first: number;
		last: number;
		bestGame: WrappedStoryGame | null;
	} | null;
	// Every player in the ranking pool for each ranking metric, best first.
	leaderboards: Partial<Record<WrappedRankingKey, WrappedLeaderboardEntry[]>>;
	// Wins per UK day and per UK hour, matching daily and summary.hourly.
	dailyWins: number[];
	hourlyWins: number[];
	busiestDay: { date: string; games: number; wins: number } | null;
	bestMonth: { month: number; games: number; winRate: number } | null;
	perGame: {
		kills: number;
		deaths: number;
		assists: number;
		gpm: number | null;
		heroDamage: number | null;
	};
	topHeroHours: number;
	partnerHours: number;
	previous: { games: number; winRate: number; avgImpact: number } | null;
	rankings: WrappedRanking[];
	archetype: WrappedArchetype;
	// The player's hand: the main type first, then two side cards. Side cards
	// can repeat types other players hold.
	cards: WrappedArchetype[];
	// Most played hero in the player's most played position.
	roleHero: { id: number; name: string; img: string; games: number } | null;
	// Every hero played this year, in the order they were first picked.
	heroPool: {
		id: number;
		name: string;
		img: string;
		games: number;
		wins: number;
		firstPlayed: number;
	}[];
	// Games per local (UK) calendar day, index 0 = 1 January.
	daily: number[];
};

type Metrics = {
	games: number;
	winRate: number;
	impact: number;
	kills: number;
	deaths: number;
	assists: number;
	gpm: number | null;
	heroDamage: number | null;
	heroes: number;
	partners: number;
	soloShare: number;
	lateShare: number;
	topHeroShare: number;
	roleShares: Record<number, number>;
};

type Percentiles = Record<keyof Omit<Metrics, 'roleShares'>, number>;

type ArchetypeDefinition = {
	key: WrappedArchetypeKey;
	name: string;
	tagline: (player: WrappedPlayer) => string;
	score: (metrics: Metrics, p: Percentiles) => number;
	// The highest score the type can reach: being #1 in the group at its stat,
	// or, for role and solo types, fitting it completely.
	peak: number;
	evidence: (metrics: Metrics, p: Percentiles, player: WrappedPlayer) => string;
	stat: (metrics: Metrics, player: WrappedPlayer) => WrappedCardStat;
	// Scored without group percentiles, so it can be a side card for a Cameo.
	solo?: boolean;
};

const round = (value: number, decimals = 1) => {
	const factor = 10 ** decimals;
	return Math.round(value * factor) / factor;
};
const cap = (value: number) => Math.max(0, Math.min(1, value));
const average = (values: number[]) =>
	values.length > 0 ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
const isWin = (row: WrappedRow) => row.team === row.winner;
const chronological = (a: WrappedRow, b: WrappedRow) =>
	a.startTime - b.startTime || a.matchId - b.matchId;
const toRef = (row: WrappedSideRow): WrappedPlayerRef => ({
	id: row.playerId,
	username: row.username,
	image: row.playerImage
});
const toGame = (row: WrappedRow): WrappedGame => ({
	matchId: row.matchId,
	startTime: row.startTime,
	duration: row.duration,
	won: isWin(row),
	player: toRef(row),
	hero: { id: row.heroId, name: row.heroName, img: row.heroImg },
	role: row.role,
	kills: row.kills,
	deaths: row.deaths,
	assists: row.assists,
	impact: row.impact
});

// Share of the group strictly below a value: 1 is the top, 0 the bottom.
export const percentileOf = (value: number, values: number[]) => {
	if (values.length <= 1) return 0.5;
	const below = values.filter((other) => other < value).length;
	const equal = values.filter((other) => other === value).length - 1;
	return (below + equal / 2) / (values.length - 1);
};

const rankOf = (value: number, values: number[]) =>
	1 + values.filter((other) => other > value).length;

const percentPhrase = (p: number) =>
	p >= 0.999 ? 'more than anyone in the group' : `more than ${Math.round(p * 100)}% of the group`;

const percent = (share: number) => `${Math.round(share * 100)}%`;
const compact = (value: number) =>
	value >= 1000 ? `${round(value / 1000)}k` : `${Math.round(value)}`;

const roleScore = (share: number, metric: number) => cap(0.5 * cap(share / 0.6) + 0.5 * metric);

const archetypes: ArchetypeDefinition[] = [
	{
		key: 'farmer',
		peak: 1,
		name: 'The Farmer',
		stat: (m) => ({ value: `${Math.round(m.gpm ?? 0)}`, label: 'GPM' }),
		tagline: () => 'Last hits first, questions later.',
		score: (m, p) =>
			m.roleShares[1] >= 0.35 && m.gpm !== null ? roleScore(m.roleShares[1], p.gpm) : 0,
		evidence: (m) =>
			`${Math.round(m.roleShares[1] * 100)}% of games at carry, ${Math.round(m.gpm ?? 0)} GPM`
	},
	{
		key: 'mid-menace',
		peak: 1,
		name: 'The Mid Menace',
		stat: (m) => ({ value: percent(m.roleShares[2]), label: 'Mid' }),
		tagline: () => 'Solo lane, solo ego.',
		score: (m, p) => (m.roleShares[2] >= 0.35 ? roleScore(m.roleShares[2], p.kills) : 0),
		evidence: (m) => `${Math.round(m.roleShares[2] * 100)}% of games in the mid lane`
	},
	{
		key: 'frontliner',
		peak: 1,
		name: 'The Frontliner',
		stat: (m) => ({ value: percent(m.roleShares[3]), label: 'Offlane' }),
		tagline: () => 'First in. Last out, eventually.',
		score: (m, p) =>
			m.roleShares[3] >= 0.35 ? roleScore(m.roleShares[3], (p.deaths + p.assists) / 2) : 0,
		evidence: (m) => `${Math.round(m.roleShares[3] * 100)}% of games on the offlane`
	},
	{
		key: 'playmaker',
		peak: 1,
		name: 'The Playmaker',
		stat: (m) => ({ value: percent(m.roleShares[4]), label: 'Pos 4' }),
		tagline: () => 'Smoke, gank, repeat.',
		score: (m, p) => (m.roleShares[4] >= 0.35 ? roleScore(m.roleShares[4], p.assists) : 0),
		evidence: (m) => `${Math.round(m.roleShares[4] * 100)}% of games as a soft support`
	},
	{
		key: 'guardian',
		peak: 1,
		name: 'The Guardian Angel',
		stat: (m) => ({ value: percent(m.roleShares[5]), label: 'Pos 5' }),
		tagline: () => 'Wards up, ego down.',
		score: (m, p) => (m.roleShares[5] >= 0.35 ? roleScore(m.roleShares[5], p.assists) : 0),
		evidence: (m) => `${Math.round(m.roleShares[5] * 100)}% of games as a hard support`
	},
	{
		key: 'assassin',
		peak: 0.9,
		name: 'The Assassin',
		stat: (m) => ({ value: `${round(m.kills)}`, label: 'Kills/game' }),
		tagline: () => 'If it moves, it dies.',
		score: (_, p) => p.kills * 0.9,
		evidence: (m, p) => `${round(m.kills)} kills a game, ${percentPhrase(p.kills)}`
	},
	{
		key: 'kamikaze',
		peak: 0.88,
		name: 'The Kamikaze',
		stat: (m) => ({ value: `${round(m.deaths)}`, label: 'Deaths/game' }),
		tagline: () => 'Death is just a long respawn timer.',
		score: (_, p) => p.deaths * 0.88,
		evidence: (m, p) => `${round(m.deaths)} deaths a game, ${percentPhrase(p.deaths)}`
	},
	{
		key: 'glass-cannon',
		peak: 0.88,
		name: 'The Glass Cannon',
		stat: (m) => ({ value: compact(m.heroDamage ?? 0), label: 'Dmg/game' }),
		tagline: () => 'All damage, no apologies.',
		score: (m, p) => (m.heroDamage === null ? 0 : p.heroDamage * 0.88),
		evidence: (m, p) =>
			`${Math.round(m.heroDamage ?? 0).toLocaleString('en-GB')} hero damage a game, ${percentPhrase(p.heroDamage)}`
	},
	{
		key: 'closer',
		peak: 0.9,
		name: 'The Closer',
		stat: (m) => ({ value: `${Math.round(m.winRate)}%`, label: 'Win rate' }),
		tagline: () => 'Wins more than anyone has a right to.',
		score: (_, p) => p.winRate * 0.9,
		evidence: (m, p) => `${round(m.winRate)}% win rate, ${percentPhrase(p.winRate)}`
	},
	{
		key: 'difference-maker',
		peak: 0.9,
		name: 'The Difference Maker',
		stat: (m) => ({ value: `${round(m.impact)}`, label: 'Impact' }),
		tagline: () => 'Impact that carries the stack.',
		score: (_, p) => p.impact * 0.9,
		evidence: (m, p) => `${round(m.impact)} average impact, ${percentPhrase(p.impact)}`
	},
	{
		key: 'grinder',
		peak: 0.9,
		name: 'The Grinder',
		stat: (m) => ({ value: m.games.toLocaleString('en-GB'), label: 'Games' }),
		tagline: () => 'Queue, play, repeat. All year.',
		score: (_, p) => p.games * 0.9,
		evidence: (m, p) => `${m.games.toLocaleString('en-GB')} games, ${percentPhrase(p.games)}`
	},
	{
		key: 'one-trick',
		peak: 0.95,
		name: 'The One-Trick',
		stat: (m) => ({ value: percent(m.topHeroShare), label: 'One hero' }),
		tagline: (player) => `${player.topHeroes[0]?.name ?? 'One hero'} or nothing.`,
		score: (m) => cap(m.topHeroShare / 0.3) * 0.95,
		solo: true,
		evidence: (m, _, player) =>
			`${Math.round(m.topHeroShare * 100)}% of games on ${player.topHeroes[0]?.name ?? 'one hero'}`
	},
	{
		key: 'hoarder',
		peak: 0.88,
		name: 'The Hero Hoarder',
		stat: (m) => ({ value: `${m.heroes}`, label: 'Heroes' }),
		tagline: () => 'Gotta play them all.',
		score: (_, p) => p.heroes * 0.88,
		evidence: (m, p) => `${m.heroes} different heroes, ${percentPhrase(p.heroes)}`
	},
	{
		key: 'night-shift',
		peak: 0.92,
		name: 'The Night Shift',
		stat: (m) => ({ value: percent(m.lateShare), label: 'After 12am' }),
		tagline: () => 'The best games start after midnight.',
		score: (m) => cap(m.lateShare / 0.3) * 0.92,
		solo: true,
		evidence: (m) => `${Math.round(m.lateShare * 100)}% of games started between midnight and 5am`
	},
	{
		key: 'lone-wolf',
		peak: 0.9,
		name: 'The Lone Wolf',
		stat: (m) => ({ value: percent(m.soloShare), label: 'Solo' }),
		tagline: () => 'Solo queue, by choice.',
		score: (m) => (m.soloShare >= 0.4 ? cap(m.soloShare / 0.6) * 0.9 : 0),
		solo: true,
		evidence: (m) => `${Math.round(m.soloShare * 100)}% of games without another tracked player`
	},
	{
		key: 'stack-captain',
		peak: 0.95,
		name: 'The Stack Captain',
		stat: (m) => ({ value: `${m.partners}`, label: 'Stackmates' }),
		tagline: () => 'Never queues alone.',
		score: (m, p) => p.partners * (1 - m.soloShare) * 0.95,
		evidence: (m) =>
			`Played with ${m.partners} different people, ${Math.round((1 - m.soloShare) * 100)}% of games in a stack`
	}
];

const allRounder = (player: WrappedPlayer): WrappedArchetype => ({
	key: 'all-rounder',
	name: 'The All-Rounder',
	tagline: 'A bit of everything, done properly.',
	evidence: `${player.totals.heroesPlayed} heroes across ${player.roles.length} positions`,
	score: 0,
	stat: { value: `${player.totals.heroesPlayed}`, label: 'Heroes' },
	foil: false
});

const cameo = (player: WrappedPlayer): WrappedArchetype => ({
	key: 'cameo',
	name: 'The Cameo',
	tagline: 'In, out, unforgettable.',
	evidence: `${player.totals.games} ${player.totals.games === 1 ? 'game' : 'games'} this year`,
	score: 0,
	stat: { value: `${player.totals.games}`, label: player.totals.games === 1 ? 'Game' : 'Games' },
	foil: false
});

// Always-true stand-ins that complete a hand when too few types fit.
const regular = (player: WrappedPlayer): WrappedArchetype => {
	const months = player.monthly.filter((games) => games > 0).length;
	return {
		key: 'regular',
		name: 'The Regular',
		tagline: 'Always somewhere in the lobby.',
		evidence: `Played in ${months} ${months === 1 ? 'month' : 'different months'}`,
		score: 0,
		stat: { value: `${months}`, label: months === 1 ? 'Month' : 'Months' },
		foil: false
	};
};

const loyalist = (player: WrappedPlayer): WrappedArchetype => {
	const hero = player.topHeroes[0];
	return {
		key: 'loyalist',
		name: `The ${hero?.name ?? 'Hero'} Loyalist`,
		tagline: 'Knows exactly who to pick.',
		evidence: hero
			? `${hero.games} ${hero.games === 1 ? 'game' : 'games'} on ${hero.name}`
			: 'One hero above the rest',
		score: 0,
		stat: { value: `${hero?.games ?? 0}`, label: hero?.games === 1 ? 'Game' : 'Games' },
		foil: false
	};
};

export const ARCHETYPE_KEYS = [
	...archetypes.map((archetype) => archetype.key),
	'all-rounder',
	'regular',
	'loyalist',
	'cameo'
];

const toArchetype = (
	definition: ArchetypeDefinition,
	score: number,
	metrics: Metrics,
	percentiles: Percentiles,
	player: WrappedPlayer
): WrappedArchetype => ({
	key: definition.key,
	name: definition.name,
	tagline: definition.tagline(player),
	evidence: definition.evidence(metrics, percentiles, player),
	score,
	stat: definition.stat(metrics, player),
	foil: false
});

// Side cards: the player's strongest other types, then stand-ins. Without
// percentiles (a Cameo) only types scored from the player's own games count.
const dealHand = (
	main: WrappedArchetype,
	player: WrappedPlayer,
	metrics: Metrics,
	percentiles: Percentiles | undefined
) => {
	const neutral = Object.fromEntries(
		Object.keys(metrics).map((key) => [key, 0])
	) as unknown as Percentiles;
	const side = archetypes
		.filter((definition) => definition.key !== main.key && (percentiles || definition.solo))
		.map((definition) => ({
			definition,
			score: round(definition.score(metrics, percentiles ?? neutral), 3)
		}))
		.filter((entry) => entry.score >= STORY_SIDE_CARD_THRESHOLD)
		.sort(
			(a, b) =>
				b.score - a.score ||
				ARCHETYPE_KEYS.indexOf(a.definition.key) - ARCHETYPE_KEYS.indexOf(b.definition.key)
		)
		.map((entry) =>
			toArchetype(entry.definition, entry.score, metrics, percentiles ?? neutral, player)
		);
	const fillers = [allRounder(player), regular(player), loyalist(player)];
	const cards = [main];
	for (const card of [...side, ...fillers]) {
		if (cards.length === STORY_HAND_SIZE) break;
		if (!cards.some((held) => held.key === card.key)) cards.push(card);
	}
	return cards;
};

const calculateMetrics = (player: WrappedPlayer, rows: WrappedRow[]): Metrics => {
	const games = player.totals.games;
	const gpmValues = rows.map((row) => row.gpm).filter((value): value is number => (value ?? 0) > 0);
	const damageValues = rows
		.map((row) => row.heroDamage)
		.filter((value): value is number => (value ?? 0) > 0);
	const roleShares: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
	for (const role of player.roles) roleShares[role.role] = role.games / games;

	return {
		games,
		winRate: player.totals.winRate,
		impact: player.totals.avgImpact,
		kills: player.totals.kills / games,
		deaths: player.totals.deaths / games,
		assists: player.totals.assists / games,
		gpm: gpmValues.length > 0 ? average(gpmValues) : null,
		heroDamage: damageValues.length > 0 ? average(damageValues) : null,
		heroes: player.totals.heroesPlayed,
		partners: player.partnerCount,
		soloShare: player.soloGames / games,
		lateShare: player.hourly.slice(0, 5).reduce((sum, value) => sum + value, 0) / games,
		topHeroShare: (player.topHeroes[0]?.games ?? 0) / games,
		roleShares
	};
};

const percentileKeys: (keyof Percentiles)[] = [
	'games',
	'winRate',
	'impact',
	'kills',
	'deaths',
	'assists',
	'gpm',
	'heroDamage',
	'heroes',
	'partners',
	'soloShare',
	'lateShare',
	'topHeroShare'
];

const calculatePercentiles = (metrics: Metrics, pool: Metrics[]): Percentiles => {
	const result = {} as Percentiles;
	for (const key of percentileKeys) {
		const value = metrics[key];
		const values = pool
			.map((entry) => entry[key])
			.filter((entry): entry is number => entry !== null);
		result[key] = value === null ? 0 : percentileOf(value, values);
	}
	return result;
};

// Greedy assignment: the strongest (player, type) pairs are claimed first so
// that, where the scores allow it, everyone in the group gets a different type.
export const assignArchetypes = (
	candidates: { playerId: number; scores: { key: WrappedArchetypeKey; score: number }[] }[]
) => {
	const pairs = candidates
		.flatMap((candidate) =>
			candidate.scores.map((entry) => ({ playerId: candidate.playerId, ...entry }))
		)
		.filter((pair) => pair.score >= STORY_TYPE_THRESHOLD)
		.sort(
			(a, b) =>
				b.score - a.score ||
				ARCHETYPE_KEYS.indexOf(a.key) - ARCHETYPE_KEYS.indexOf(b.key) ||
				a.playerId - b.playerId
		);
	const assigned = new Map<number, { key: WrappedArchetypeKey; score: number }>();
	const taken = new Set<WrappedArchetypeKey>();

	for (const pair of pairs) {
		if (assigned.has(pair.playerId) || taken.has(pair.key)) continue;
		assigned.set(pair.playerId, { key: pair.key, score: pair.score });
		taken.add(pair.key);
	}
	// Anyone left keeps their own best type, even if someone else has it too.
	for (const candidate of candidates) {
		if (assigned.has(candidate.playerId)) continue;
		const best = candidate.scores
			.filter((entry) => entry.score >= STORY_TYPE_THRESHOLD)
			.sort((a, b) => b.score - a.score)[0];
		if (best) assigned.set(candidate.playerId, best);
	}
	return assigned;
};

const rankingDefinitions: {
	key: WrappedRankingKey;
	label: string;
	pick: (metrics: Metrics) => number | null;
	format: (value: number) => string;
}[] = [
	{
		key: 'games',
		label: 'Games played',
		pick: (m) => m.games,
		format: (v) => v.toLocaleString('en-GB')
	},
	{ key: 'win-rate', label: 'Win rate', pick: (m) => m.winRate, format: (v) => `${round(v)}%` },
	{ key: 'impact', label: 'Average impact', pick: (m) => m.impact, format: (v) => `${round(v)}` },
	{ key: 'kills', label: 'Kills a game', pick: (m) => m.kills, format: (v) => `${round(v)}` },
	{ key: 'assists', label: 'Assists a game', pick: (m) => m.assists, format: (v) => `${round(v)}` },
	{ key: 'deaths', label: 'Deaths a game', pick: (m) => m.deaths, format: (v) => `${round(v)}` },
	{ key: 'gpm', label: 'Gold per minute', pick: (m) => m.gpm, format: (v) => `${Math.round(v)}` },
	{
		key: 'hero-damage',
		label: 'Hero damage a game',
		pick: (m) => m.heroDamage,
		format: (v) => Math.round(v).toLocaleString('en-GB')
	},
	{ key: 'heroes', label: 'Heroes played', pick: (m) => m.heroes, format: (v) => `${v}` }
];

const calculateRankings = (metrics: Metrics, pool: Metrics[]): WrappedRanking[] =>
	rankingDefinitions.flatMap((definition) => {
		const value = definition.pick(metrics);
		if (value === null) return [];
		const values = pool
			.map((entry) => definition.pick(entry))
			.filter((entry): entry is number => entry !== null);
		return [
			{
				key: definition.key,
				label: definition.label,
				value: definition.format(value),
				rank: rankOf(value, values),
				of: values.length,
				percentile: round(percentileOf(value, values), 3)
			}
		];
	});

// The report's best game, found again in the player's rows to get its details.
const findBestGame = (rows: WrappedRow[], player: WrappedPlayer) =>
	player.bestGame ? (rows.find((row) => row.matchId === player.bestGame!.matchId) ?? null) : null;

const calculateLeaderboards = (players: WrappedPlayer[], metricsByPlayer: Map<number, Metrics>) => {
	const boards: WrappedStory['leaderboards'] = {};
	for (const definition of rankingDefinitions) {
		const entries = players
			.map((player) => ({
				player: player.player,
				value: definition.pick(metricsByPlayer.get(player.player.id)!)
			}))
			.filter(
				(entry): entry is { player: WrappedPlayerRef; value: number } => entry.value !== null
			);
		if (entries.length === 0) continue;
		const values = entries.map((entry) => entry.value);
		boards[definition.key] = entries
			.map((entry) => ({
				player: entry.player,
				value: definition.format(entry.value),
				rank: rankOf(entry.value, values),
				raw: entry.value
			}))
			.sort((a, b) => b.raw - a.raw || a.player.username.localeCompare(b.player.username))
			.map(({ player, value, rank }) => ({ player, value, rank }));
	}
	return boards;
};

const calculateBusiestDay = (rows: WrappedRow[]) => {
	const days = new Map<string, { games: number; wins: number }>();
	for (const row of rows) {
		const date = getLocalParts(row.startTime).date;
		const entry = days.get(date) ?? { games: 0, wins: 0 };
		entry.games += 1;
		entry.wins += isWin(row) ? 1 : 0;
		days.set(date, entry);
	}
	const best = [...days.entries()].sort(
		(a, b) => b[1].games - a[1].games || a[0].localeCompare(b[0])
	)[0];
	return best && best[1].games > 1 ? { date: best[0], ...best[1] } : null;
};

const calculateHeroPool = (rows: WrappedRow[]) => {
	const heroes = new Map<number, WrappedStory['heroPool'][number]>();
	for (const row of rows) {
		const entry = heroes.get(row.heroId);
		if (entry) {
			entry.games += 1;
			entry.wins += isWin(row) ? 1 : 0;
		} else
			heroes.set(row.heroId, {
				id: row.heroId,
				name: row.heroName,
				img: row.heroImg,
				games: 1,
				wins: isWin(row) ? 1 : 0,
				firstPlayed: row.startTime
			});
	}
	return [...heroes.values()];
};

const calculateRoleHero = (rows: WrappedRow[], role: number | undefined) => {
	if (role === undefined) return null;
	const heroes = new Map<number, NonNullable<WrappedStory['roleHero']>>();
	for (const row of rows) {
		if (row.role !== role) continue;
		const entry = heroes.get(row.heroId);
		if (entry) entry.games += 1;
		else heroes.set(row.heroId, { id: row.heroId, name: row.heroName, img: row.heroImg, games: 1 });
	}
	return [...heroes.values()].sort((a, b) => b.games - a.games || a.id - b.id)[0] ?? null;
};

const calculateDaily = (rows: WrappedRow[], year: number) => {
	const start = Date.UTC(year, 0, 1);
	const days = Math.round((Date.UTC(year + 1, 0, 1) - start) / 86400000);
	const daily = Array(days).fill(0) as number[];
	const dailyWins = Array(days).fill(0) as number[];
	for (const row of rows) {
		const [y, m, d] = getLocalParts(row.startTime).date.split('-').map(Number);
		const index = Math.round((Date.UTC(y, m - 1, d) - start) / 86400000);
		if (index < 0 || index >= days) continue;
		daily[index] += 1;
		if (isWin(row)) dailyWins[index] += 1;
	}
	return { daily, dailyWins };
};

const calculateHourlyWins = (rows: WrappedRow[]) => {
	const hourly = Array(24).fill(0) as number[];
	for (const row of rows) if (isWin(row)) hourly[getLocalParts(row.startTime).hour] += 1;
	return hourly;
};

// Tracked teammates: other rows on the same side of the same match.
export const sideKey = (row: WrappedSideRow) => `${row.matchId}:${row.team}`;

export const groupSides = <T extends WrappedSideRow>(rows: T[]) => {
	const sides = new Map<string, T[]>();
	for (const row of rows) {
		const entries = sides.get(sideKey(row)) ?? [];
		entries.push(row);
		sides.set(sideKey(row), entries);
	}
	return sides;
};

export const toStoryGame = (
	row: WrappedRow,
	sides: Map<string, WrappedSideRow[]>
): WrappedStoryGame => {
	const mates = new Map<number, WrappedPlayerRef>();
	for (const other of sides.get(sideKey(row)) ?? []) {
		if (other.playerId !== row.playerId) mates.set(other.playerId, toRef(other));
	}
	return {
		...toGame(row),
		gpm: row.gpm,
		heroDamage: row.heroDamage,
		with: [...mates.values()]
	};
};

const bestByImpact = (rows: WrappedRow[]) =>
	rows.reduce<WrappedRow | null>(
		(best, row) =>
			best === null ||
			row.impact > best.impact ||
			(row.impact === best.impact && row.startTime < best.startTime)
				? row
				: best,
		null
	);

const longestWinRun = (rows: WrappedRow[]) => {
	let best = 0;
	let current = 0;
	for (const row of rows) {
		current = isWin(row) ? current + 1 : 0;
		best = Math.max(best, current);
	}
	return best;
};

const calculateMainHero = (
	rows: WrappedRow[],
	heroId: number | undefined,
	sides: Map<string, WrappedSideRow[]>
): WrappedStory['mainHero'] => {
	const games = rows.filter((row) => row.heroId === heroId);
	if (heroId === undefined || games.length === 0) return null;
	const monthly = Array(12).fill(0) as number[];
	const monthlyWins = Array(12).fill(0) as number[];
	const roles = new Map<number, number>();
	for (const row of games) {
		const month = Number(getLocalParts(row.startTime).date.slice(5, 7)) - 1;
		monthly[month] += 1;
		if (isWin(row)) monthlyWins[month] += 1;
		roles.set(row.role, (roles.get(row.role) ?? 0) + 1);
	}
	const gpmValues = games
		.map((row) => row.gpm)
		.filter((value): value is number => (value ?? 0) > 0);
	const best = bestByImpact(games);
	return {
		id: heroId,
		kills: round(average(games.map((row) => row.kills))),
		deaths: round(average(games.map((row) => row.deaths))),
		assists: round(average(games.map((row) => row.assists))),
		impact: round(average(games.map((row) => row.impact))),
		gpm: gpmValues.length > 0 ? Math.round(average(gpmValues)) : null,
		monthly,
		monthlyWins,
		firstPlayed: games[0].startTime,
		role: [...roles.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? null,
		winStreak: longestWinRun(games),
		bestGame: best ? toStoryGame(best, sides) : null
	};
};

const toStreakGame = (row: WrappedRow): WrappedStreakGame => ({
	matchId: row.matchId,
	won: isWin(row),
	hero: { id: row.heroId, name: row.heroName, img: row.heroImg },
	kills: row.kills,
	deaths: row.deaths,
	assists: row.assists
});

// The streaks come from the report; find where each starts in the player's games.
const calculateForm = (rows: WrappedRow[], player: WrappedPlayer) => {
	const startOf = (streak: WrappedPlayer['winStreak']) => {
		if (!streak) return null;
		const index = rows.findIndex((row) => row.startTime === streak.start);
		return index < 0 ? null : index;
	};
	const winStreakStart = startOf(player.winStreak);
	const lossStreakStart = startOf(player.lossStreak);
	return {
		form: {
			results: rows.map((row) => (isWin(row) ? 'W' : 'L')).join(''),
			winStreakStart,
			lossStreakStart
		},
		winStreakGames:
			winStreakStart === null || !player.winStreak
				? []
				: rows.slice(winStreakStart, winStreakStart + player.winStreak.length).map(toStreakGame),
		lossStreakGames:
			lossStreakStart === null || !player.lossStreak
				? []
				: rows.slice(lossStreakStart, lossStreakStart + player.lossStreak.length).map(toStreakGame)
	};
};

const calculateStackSizes = (rows: WrappedRow[], sides: Map<string, WrappedSideRow[]>) => {
	const sizes = [0, 0, 0, 0, 0];
	for (const row of rows) {
		const size = Math.min(
			5,
			new Set((sides.get(sideKey(row)) ?? [row]).map((entry) => entry.playerId)).size
		);
		sizes[Math.max(1, size) - 1] += 1;
	}
	return sizes;
};

const calculatePartner = (
	rows: WrappedRow[],
	partnerId: number | undefined,
	sides: Map<string, WrappedRow[]>,
	allSides: Map<string, WrappedSideRow[]>
): WrappedStory['partner'] => {
	if (partnerId === undefined) return null;
	const isTogether = (row: WrappedRow) =>
		(sides.get(sideKey(row)) ?? []).some((other) => other.playerId === partnerId);
	const together = rows.filter(isTogether);
	if (together.length === 0) return null;
	const apart = rows.filter((row) => !isTogether(row));
	const heroes = new Map<number, NonNullable<NonNullable<WrappedStory['partner']>['topHero']>>();
	for (const row of together) {
		const entry = heroes.get(row.heroId);
		if (entry) entry.games += 1;
		else heroes.set(row.heroId, { id: row.heroId, name: row.heroName, img: row.heroImg, games: 1 });
	}
	const best = bestByImpact(together);
	return {
		winRateWithout:
			apart.length > 0 ? round((apart.filter(isWin).length / apart.length) * 100) : null,
		topHero: [...heroes.values()].sort((a, b) => b.games - a.games || a.id - b.id)[0] ?? null,
		first: together[0].startTime,
		last: together[together.length - 1].startTime,
		bestGame: best ? toStoryGame(best, allSides) : null
	};
};

const calculateBestMonth = (rows: WrappedRow[]) => {
	const months = Array.from({ length: 12 }, () => ({ games: 0, wins: 0 }));
	for (const row of rows) {
		const month = months[getLocalParts(row.startTime).month];
		month.games += 1;
		month.wins += isWin(row) ? 1 : 0;
	}
	const best = months
		.map((entry, month) => ({
			month,
			games: entry.games,
			winRate: entry.games > 0 ? round((entry.wins / entry.games) * 100) : 0
		}))
		.filter((entry) => entry.games >= STORY_BEST_MONTH_GAMES)
		.sort((a, b) => b.winRate - a.winRate || b.games - a.games)[0];
	return best ?? null;
};

const groupBy = (rows: WrappedRow[]) => {
	const map = new Map<number, WrappedRow[]>();
	for (const row of rows) {
		const entries = map.get(row.playerId) ?? [];
		entries.push(row);
		map.set(row.playerId, entries);
	}
	return map;
};

// How strongly a hand's card fits its holder, to pick the card's foil. Scored
// types use their score; the stand-ins, all scored 0, use what they describe.
// How close a scored card is to its type's peak, from 0 to 1. Stand-in types
// (The Cameo, The All-Rounder, The Regular, The Loyalist) are 0: never foil.
const cardFit = (card: WrappedArchetype) => {
	const peak = archetypes.find((archetype) => archetype.key === card.key)?.peak;
	return peak ? card.score / peak : 0;
};

// Foils are rare: only a main type can be foil, only when the player is a true
// standout for it (FOIL_FIT of the type's peak), one per type, and at most
// FOILS_PER_YEAR a year. They are spread around: players with fewer foils in
// earlier years (pastFoils, by player ID) go first, then the strongest fit,
// then more games, then the lower player ID.
export const awardFoils = (stories: WrappedStory[], pastFoils: FoilCounts = {}) => {
	const past = (story: WrappedStory) => pastFoils[story.summary.player.id] ?? 0;
	const ahead = (
		a: { fit: number; story: WrappedStory },
		b: { fit: number; story: WrappedStory }
	) =>
		past(a.story) - past(b.story) ||
		b.fit - a.fit ||
		b.story.summary.totals.games - a.story.summary.totals.games ||
		a.story.summary.player.id - b.story.summary.player.id;
	const best = new Map<string, { card: WrappedArchetype; fit: number; story: WrappedStory }>();
	for (const story of stories) {
		for (const card of story.cards) card.foil = false;
		const card = story.cards[0];
		if (!card) continue;
		const fit = cardFit(card);
		if (fit < FOIL_FIT) continue;
		const current = best.get(card.key);
		const candidate = { card, fit, story };
		if (!current || ahead(candidate, current) < 0) best.set(card.key, candidate);
	}
	[...best.values()]
		.sort(ahead)
		.slice(0, FOILS_PER_YEAR)
		.forEach(({ card }) => (card.foil = true));
};

// The hero art on each card in a hand: a different hero from the top three,
// except the main type and types about the main hero, which show the main hero.
export const getCardHeroes = (story: WrappedStory): (WrappedHeroArt | null)[] => {
	const top = story.summary.topHeroes;
	const spare = top.slice(1);
	return story.cards.map((card, position) =>
		position === 0 || card.key === 'one-trick' || card.key === 'loyalist'
			? (top[0] ?? null)
			: (spare.shift() ?? top[0] ?? null)
	);
};

export type WrappedHeroArt = { id: number; name: string; img: string };

// One year's hand in a player's card collection (the profile Cards tab).
export type WrappedCollectionYear = {
	year: number;
	isComplete: boolean;
	games: number;
	player: WrappedPlayerRef;
	cards: { card: WrappedArchetype; hero: WrappedHeroArt | null }[];
};

export const toCollectionYear = (story: WrappedStory): WrappedCollectionYear => {
	const heroes = getCardHeroes(story);
	return {
		year: story.year,
		isComplete: story.isComplete,
		games: story.summary.totals.games,
		player: story.summary.player,
		cards: story.cards.map((card, position) => {
			const hero = heroes[position];
			return { card, hero: hero ? { id: hero.id, name: hero.name, img: hero.img } : null };
		})
	};
};

// Foils each player has been given, by player ID.
export type FoilCounts = Record<number, number>;

// Adds a year's foils to the running counts, for the next year's awardFoils.
export const addFoils = (counts: FoilCounts, stories: WrappedStory[]): FoilCounts => {
	const next = { ...counts };
	for (const story of stories) {
		if (story.cards[0]?.foil) {
			const id = story.summary.player.id;
			next[id] = (next[id] ?? 0) + 1;
		}
	}
	return next;
};

export const buildWrappedStories = ({
	report,
	rows,
	previousRows,
	sideRows = rows,
	pastFoils = {}
}: {
	report: WrappedReport;
	rows: WrappedRow[];
	previousRows: WrappedRow[] | null;
	// Foils each player was given in earlier years, to spread this year's around.
	pastFoils?: FoilCounts;
	// Every tracked player in the year's matches, for teammates and stack sizes.
	// Defaults to the eligible rows.
	sideRows?: WrappedSideRow[];
}): Record<number, WrappedStory> => {
	const rowsByPlayer = groupBy(rows);
	const previousByPlayer = groupBy(previousRows ?? []);
	const metricsByPlayer = new Map<number, Metrics>();
	for (const player of report.players) {
		metricsByPlayer.set(
			player.player.id,
			calculateMetrics(player, rowsByPlayer.get(player.player.id) ?? [])
		);
	}
	const poolPlayers = report.players.filter((player) => player.totals.games >= STORY_POOL_GAMES);
	const pool = poolPlayers.map((player) => metricsByPlayer.get(player.player.id)!);
	const percentilesByPlayer = new Map(
		poolPlayers.map((player) => [
			player.player.id,
			calculatePercentiles(metricsByPlayer.get(player.player.id)!, pool)
		])
	);
	const assigned = assignArchetypes(
		poolPlayers.map((player) => {
			const metrics = metricsByPlayer.get(player.player.id)!;
			const percentiles = percentilesByPlayer.get(player.player.id)!;
			return {
				playerId: player.player.id,
				scores: archetypes.map((archetype) => ({
					key: archetype.key,
					score: round(archetype.score(metrics, percentiles), 3)
				}))
			};
		})
	);

	const leaderboards = calculateLeaderboards(poolPlayers, metricsByPlayer);
	// Partner stats use the eligible rows, like the report; teammates shown on
	// games and stack sizes use everyone tracked in the match.
	const sides = groupSides(rows);
	const allSides = groupSides([...rows, ...sideRows]);

	const stories: Record<number, WrappedStory> = {};
	for (const player of report.players) {
		const playerRows = (rowsByPlayer.get(player.player.id) ?? []).slice().sort(chronological);
		if (playerRows.length === 0) continue;
		const metrics = metricsByPlayer.get(player.player.id)!;
		const percentiles = percentilesByPlayer.get(player.player.id);
		const pick = assigned.get(player.player.id);
		const definition = pick
			? archetypes.find((archetype) => archetype.key === pick.key)
			: undefined;
		const archetype: WrappedArchetype =
			player.totals.games < STORY_POOL_GAMES || !percentiles
				? cameo(player)
				: definition && pick
					? toArchetype(definition, pick.score, metrics, percentiles, player)
					: allRounder(player);
		const previous = previousByPlayer.get(player.player.id);
		const previousWins = previous?.filter(isWin).length ?? 0;
		const topHeroId = player.topHeroes[0]?.id;
		const topPartnerId = player.topPartners[0]?.player.id;
		const partnerSides = new Set(
			topPartnerId === undefined
				? []
				: (rowsByPlayer.get(topPartnerId) ?? []).map((row) => `${row.matchId}:${row.team}`)
		);
		const partnerSeconds = playerRows
			.filter((row) => partnerSides.has(`${row.matchId}:${row.team}`))
			.reduce((sum, row) => sum + row.duration, 0);

		const rankings = percentiles ? calculateRankings(metrics, pool) : [];
		const { daily, dailyWins } = calculateDaily(playerRows, report.year);
		const bestGameRow = findBestGame(playerRows, player);
		stories[player.player.id] = {
			year: report.year,
			isComplete: report.period.isComplete,
			dataThrough: report.period.dataThrough,
			groupGames: report.group.totals.games,
			summary: player,
			firstGame: toStoryGame(playerRows[0], allSides),
			lastGame: toStoryGame(playerRows[playerRows.length - 1], allSides),
			bestGame: bestGameRow ? toStoryGame(bestGameRow, allSides) : null,
			mainHero: calculateMainHero(playerRows, topHeroId, allSides),
			...calculateForm(playerRows, player),
			stackSizes: calculateStackSizes(playerRows, allSides),
			partner: calculatePartner(playerRows, topPartnerId, sides, allSides),
			leaderboards: percentiles ? leaderboards : {},
			dailyWins,
			hourlyWins: calculateHourlyWins(playerRows),
			busiestDay: calculateBusiestDay(playerRows),
			bestMonth: calculateBestMonth(playerRows),
			heroPool: calculateHeroPool(playerRows),
			daily,
			perGame: {
				kills: round(metrics.kills),
				deaths: round(metrics.deaths),
				assists: round(metrics.assists),
				gpm: metrics.gpm === null ? null : Math.round(metrics.gpm),
				heroDamage: metrics.heroDamage === null ? null : Math.round(metrics.heroDamage)
			},
			topHeroHours: round(
				playerRows
					.filter((row) => row.heroId === topHeroId)
					.reduce((sum, row) => sum + row.duration, 0) / 3600
			),
			partnerHours: round(partnerSeconds / 3600),
			previous:
				previous && previous.length > 0
					? {
							games: previous.length,
							winRate: round((previousWins / previous.length) * 100),
							avgImpact: round(average(previous.map((row) => row.impact)))
						}
					: null,
			rankings,
			archetype,
			cards: dealHand(archetype, player, metrics, percentiles),
			roleHero: calculateRoleHero(playerRows, player.roles[0]?.role)
		};
	}
	awardFoils(Object.values(stories), pastFoils);
	return stories;
};
