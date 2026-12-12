import { and, eq, gt, gte, inArray, lt, not, sql } from 'drizzle-orm';
import { db } from '$lib/server/database';
import { accounts, heroes, matchData, matches, players } from '$lib/server/schema';
import { hiddenFromAggregatePlayerIds } from '$lib/server/visibility-config';
import {
	buildWrappedReport,
	getLatestWrappedYear,
	getWrappedYearBounds,
	WRAPPED_FIRST_YEAR,
	dedupePlayerMatches,
	type WrappedReport,
	type WrappedRow
} from '$lib/wrapped';
import {
	addFoils,
	buildWrappedStories,
	toCollectionYear,
	type FoilCounts,
	type WrappedCollectionYear,
	type WrappedSideRow,
	type WrappedStory
} from '$lib/wrapped-story';
import { buildWrappedGroupStory, type WrappedGroupStory } from '$lib/wrapped-group-story';

type WrappedBundle = {
	report: WrappedReport;
	stories: Record<number, WrappedStory>;
	group: WrappedGroupStory | null;
	// Foils each player has been given up to and including this year.
	foilsThrough: FoilCounts;
};

// Finished years never change, so they can be cached for much longer.
const CURRENT_YEAR_CACHE_MS = 10 * 60 * 1000;
const PAST_YEAR_CACHE_MS = 6 * 60 * 60 * 1000;

const cache = new Map<number, { expiresAt: number; value: WrappedBundle }>();
const requests = new Map<number, Promise<WrappedBundle>>();

const visiblePlayerFilter = () =>
	hiddenFromAggregatePlayerIds.length > 0
		? not(inArray(players.id, hiddenFromAggregatePlayerIds))
		: sql`true`;

// Eligible population: visible people on every account they own, smurfs
// included, in games longer than 15 minutes, every lobby and game mode.
const loadRows = async (start: number, end: number): Promise<WrappedRow[]> =>
	dedupePlayerMatches(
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
				impact: matchData.impact,
				gpm: matchData.goldPerMin,
				heroDamage: matchData.heroDamage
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
					visiblePlayerFilter()
				)
			)
	);

// Every tracked player on each side of the year's matches, without the
// group-visibility filter: the teammates a match page shows.
const loadSideRows = async (start: number, end: number): Promise<WrappedSideRow[]> =>
	await db
		.select({
			matchId: matches.id,
			team: matchData.team,
			playerId: players.id,
			username: players.username,
			playerImage: accounts.image
		})
		.from(matchData)
		.innerJoin(accounts, eq(accounts.accountId, matchData.playerId))
		.innerJoin(players, eq(players.id, accounts.owner))
		.innerJoin(matches, eq(matches.id, matchData.matchId))
		.where(
			and(gte(matches.startTime, start), lt(matches.startTime, end), gt(matches.duration, 900))
		);

const buildBundle = async (year: number): Promise<WrappedBundle> => {
	const now = Date.now();
	const nowSeconds = Math.floor(now / 1000);
	const bounds = getWrappedYearBounds(year);
	const previous = getWrappedYearBounds(year - 1);
	// An unfinished year is compared with the same elapsed span of last year.
	const previousEnd =
		nowSeconds >= bounds.end
			? previous.end
			: Math.min(previous.end, previous.start + (nowSeconds - bounds.start));

	// Foils are spread across years, so a year needs the foils given before it:
	// the previous year's bundle, which in turn builds (or reuses) the years before.
	const [rows, previousRows, sideRows, pastFoils] = await Promise.all([
		loadRows(bounds.start, bounds.end),
		year > WRAPPED_FIRST_YEAR ? loadRows(previous.start, previousEnd) : Promise.resolve(null),
		loadSideRows(bounds.start, bounds.end),
		year > WRAPPED_FIRST_YEAR
			? getWrappedBundle(year - 1).then((bundle) => bundle.foilsThrough)
			: Promise.resolve({})
	]);

	const report = buildWrappedReport({ year, rows, previousRows, now });
	const stories = buildWrappedStories({ report, rows, previousRows, sideRows, pastFoils });
	return {
		report,
		stories,
		group: buildWrappedGroupStory({ report, rows, stories, sideRows }),
		foilsThrough: addFoils(pastFoils, Object.values(stories))
	};
};

const getWrappedBundle = async (year: number): Promise<WrappedBundle> => {
	const cached = cache.get(year);
	if (cached && cached.expiresAt > Date.now()) return cached.value;

	const pending = requests.get(year);
	if (pending) return await pending;

	const request = buildBundle(year)
		.then((value) => {
			const lifetime = value.report.period.isComplete ? PAST_YEAR_CACHE_MS : CURRENT_YEAR_CACHE_MS;
			cache.set(year, { expiresAt: Date.now() + lifetime, value });
			return value;
		})
		.finally(() => requests.delete(year));
	requests.set(year, request);
	return await request;
};

export const getWrappedReport = async (year: number): Promise<WrappedReport> =>
	(await getWrappedBundle(year)).report;

export const getWrappedStory = async (
	year: number,
	playerId: number
): Promise<WrappedStory | null> => (await getWrappedBundle(year)).stories[playerId] ?? null;

export const getWrappedGroupStory = async (year: number): Promise<WrappedGroupStory | null> =>
	(await getWrappedBundle(year)).group;

// Every hand the player has been dealt, newest year first: one entry per open
// Wrapped year in which they have a story. Builds (or reuses) each year's bundle.
export const getWrappedCollection = async (playerId: number): Promise<WrappedCollectionYear[]> => {
	const years: number[] = [];
	for (let year = getLatestWrappedYear(); year >= WRAPPED_FIRST_YEAR; year -= 1) years.push(year);
	const stories = await Promise.all(years.map((year) => getWrappedStory(year, playerId)));
	return stories.flatMap((story) => (story ? [toCollectionYear(story)] : []));
};
