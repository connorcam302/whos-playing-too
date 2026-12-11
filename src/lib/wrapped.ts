// Pure calculations for Who's Playing Wrapped. The server module loads rows;
// everything here is deterministic so it can be unit tested without a database.

export const WRAPPED_FIRST_YEAR = 2021;
export const WRAPPED_TIME_ZONE = 'Europe/London';

// Minimum samples before a rate-based award or highlight is allowed.
export const WRAPPED_THRESHOLDS = {
	awardGames: 50,
	oneTrickGames: 30,
	bestHeroGames: 10,
	partnerGames: 10,
	duoGames: 20,
	stackGames: 5
} as const;

export type WrappedRow = {
	playerId: number;
	username: string;
	playerImage: string;
	matchId: number;
	startTime: number;
	duration: number;
	winner: string;
	team: string;
	role: number;
	heroId: number;
	heroName: string;
	heroImg: string;
	kills: number;
	deaths: number;
	assists: number;
	impact: number;
	gpm: number | null;
	heroDamage: number | null;
};

export type WrappedPlayerRef = {
	id: number;
	username: string;
	image: string;
};

export type WrappedHero = {
	id: number;
	name: string;
	img: string;
	games: number;
	wins: number;
	winRate: number;
	avgImpact: number;
};

export type WrappedGame = {
	matchId: number;
	startTime: number;
	duration: number;
	won: boolean;
	player: WrappedPlayerRef;
	hero: { id: number; name: string; img: string };
	role: number;
	kills: number;
	deaths: number;
	assists: number;
	impact: number;
};

export type WrappedStreak = {
	length: number;
	won: boolean;
	start: number;
	end: number;
};

export type WrappedPartner = {
	player: WrappedPlayerRef;
	games: number;
	wins: number;
	winRate: number;
};

export type WrappedStack = {
	players: WrappedPlayerRef[];
	games: number;
	wins: number;
	winRate: number;
};

export type WrappedTotals = {
	games: number;
	appearances: number;
	wins: number;
	sides: number;
	winRate: number;
	hours: number;
	activePlayers: number;
	heroesPlayed: number;
	avgImpact: number;
};

export type WrappedAwardKey =
	| 'most-games'
	| 'best-win-rate'
	| 'highest-impact'
	| 'hero-explorer'
	| 'one-trick'
	| 'night-owl'
	| 'win-streak'
	| 'loss-streak'
	| 'game-of-the-year'
	| 'marathon'
	| 'most-deaths';

export type WrappedAward = {
	key: WrappedAwardKey;
	title: string;
	description: string;
	tone: 'highlight' | 'neutral' | 'notorious';
	player: WrappedPlayerRef;
	value: string;
	detail?: string;
	hero?: { id: number; name: string; img: string };
	matchId?: number;
};

export type WrappedPersona = {
	key: string;
	label: string;
	description: string;
};

export type WrappedPlayer = {
	player: WrappedPlayerRef;
	totals: {
		games: number;
		wins: number;
		losses: number;
		winRate: number;
		hours: number;
		avgImpact: number;
		kills: number;
		deaths: number;
		assists: number;
		kda: number;
		heroesPlayed: number;
	};
	activityRank: number;
	activityRankOf: number;
	shareOfGroupGames: number;
	monthly: number[];
	hourly: number[];
	weekdays: number[];
	busiestMonth: number | null;
	favouriteHour: number | null;
	topHeroes: WrappedHero[];
	bestHero: WrappedHero | null;
	roles: { role: number; games: number; wins: number; winRate: number }[];
	bestGame: WrappedGame | null;
	worstGame: WrappedGame | null;
	longestGame: WrappedGame | null;
	winStreak: WrappedStreak | null;
	lossStreak: WrappedStreak | null;
	soloGames: number;
	partnerCount: number;
	topPartners: WrappedPartner[];
	bestPartner: WrappedPartner | null;
	personas: WrappedPersona[];
};

export type WrappedGroup = {
	totals: WrappedTotals;
	previousTotals: WrappedTotals | null;
	// Year-to-date reports compare with the same elapsed span of the previous year.
	previousComparison: 'full-year' | 'year-to-date';
	monthly: number[];
	hourly: number[];
	busiestDay: { date: string; games: number } | null;
	busiestMonth: number | null;
	topHeroes: WrappedHero[];
	topStacks: WrappedStack[];
	bestDuo: WrappedStack | null;
	awards: WrappedAward[];
};

export type WrappedReport = {
	year: number;
	period: {
		start: number;
		end: number;
		dataThrough: number;
		isComplete: boolean;
	};
	group: WrappedGroup;
	players: WrappedPlayer[];
	updatedAt: number;
};

// ----- Time helpers -------------------------------------------------------

export const getWrappedYearBounds = (year: number) => ({
	start: Date.UTC(year, 0, 1) / 1000,
	end: Date.UTC(year + 1, 0, 1) / 1000
});

// A year's Wrapped opens on 1 December of that year (UK time). Before then the
// latest available year is the previous one.
export const getLatestWrappedYear = (now = Date.now()) => {
	const parts = getLocalParts(Math.floor(now / 1000));
	const year = Number(parts.date.slice(0, 4));
	return parts.month === 11 ? year : year - 1;
};

export const isValidWrappedYear = (year: number, now = Date.now()) =>
	Number.isInteger(year) && year >= WRAPPED_FIRST_YEAR && year <= getLatestWrappedYear(now);

const localPartsFormatter = new Intl.DateTimeFormat('en-GB', {
	timeZone: WRAPPED_TIME_ZONE,
	year: 'numeric',
	month: '2-digit',
	day: '2-digit',
	hour: '2-digit',
	weekday: 'short',
	hourCycle: 'h23'
});

const weekdayIndex: Record<string, number> = {
	Mon: 0,
	Tue: 1,
	Wed: 2,
	Thu: 3,
	Fri: 4,
	Sat: 5,
	Sun: 6
};

// Local (Europe/London) calendar parts for a unix timestamp in seconds.
export const getLocalParts = (timestamp: number) => {
	const parts = localPartsFormatter.formatToParts(new Date(timestamp * 1000));
	const value = (type: Intl.DateTimeFormatPartTypes) =>
		parts.find((part) => part.type === type)?.value ?? '';
	return {
		date: `${value('year')}-${value('month')}-${value('day')}`,
		month: Number(value('month')) - 1,
		hour: Number(value('hour')) % 24,
		weekday: weekdayIndex[value('weekday')] ?? 0
	};
};

// The home page advertises Wrapped through December (UK time) only. Returns the
// year to promote, or null outside December.
export const getWrappedPromoYear = (now = Date.now()) => {
	const parts = getLocalParts(Math.floor(now / 1000));
	return parts.month === 11 ? Number(parts.date.slice(0, 4)) : null;
};

// Two accounts of one person in the same match (say, a lent smurf) would count
// that person twice; keep their first row for each match.
export const dedupePlayerMatches = (rows: WrappedRow[]) => {
	const seen = new Set<string>();
	return rows.filter((row) => {
		const key = `${row.matchId}:${row.playerId}`;
		if (seen.has(key)) return false;
		seen.add(key);
		return true;
	});
};

// ----- Small helpers ------------------------------------------------------

const rate = (wins: number, games: number) => (games > 0 ? (wins / games) * 100 : 0);
const round = (value: number, decimals = 1) => {
	const factor = 10 ** decimals;
	return Math.round(value * factor) / factor;
};
const indexOfMax = (values: number[]) => {
	let best = -1;
	values.forEach((value, index) => {
		if (value > 0 && (best === -1 || value > values[best])) best = index;
	});
	return best === -1 ? null : best;
};
const isWin = (row: Pick<WrappedRow, 'team' | 'winner'>) => row.team === row.winner;
const sideKey = (row: Pick<WrappedRow, 'matchId' | 'team'>) => `${row.matchId}:${row.team}`;
const toPlayerRef = (row: WrappedRow): WrappedPlayerRef => ({
	id: row.playerId,
	username: row.username,
	image: row.playerImage
});
const toGame = (row: WrappedRow): WrappedGame => ({
	matchId: row.matchId,
	startTime: row.startTime,
	duration: row.duration,
	won: isWin(row),
	player: toPlayerRef(row),
	hero: { id: row.heroId, name: row.heroName, img: row.heroImg },
	role: row.role,
	kills: row.kills,
	deaths: row.deaths,
	assists: row.assists,
	impact: row.impact
});
const chronological = (a: WrappedRow, b: WrappedRow) =>
	a.startTime - b.startTime || a.matchId - b.matchId;

const pickBy = <T>(items: T[], score: (item: T) => number, tieBreak: (a: T, b: T) => number) =>
	items.slice().sort((a, b) => score(b) - score(a) || tieBreak(a, b))[0] ?? null;

// ----- Aggregations -------------------------------------------------------

export const calculateTotals = (rows: WrappedRow[]): WrappedTotals => {
	const games = new Map<number, number>();
	const sides = new Map<string, boolean>();
	const players = new Set<number>();
	const heroes = new Set<number>();
	let impact = 0;

	for (const row of rows) {
		games.set(row.matchId, row.duration);
		sides.set(sideKey(row), isWin(row));
		players.add(row.playerId);
		heroes.add(row.heroId);
		impact += row.impact;
	}

	const wins = [...sides.values()].filter(Boolean).length;
	const seconds = [...games.values()].reduce((total, duration) => total + duration, 0);

	return {
		games: games.size,
		appearances: rows.length,
		wins,
		sides: sides.size,
		winRate: round(rate(wins, sides.size)),
		hours: round(seconds / 3600, 0),
		activePlayers: players.size,
		heroesPlayed: heroes.size,
		avgImpact: rows.length > 0 ? round(impact / rows.length) : 0
	};
};

const calculateHeroes = (rows: WrappedRow[]): WrappedHero[] => {
	const heroes = new Map<
		number,
		{ row: WrappedRow; games: number; wins: number; impact: number }
	>();
	for (const row of rows) {
		const entry = heroes.get(row.heroId) ?? { row, games: 0, wins: 0, impact: 0 };
		entry.games += 1;
		entry.wins += isWin(row) ? 1 : 0;
		entry.impact += row.impact;
		heroes.set(row.heroId, entry);
	}
	return [...heroes.values()]
		.map(({ row, games, wins, impact }) => ({
			id: row.heroId,
			name: row.heroName,
			img: row.heroImg,
			games,
			wins,
			winRate: round(rate(wins, games)),
			avgImpact: round(impact / games)
		}))
		.sort((a, b) => b.games - a.games || b.wins - a.wins || a.name.localeCompare(b.name));
};

// Distinct games per local month / hour; rows from the same match count once.
const calculateDistribution = (rows: WrappedRow[]) => {
	const monthly = Array(12).fill(0) as number[];
	const hourly = Array(24).fill(0) as number[];
	const weekdays = Array(7).fill(0) as number[];
	const days = new Map<string, number>();
	const seen = new Set<number>();

	for (const row of rows) {
		if (seen.has(row.matchId)) continue;
		seen.add(row.matchId);
		const local = getLocalParts(row.startTime);
		monthly[local.month] += 1;
		hourly[local.hour] += 1;
		weekdays[local.weekday] += 1;
		days.set(local.date, (days.get(local.date) ?? 0) + 1);
	}

	const busiestDay = [...days.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];

	return {
		monthly,
		hourly,
		weekdays,
		busiestDay: busiestDay ? { date: busiestDay[0], games: busiestDay[1] } : null
	};
};

// Longest consecutive run of wins and losses, in start order, for one person.
export const calculateStreaks = (rows: WrappedRow[]) => {
	let bestWin: WrappedStreak | null = null;
	let bestLoss: WrappedStreak | null = null;
	let current: WrappedStreak | null = null;
	const seen = new Set<number>();

	for (const row of rows.slice().sort(chronological)) {
		if (seen.has(row.matchId)) continue;
		seen.add(row.matchId);
		const won = isWin(row);
		const previous: WrappedStreak | null = current;
		const next: WrappedStreak =
			previous !== null && previous.won === won
				? { length: previous.length + 1, won, start: previous.start, end: row.startTime }
				: { length: 1, won, start: row.startTime, end: row.startTime };
		current = next;
		if (won && (bestWin === null || next.length > bestWin.length)) bestWin = next;
		if (!won && (bestLoss === null || next.length > bestLoss.length)) bestLoss = next;
	}

	return {
		winStreak: bestWin !== null && bestWin.length >= 2 ? bestWin : null,
		lossStreak: bestLoss !== null && bestLoss.length >= 2 ? bestLoss : null
	};
};

// Groups tracked people who were on the same side of the same match.
const calculateSides = (rows: WrappedRow[]) => {
	const sides = new Map<string, { won: boolean; players: Map<number, WrappedPlayerRef> }>();
	for (const row of rows) {
		const key = sideKey(row);
		const side = sides.get(key) ?? { won: isWin(row), players: new Map() };
		side.players.set(row.playerId, toPlayerRef(row));
		sides.set(key, side);
	}
	return [...sides.values()];
};

const calculateStacks = (sides: ReturnType<typeof calculateSides>) => {
	const stacks = new Map<string, WrappedStack>();
	const duos = new Map<string, WrappedStack>();
	const addTo = (map: Map<string, WrappedStack>, players: WrappedPlayerRef[], won: boolean) => {
		const key = players.map((player) => player.id).join('-');
		const entry = map.get(key) ?? { players, games: 0, wins: 0, winRate: 0 };
		entry.games += 1;
		entry.wins += won ? 1 : 0;
		entry.winRate = round(rate(entry.wins, entry.games));
		map.set(key, entry);
	};

	for (const side of sides) {
		const players = [...side.players.values()].sort((a, b) => a.id - b.id);
		if (players.length < 2) continue;
		addTo(stacks, players, side.won);
		for (let i = 0; i < players.length; i += 1) {
			for (let j = i + 1; j < players.length; j += 1)
				addTo(duos, [players[i], players[j]], side.won);
		}
	}

	const byName = (a: WrappedStack, b: WrappedStack) =>
		a.players
			.map((player) => player.username)
			.join()
			.localeCompare(b.players.map((player) => player.username).join());

	return {
		topStacks: [...stacks.values()]
			.filter((stack) => stack.games >= WRAPPED_THRESHOLDS.stackGames)
			.sort((a, b) => b.games - a.games || b.players.length - a.players.length || byName(a, b))
			.slice(0, 5),
		bestDuo: pickBy(
			[...duos.values()].filter((duo) => duo.games >= WRAPPED_THRESHOLDS.duoGames),
			(duo) => duo.winRate,
			(a, b) => b.games - a.games || byName(a, b)
		)
	};
};

const calculatePartners = (playerId: number, sides: ReturnType<typeof calculateSides>) => {
	const partners = new Map<number, WrappedPartner>();
	let soloGames = 0;
	for (const side of sides) {
		if (!side.players.has(playerId)) continue;
		if (side.players.size === 1) soloGames += 1;
		for (const [id, player] of side.players) {
			if (id === playerId) continue;
			const entry = partners.get(id) ?? { player, games: 0, wins: 0, winRate: 0 };
			entry.games += 1;
			entry.wins += side.won ? 1 : 0;
			entry.winRate = round(rate(entry.wins, entry.games));
			partners.set(id, entry);
		}
	}
	const all = [...partners.values()];
	return {
		partnerCount: all.length,
		soloGames,
		topPartners: all
			.slice()
			.sort((a, b) => b.games - a.games || a.player.username.localeCompare(b.player.username))
			.slice(0, 5),
		bestPartner: pickBy(
			all.filter((partner) => partner.games >= WRAPPED_THRESHOLDS.partnerGames),
			(partner) => partner.winRate,
			(a, b) => b.games - a.games || a.player.username.localeCompare(b.player.username)
		)
	};
};

const isLateNight = (hour: number) => hour < 5;
const isWeekend = (weekday: number) => weekday >= 5;

export const calculatePersonas = (player: {
	games: number;
	hourly: number[];
	weekdays: number[];
	topHeroes: WrappedHero[];
	heroesPlayed: number;
	soloGames: number;
	roles: { role: number; games: number }[];
}): WrappedPersona[] => {
	if (player.games < 10) return [];
	const personas: WrappedPersona[] = [];
	const share = (value: number) => value / player.games;
	const lateNight = player.hourly.reduce(
		(sum, games, hour) => sum + (isLateNight(hour) ? games : 0),
		0
	);
	const weekend = player.weekdays.reduce(
		(sum, games, day) => sum + (isWeekend(day) ? games : 0),
		0
	);
	const topHero = player.topHeroes[0];
	const topRole = player.roles[0];

	if (share(lateNight) >= 0.2) {
		personas.push({
			key: 'night-owl',
			label: 'Night owl',
			description: `${Math.round(share(lateNight) * 100)}% of games started between midnight and 5am`
		});
	}
	if (share(weekend) >= 0.45) {
		personas.push({
			key: 'weekend-warrior',
			label: 'Weekend warrior',
			description: `${Math.round(share(weekend) * 100)}% of games on a Saturday or Sunday`
		});
	}
	if (topHero && share(topHero.games) >= 0.2) {
		personas.push({
			key: 'loyalist',
			label: `${topHero.name} loyalist`,
			description: `${Math.round(share(topHero.games) * 100)}% of games on one hero`
		});
	} else if (player.heroesPlayed >= 40 || player.heroesPlayed / player.games >= 0.5) {
		personas.push({
			key: 'explorer',
			label: 'Hero explorer',
			description: `${player.heroesPlayed} different heroes`
		});
	}
	if (topRole && share(topRole.games) >= 0.6) {
		personas.push({
			key: 'specialist',
			label: 'Role specialist',
			description: `${Math.round(share(topRole.games) * 100)}% of games in one position`
		});
	}
	if (share(player.soloGames) >= 0.5) {
		personas.push({
			key: 'lone-wolf',
			label: 'Lone wolf',
			description: `${Math.round(share(player.soloGames) * 100)}% of games without another tracked player`
		});
	} else if (share(player.soloGames) <= 0.1) {
		personas.push({
			key: 'stack-regular',
			label: 'Stack regular',
			description: `${Math.round((1 - share(player.soloGames)) * 100)}% of games with the group`
		});
	}
	return personas.slice(0, 3);
};

const calculatePlayer = (
	rows: WrappedRow[],
	sides: ReturnType<typeof calculateSides>
): Omit<WrappedPlayer, 'activityRank' | 'activityRankOf' | 'shareOfGroupGames'> => {
	const player = toPlayerRef(rows[0]);
	const wins = rows.filter(isWin).length;
	const sum = (pick: (row: WrappedRow) => number) =>
		rows.reduce((total, row) => total + pick(row), 0);
	const kills = sum((row) => row.kills);
	const deaths = sum((row) => row.deaths);
	const assists = sum((row) => row.assists);
	const heroes = calculateHeroes(rows);
	const distribution = calculateDistribution(rows);
	const roles = [1, 2, 3, 4, 5]
		.map((role) => {
			const roleRows = rows.filter((row) => row.role === role);
			const roleWins = roleRows.filter(isWin).length;
			return {
				role,
				games: roleRows.length,
				wins: roleWins,
				winRate: round(rate(roleWins, roleRows.length))
			};
		})
		.filter((role) => role.games > 0)
		.sort((a, b) => b.games - a.games || a.role - b.role);
	const byImpact = rows.slice().sort((a, b) => b.impact - a.impact || chronological(a, b));
	const longest = rows.slice().sort((a, b) => b.duration - a.duration || chronological(a, b))[0];
	const partners = calculatePartners(player.id, sides);
	const streaks = calculateStreaks(rows);
	const hourly = distribution.hourly;

	return {
		player,
		totals: {
			games: rows.length,
			wins,
			losses: rows.length - wins,
			winRate: round(rate(wins, rows.length)),
			hours: round(sum((row) => row.duration) / 3600, 0),
			avgImpact: round(sum((row) => row.impact) / rows.length),
			kills,
			deaths,
			assists,
			kda: round((kills + assists) / Math.max(1, deaths), 2),
			heroesPlayed: heroes.length
		},
		monthly: distribution.monthly,
		hourly,
		weekdays: distribution.weekdays,
		busiestMonth: indexOfMax(distribution.monthly),
		favouriteHour: indexOfMax(hourly),
		topHeroes: heroes.slice(0, 5),
		bestHero: pickBy(
			heroes.filter((hero) => hero.games >= WRAPPED_THRESHOLDS.bestHeroGames),
			(hero) => hero.winRate,
			(a, b) => b.games - a.games || b.avgImpact - a.avgImpact
		),
		roles,
		bestGame: byImpact[0] ? toGame(byImpact[0]) : null,
		worstGame: byImpact.length > 1 ? toGame(byImpact[byImpact.length - 1]) : null,
		longestGame: longest ? toGame(longest) : null,
		winStreak: streaks.winStreak,
		lossStreak: streaks.lossStreak,
		soloGames: partners.soloGames,
		partnerCount: partners.partnerCount,
		topPartners: partners.topPartners,
		bestPartner: partners.bestPartner,
		personas: calculatePersonas({
			games: rows.length,
			hourly,
			weekdays: distribution.weekdays,
			topHeroes: heroes,
			heroesPlayed: heroes.length,
			soloGames: partners.soloGames,
			roles
		})
	};
};

const formatDuration = (seconds: number) =>
	`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

export const calculateAwards = (players: WrappedPlayer[], rows: WrappedRow[]): WrappedAward[] => {
	const awards: WrappedAward[] = [];
	const qualified = players.filter(
		(player) => player.totals.games >= WRAPPED_THRESHOLDS.awardGames
	);
	const byName = (a: WrappedPlayer, b: WrappedPlayer) =>
		a.player.username.localeCompare(b.player.username);
	const push = (award: WrappedAward | null) => {
		if (award) awards.push(award);
	};
	const playerAward = (
		pool: WrappedPlayer[],
		score: (player: WrappedPlayer) => number,
		build: (player: WrappedPlayer) => Omit<WrappedAward, 'player'>
	) => {
		const winner = pickBy(
			pool.filter((player) => score(player) > 0),
			score,
			(a, b) => b.totals.games - a.totals.games || byName(a, b)
		);
		return winner ? { ...build(winner), player: winner.player } : null;
	};
	const gameAward = (
		game: WrappedRow | undefined,
		build: (game: WrappedGame) => Omit<WrappedAward, 'player'>
	) => {
		if (!game) return null;
		const wrappedGame = toGame(game);
		return { ...build(wrappedGame), player: wrappedGame.player };
	};

	push(
		playerAward(
			players,
			(player) => player.totals.games,
			(player) => ({
				key: 'most-games',
				title: 'Most dedicated',
				description: 'Most games played',
				tone: 'highlight',
				value: `${player.totals.games} games`,
				detail: `${player.totals.hours} hours`
			})
		)
	);
	push(
		playerAward(
			qualified,
			(player) => player.totals.winRate,
			(player) => ({
				key: 'best-win-rate',
				title: 'Winner',
				description: `Best win rate, ${WRAPPED_THRESHOLDS.awardGames}+ games`,
				tone: 'highlight',
				value: `${player.totals.winRate}%`,
				detail: `${player.totals.wins}–${player.totals.losses}`
			})
		)
	);
	push(
		playerAward(
			qualified,
			(player) => player.totals.avgImpact,
			(player) => ({
				key: 'highest-impact',
				title: 'Most impactful',
				description: `Highest average impact, ${WRAPPED_THRESHOLDS.awardGames}+ games`,
				tone: 'highlight',
				value: `${player.totals.avgImpact}`,
				detail: `${player.totals.games} games`
			})
		)
	);
	push(
		playerAward(
			players,
			(player) => player.totals.heroesPlayed,
			(player) => ({
				key: 'hero-explorer',
				title: 'Hero explorer',
				description: 'Most different heroes played',
				tone: 'neutral',
				value: `${player.totals.heroesPlayed} heroes`
			})
		)
	);
	push(
		playerAward(
			players.filter(
				(player) =>
					player.totals.games >= WRAPPED_THRESHOLDS.oneTrickGames && player.topHeroes.length > 0
			),
			(player) => player.topHeroes[0].games / player.totals.games,
			(player) => ({
				key: 'one-trick',
				title: 'One-trick',
				description: `Biggest share of games on one hero, ${WRAPPED_THRESHOLDS.oneTrickGames}+ games`,
				tone: 'neutral',
				value: `${Math.round((player.topHeroes[0].games / player.totals.games) * 100)}%`,
				detail: `${player.topHeroes[0].games} ${player.topHeroes[0].name} games`,
				hero: {
					id: player.topHeroes[0].id,
					name: player.topHeroes[0].name,
					img: player.topHeroes[0].img
				}
			})
		)
	);
	push(
		playerAward(
			players,
			(player) =>
				player.hourly.reduce((sum, games, hour) => sum + (isLateNight(hour) ? games : 0), 0),
			(player) => ({
				key: 'night-owl',
				title: 'Night owl',
				description: 'Most games started between midnight and 5am',
				tone: 'neutral',
				value: `${player.hourly.slice(0, 5).reduce((sum, games) => sum + games, 0)} games`
			})
		)
	);
	push(
		playerAward(
			players,
			(player) => player.winStreak?.length ?? 0,
			(player) => ({
				key: 'win-streak',
				title: 'Unstoppable',
				description: 'Longest winning streak',
				tone: 'highlight',
				value: `${player.winStreak!.length} wins`
			})
		)
	);
	push(
		playerAward(
			players,
			(player) => player.lossStreak?.length ?? 0,
			(player) => ({
				key: 'loss-streak',
				title: 'Tilt-proof',
				description: 'Longest losing streak, and still queued',
				tone: 'notorious',
				value: `${player.lossStreak!.length} losses`
			})
		)
	);

	const sorted = (compare: (a: WrappedRow, b: WrappedRow) => number) =>
		rows.slice().sort((a, b) => compare(a, b) || chronological(a, b))[0];

	push(
		gameAward(
			sorted((a, b) => b.impact - a.impact),
			(game) => ({
				key: 'game-of-the-year',
				title: 'Game of the year',
				description: 'Highest single-game impact',
				tone: 'highlight',
				value: `${game.impact} impact`,
				detail: `${game.kills}/${game.deaths}/${game.assists}`,
				hero: game.hero,
				matchId: game.matchId
			})
		)
	);
	push(
		gameAward(
			sorted((a, b) => b.duration - a.duration),
			(game) => ({
				key: 'marathon',
				title: 'Marathon',
				description: 'Longest game',
				tone: 'neutral',
				value: formatDuration(game.duration),
				detail: game.won ? 'Won' : 'Lost',
				hero: game.hero,
				matchId: game.matchId
			})
		)
	);
	push(
		gameAward(
			sorted((a, b) => b.deaths - a.deaths),
			(game) => ({
				key: 'most-deaths',
				title: 'Courier of the year',
				description: 'Most deaths in one game',
				tone: 'notorious',
				value: `${game.deaths} deaths`,
				detail: `${game.kills}/${game.deaths}/${game.assists}`,
				hero: game.hero,
				matchId: game.matchId
			})
		)
	);

	return awards;
};

export const buildWrappedReport = ({
	year,
	rows,
	previousRows,
	now = Date.now()
}: {
	year: number;
	rows: WrappedRow[];
	previousRows: WrappedRow[] | null;
	now?: number;
}): WrappedReport => {
	const bounds = getWrappedYearBounds(year);
	const nowSeconds = Math.floor(now / 1000);
	const sides = calculateSides(rows);
	const groupTotals = calculateTotals(rows);
	const distribution = calculateDistribution(rows);
	const stacks = calculateStacks(sides);

	const rowsByPlayer = new Map<number, WrappedRow[]>();
	for (const row of rows) {
		const playerRows = rowsByPlayer.get(row.playerId) ?? [];
		playerRows.push(row);
		rowsByPlayer.set(row.playerId, playerRows);
	}

	const partialPlayers = [...rowsByPlayer.values()]
		.map((playerRows) => calculatePlayer(playerRows, sides))
		.sort(
			(a, b) =>
				b.totals.games - a.totals.games || a.player.username.localeCompare(b.player.username)
		);
	const players: WrappedPlayer[] = partialPlayers.map((player, index) => ({
		...player,
		activityRank: index + 1,
		activityRankOf: partialPlayers.length,
		shareOfGroupGames: round(rate(player.totals.games, groupTotals.games))
	}));

	return {
		year,
		period: {
			start: bounds.start,
			end: bounds.end,
			dataThrough: Math.min(bounds.end, nowSeconds),
			isComplete: nowSeconds >= bounds.end
		},
		group: {
			totals: groupTotals,
			previousTotals:
				previousRows && previousRows.length > 0 ? calculateTotals(previousRows) : null,
			previousComparison: nowSeconds >= bounds.end ? 'full-year' : 'year-to-date',
			monthly: distribution.monthly,
			hourly: distribution.hourly,
			busiestDay: distribution.busiestDay,
			busiestMonth: indexOfMax(distribution.monthly),
			topHeroes: calculateHeroes(rows).slice(0, 10),
			topStacks: stacks.topStacks,
			bestDuo: stacks.bestDuo,
			awards: calculateAwards(players, rows)
		},
		players,
		updatedAt: nowSeconds
	};
};
