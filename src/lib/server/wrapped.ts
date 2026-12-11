import { and, eq, gt, gte, inArray, lt, not, sql } from 'drizzle-orm';
import { db } from '$lib/server/database';
import { accounts, heroes, matchData, matches, players } from '$lib/server/schema';
import { hiddenFromAggregatePlayerIds } from '$lib/server/visibility-config';
import {
	buildWrappedReport,
	getWrappedYearBounds,
	WRAPPED_FIRST_YEAR,
	type WrappedReport,
	type WrappedRow
} from '$lib/wrapped';

// Finished years never change, so they can be cached for much longer.
const CURRENT_YEAR_CACHE_MS = 10 * 60 * 1000;
const PAST_YEAR_CACHE_MS = 6 * 60 * 60 * 1000;

const cache = new Map<number, { expiresAt: number; value: WrappedReport }>();
const requests = new Map<number, Promise<WrappedReport>>();

const visiblePlayerFilter = () =>
	hiddenFromAggregatePlayerIds.length > 0
		? not(inArray(players.id, hiddenFromAggregatePlayerIds))
		: sql`true`;

// Eligible population: visible people, main (non-smurf) accounts, games longer
// than 15 minutes, every lobby and game mode. Matches /stats defaults.
const loadRows = async (start: number, end: number): Promise<WrappedRow[]> =>
	await db
		.select({
			playerId: players.id,
			username: players.username,
			playerImage: accounts.image,
			matchId: matches.id,
			startTime: matches.startTime,
			duration: matches.duration,
			winner: matches.winner,
			team: matchData.team,
			role: matchData.role,
			heroId: heroes.id,
			heroName: heroes.name,
			heroImg: heroes.img,
			kills: matchData.kills,
			deaths: matchData.deaths,
			assists: matchData.assists,
			impact: matchData.impact
		})
		.from(matchData)
		.innerJoin(accounts, eq(accounts.accountId, matchData.playerId))
		.innerJoin(players, eq(players.id, accounts.owner))
		.innerJoin(matches, eq(matches.id, matchData.matchId))
		.innerJoin(heroes, eq(heroes.id, matchData.heroId))
		.where(
			and(
				gte(matches.startTime, start),
				lt(matches.startTime, end),
				gt(matches.duration, 900),
				eq(accounts.smurf, false),
				visiblePlayerFilter()
			)
		);

const buildReport = async (year: number) => {
	const now = Date.now();
	const nowSeconds = Math.floor(now / 1000);
	const bounds = getWrappedYearBounds(year);
	const previous = getWrappedYearBounds(year - 1);
	// An unfinished year is compared with the same elapsed span of last year.
	const previousEnd =
		nowSeconds >= bounds.end
			? previous.end
			: Math.min(previous.end, previous.start + (nowSeconds - bounds.start));

	const [rows, previousRows] = await Promise.all([
		loadRows(bounds.start, bounds.end),
		year > WRAPPED_FIRST_YEAR ? loadRows(previous.start, previousEnd) : Promise.resolve(null)
	]);

	return buildWrappedReport({ year, rows, previousRows, now });
};

export const getWrappedReport = async (year: number): Promise<WrappedReport> => {
	const cached = cache.get(year);
	if (cached && cached.expiresAt > Date.now()) return cached.value;

	const pending = requests.get(year);
	if (pending) return await pending;

	const request = buildReport(year)
		.then((value) => {
			const lifetime = value.period.isComplete ? PAST_YEAR_CACHE_MS : CURRENT_YEAR_CACHE_MS;
			cache.set(year, { expiresAt: Date.now() + lifetime, value });
			return value;
		})
		.finally(() => requests.delete(year));
	requests.set(year, request);
	return await request;
};
