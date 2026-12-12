// Group Wrapped "story" data: the facts behind the full-screen group recap at
// /wrapped/[year]/group. Pure and deterministic; built from the same eligible
// rows as the report in `wrapped.ts`, plus the personal stories for types.
import {
	getLocalParts,
	type WrappedAward,
	type WrappedPlayerRef,
	type WrappedReport,
	type WrappedRow,
	type WrappedStack,
	type WrappedTotals
} from './wrapped';
import {
	groupSides,
	sideKey,
	toStoryGame,
	type WrappedSideRow,
	type WrappedStory,
	type WrappedStoryGame
} from './wrapped-story';

// A group hero needs this many picks to be the group's best or worst hero.
export const GROUP_HERO_GAMES = 20;

type Hero = { id: number; name: string; img: string };

// Games are distinct matches; wins and losses count the group's sides, so a
// match with tracked players on both teams adds one of each.
export type WrappedGroupCount = { games: number; wins: number; losses: number };

// One side of a match: the tracked players on it and their heroes.
export type WrappedGroupSide = {
	matchId: number;
	startTime: number;
	duration: number;
	won: boolean;
	players: {
		player: WrappedPlayerRef;
		hero: Hero;
		kills: number;
		deaths: number;
		assists: number;
	}[];
};

export type WrappedGroupStory = {
	year: number;
	isComplete: boolean;
	dataThrough: number;
	totals: WrappedTotals;
	previousTotals: WrappedTotals | null;
	previousComparison: 'full-year' | 'year-to-date';
	// Sums over every eligible appearance. Gold uses GPM × duration where GPM is stored.
	sums: { kills: number; deaths: number; assists: number; gold: number; heroDamage: number };
	firstGame: WrappedGroupSide;
	lastGame: WrappedGroupSide;
	fastestWin: WrappedGroupSide | null;
	longestGame: WrappedGroupSide | null;
	// The highest-impact appearance of the year, with its teammates.
	bestGame: WrappedStoryGame | null;
	// Per UK day (index 0 = 1 January), weekday (0 = Monday) and start hour.
	daily: WrappedGroupCount[];
	weekdays: WrappedGroupCount[];
	hourly: WrappedGroupCount[];
	activeDays: number;
	// Longest run of consecutive UK days with at least one game.
	dayRun: { length: number; start: number; end: number } | null;
	busiestDay: { day: number; games: number } | null;
	roster: {
		player: WrappedPlayerRef;
		games: number;
		wins: number;
		losses: number;
		winRate: number;
		hours: number;
		avgImpact: number;
		archetype: string;
		// Whether the main type is foil, and the side cards that are foil, by name.
		mainFoil: boolean;
		sideFoils: string[];
		topHero: Hero | null;
	}[];
	// Every hero picked this year, in first-pick order.
	heroPool: (Hero & {
		games: number;
		wins: number;
		firstPlayed: number;
		topPlayer: { player: WrappedPlayerRef; games: number };
	})[];
	bestHero: (Hero & { games: number; winRate: number }) | null;
	worstHero: (Hero & { games: number; winRate: number }) | null;
	roles: {
		role: number;
		games: number;
		wins: number;
		winRate: number;
		topPlayer: { player: WrappedPlayerRef; games: number } | null;
	}[];
	// Sides by the number of tracked players on them: index 0 = solo, 4 = five.
	stackSizes: { games: number; wins: number; winRate: number }[];
	topStacks: WrappedStack[];
	bestDuo: WrappedStack | null;
	// Matches with tracked players on both teams.
	civilWars: {
		games: number;
		standings: { player: WrappedPlayerRef; wins: number; losses: number }[];
		latest: { matchId: number; startTime: number; teams: WrappedGroupSide[] } | null;
	};
	awards: WrappedAward[];
};

const round = (value: number, decimals = 1) => {
	const factor = 10 ** decimals;
	return Math.round(value * factor) / factor;
};
const rate = (wins: number, games: number) => (games > 0 ? round((wins / games) * 100) : 0);
const isWin = (row: WrappedRow) => row.team === row.winner;
const chronological = (a: WrappedRow, b: WrappedRow) =>
	a.startTime - b.startTime || a.matchId - b.matchId || a.playerId - b.playerId;
const toRef = (row: WrappedRow): WrappedPlayerRef => ({
	id: row.playerId,
	username: row.username,
	image: row.playerImage
});
const toHero = (row: WrappedRow): Hero => ({
	id: row.heroId,
	name: row.heroName,
	img: row.heroImg
});
const emptyCount = (): WrappedGroupCount => ({ games: 0, wins: 0, losses: 0 });

const toSide = (rows: WrappedRow[]): WrappedGroupSide => ({
	matchId: rows[0].matchId,
	startTime: rows[0].startTime,
	duration: rows[0].duration,
	won: isWin(rows[0]),
	players: rows.map((row) => ({
		player: toRef(row),
		hero: toHero(row),
		kills: row.kills,
		deaths: row.deaths,
		assists: row.assists
	}))
});

const dayIndexOf = (timestamp: number, year: number) => {
	const [y, m, d] = getLocalParts(timestamp).date.split('-').map(Number);
	return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(year, 0, 1)) / 86400000);
};

// Counts matches once and sides by result, bucketed by `bucket`.
const countBy = (sides: WrappedRow[][], size: number, bucket: (row: WrappedRow) => number) => {
	const counts = Array.from({ length: size }, emptyCount);
	const seen = new Set<number>();
	for (const side of sides) {
		const index = bucket(side[0]);
		if (index < 0 || index >= size) continue;
		if (!seen.has(side[0].matchId)) {
			seen.add(side[0].matchId);
			counts[index].games += 1;
		}
		if (isWin(side[0])) counts[index].wins += 1;
		else counts[index].losses += 1;
	}
	return counts;
};

const longestDayRun = (daily: WrappedGroupCount[]) => {
	let best: WrappedGroupStory['dayRun'] = null;
	let start = -1;
	for (let day = 0; day <= daily.length; day += 1) {
		const active = day < daily.length && daily[day].games > 0;
		if (active && start < 0) start = day;
		if (!active && start >= 0) {
			const length = day - start;
			if (!best || length > best.length) best = { length, start, end: day - 1 };
			start = -1;
		}
	}
	return best;
};

const topPlayerOf = (rows: WrappedRow[]) => {
	const counts = new Map<number, { player: WrappedPlayerRef; games: number }>();
	for (const row of rows) {
		const entry = counts.get(row.playerId) ?? { player: toRef(row), games: 0 };
		entry.games += 1;
		counts.set(row.playerId, entry);
	}
	return (
		[...counts.values()].sort(
			(a, b) => b.games - a.games || a.player.username.localeCompare(b.player.username)
		)[0] ?? null
	);
};

const calculateHeroPool = (rows: WrappedRow[]) => {
	const byHero = new Map<number, WrappedRow[]>();
	for (const row of rows) byHero.set(row.heroId, [...(byHero.get(row.heroId) ?? []), row]);
	return [...byHero.values()].map((heroRows) => ({
		...toHero(heroRows[0]),
		games: heroRows.length,
		wins: heroRows.filter(isWin).length,
		firstPlayed: heroRows[0].startTime,
		topPlayer: topPlayerOf(heroRows)!
	}));
};

const calculateCivilWars = (sidesByMatch: Map<number, WrappedRow[][]>) => {
	const standings = new Map<number, { player: WrappedPlayerRef; wins: number; losses: number }>();
	let latest: WrappedGroupStory['civilWars']['latest'] = null;
	let games = 0;
	for (const [matchId, sides] of sidesByMatch) {
		if (sides.length < 2) continue;
		games += 1;
		for (const row of sides.flat()) {
			const entry = standings.get(row.playerId) ?? { player: toRef(row), wins: 0, losses: 0 };
			if (isWin(row)) entry.wins += 1;
			else entry.losses += 1;
			standings.set(row.playerId, entry);
		}
		const startTime = sides[0][0].startTime;
		if (!latest || startTime > latest.startTime) {
			latest = { matchId, startTime, teams: sides.map(toSide) };
		}
	}
	return {
		games,
		standings: [...standings.values()].sort(
			(a, b) =>
				b.wins - a.wins || a.losses - b.losses || a.player.username.localeCompare(b.player.username)
		),
		latest
	};
};

export const buildWrappedGroupStory = ({
	report,
	rows,
	stories,
	sideRows = rows
}: {
	report: WrappedReport;
	rows: WrappedRow[];
	stories: Record<number, WrappedStory>;
	sideRows?: WrappedSideRow[];
}): WrappedGroupStory | null => {
	if (rows.length === 0) return null;
	const year = report.year;
	const ordered = rows.slice().sort(chronological);

	// Sides of the group, in order of their first appearance.
	const sideMap = new Map<string, WrappedRow[]>();
	for (const row of ordered) sideMap.set(sideKey(row), [...(sideMap.get(sideKey(row)) ?? []), row]);
	const sides = [...sideMap.values()];
	const sidesByMatch = new Map<number, WrappedRow[][]>();
	for (const side of sides) {
		sidesByMatch.set(side[0].matchId, [...(sidesByMatch.get(side[0].matchId) ?? []), side]);
	}

	const days = Math.round((Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000);
	const daily = countBy(sides, days, (row) => dayIndexOf(row.startTime, year));
	const busiest = daily.reduce<{ day: number; games: number } | null>(
		(best, count, day) => (count.games > (best?.games ?? 0) ? { day, games: count.games } : best),
		null
	);

	const wonSides = sides.filter((side) => isWin(side[0]));
	const fastestWin = wonSides.reduce<WrappedRow[] | null>(
		(best, side) => (!best || side[0].duration < best[0].duration ? side : best),
		null
	);
	const longestGame = sides.reduce<WrappedRow[] | null>(
		(best, side) => (!best || side[0].duration > best[0].duration ? side : best),
		null
	);
	const bestRow = ordered.reduce<WrappedRow | null>(
		(best, row) => (!best || row.impact > best.impact ? row : best),
		null
	);

	const pool = calculateHeroPool(ordered);
	const qualified = pool
		.filter((hero) => hero.games >= GROUP_HERO_GAMES)
		.map((hero) => ({
			id: hero.id,
			name: hero.name,
			img: hero.img,
			games: hero.games,
			winRate: rate(hero.wins, hero.games)
		}));
	const byWinRate = qualified
		.slice()
		.sort((a, b) => b.winRate - a.winRate || b.games - a.games || a.name.localeCompare(b.name));

	const stackSizes = Array.from({ length: 5 }, () => ({ games: 0, wins: 0, winRate: 0 }));
	for (const side of sides) {
		const entry = stackSizes[Math.min(5, side.length) - 1];
		entry.games += 1;
		entry.wins += isWin(side[0]) ? 1 : 0;
	}
	for (const entry of stackSizes) entry.winRate = rate(entry.wins, entry.games);

	const gold = ordered.reduce(
		(sum, row) => sum + ((row.gpm ?? 0) > 0 ? (row.gpm! * row.duration) / 60 : 0),
		0
	);

	return {
		year,
		isComplete: report.period.isComplete,
		dataThrough: report.period.dataThrough,
		totals: report.group.totals,
		previousTotals: report.group.previousTotals,
		previousComparison: report.group.previousComparison,
		sums: {
			kills: ordered.reduce((sum, row) => sum + row.kills, 0),
			deaths: ordered.reduce((sum, row) => sum + row.deaths, 0),
			assists: ordered.reduce((sum, row) => sum + row.assists, 0),
			gold: Math.round(gold),
			heroDamage: ordered.reduce((sum, row) => sum + (row.heroDamage ?? 0), 0)
		},
		firstGame: toSide(sides[0]),
		lastGame: toSide(sides[sides.length - 1]),
		fastestWin: fastestWin ? toSide(fastestWin) : null,
		longestGame: longestGame ? toSide(longestGame) : null,
		bestGame: bestRow ? toStoryGame(bestRow, groupSides([...rows, ...sideRows])) : null,
		daily,
		weekdays: countBy(sides, 7, (row) => getLocalParts(row.startTime).weekday),
		hourly: countBy(sides, 24, (row) => getLocalParts(row.startTime).hour),
		activeDays: daily.filter((count) => count.games > 0).length,
		dayRun: longestDayRun(daily),
		busiestDay: busiest,
		roster: report.players
			.slice()
			.sort(
				(a, b) =>
					b.totals.games - a.totals.games || a.player.username.localeCompare(b.player.username)
			)
			.map((player) => {
				const story = stories[player.player.id];
				const top = player.topHeroes[0];
				return {
					player: player.player,
					games: player.totals.games,
					wins: player.totals.wins,
					losses: player.totals.losses,
					winRate: player.totals.winRate,
					hours: player.totals.hours,
					avgImpact: player.totals.avgImpact,
					archetype: story?.archetype.name ?? '',
					mainFoil: story?.cards[0]?.foil ?? false,
					sideFoils:
						story?.cards
							.slice(1)
							.filter((card) => card.foil)
							.map((card) => card.name) ?? [],
					topHero: top ? { id: top.id, name: top.name, img: top.img } : null
				};
			}),
		heroPool: pool,
		bestHero: byWinRate[0] ?? null,
		worstHero: byWinRate.length > 1 ? byWinRate[byWinRate.length - 1] : null,
		roles: [1, 2, 3, 4, 5].map((role) => {
			const roleRows = ordered.filter((row) => row.role === role);
			const wins = roleRows.filter(isWin).length;
			return {
				role,
				games: roleRows.length,
				wins,
				winRate: rate(wins, roleRows.length),
				topPlayer: topPlayerOf(roleRows)
			};
		}),
		stackSizes,
		topStacks: report.group.topStacks,
		bestDuo: report.group.bestDuo,
		civilWars: calculateCivilWars(sidesByMatch),
		awards: report.group.awards
	};
};
