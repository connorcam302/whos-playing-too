import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildWrappedReport, type WrappedRow } from './wrapped';
import {
	addFoils,
	assignArchetypes,
	awardFoils,
	FOILS_PER_YEAR,
	buildWrappedStories,
	percentileOf,
	toCollectionYear,
	type WrappedStory
} from './wrapped-story';

const yearStart = Date.UTC(2026, 0, 1) / 1000;
const day = 24 * 60 * 60;

const row = (matchId: number, extra: Partial<WrappedRow> = {}): WrappedRow => ({
	playerId: 1,
	username: 'Alpha',
	playerImage: '',
	matchId,
	startTime: yearStart + matchId * day + 20 * 3600,
	duration: 1800,
	winner: 'radiant',
	team: 'radiant',
	role: 1,
	heroId: 1,
	heroName: 'Axe',
	heroImg: '',
	kills: 5,
	deaths: 5,
	assists: 5,
	impact: 100,
	gpm: 500,
	heroDamage: 20000,
	...extra
});

const build = (rows: WrappedRow[], previousRows: WrappedRow[] | null = null) => {
	const report = buildWrappedReport({
		year: 2026,
		rows,
		previousRows,
		now: Date.UTC(2027, 0, 5)
	});
	return { report, stories: buildWrappedStories({ report, rows, previousRows }) };
};

test('percentiles place the top at 1 and the bottom at 0', () => {
	assert.equal(percentileOf(10, [1, 5, 10]), 1);
	assert.equal(percentileOf(1, [1, 5, 10]), 0);
	assert.equal(percentileOf(5, [1, 5, 10]), 0.5);
	assert.equal(percentileOf(5, [5]), 0.5);
	assert.equal(percentileOf(5, [5, 5, 5]), 0.5);
});

test('archetype assignment prefers unique types for the strongest scores', () => {
	const assigned = assignArchetypes([
		{
			playerId: 1,
			scores: [
				{ key: 'assassin', score: 0.9 },
				{ key: 'grinder', score: 0.8 }
			]
		},
		{
			playerId: 2,
			scores: [
				{ key: 'assassin', score: 0.85 },
				{ key: 'grinder', score: 0.7 }
			]
		},
		{ playerId: 3, scores: [{ key: 'assassin', score: 0.6 }] },
		{ playerId: 4, scores: [{ key: 'closer', score: 0.3 }] }
	]);
	assert.equal(assigned.get(1)?.key, 'assassin');
	assert.equal(assigned.get(2)?.key, 'grinder');
	// No unused type left above the threshold: falls back to their own best.
	assert.equal(assigned.get(3)?.key, 'assassin');
	// Nothing above the threshold: no type (the story uses The All-Rounder).
	assert.equal(assigned.has(4), false);
});

test('stories carry first and last games, partners and previous year', () => {
	const rows: WrappedRow[] = [];
	for (let match = 1; match <= 20; match += 1) {
		rows.push(row(match, { kills: 12 }));
		if (match <= 12) {
			rows.push(row(match, { playerId: 2, username: 'Bravo', role: 5, kills: 1, assists: 20 }));
		}
	}
	const previous = [row(1, { startTime: yearStart - 100 * day, team: 'dire' })];
	const { stories } = build(rows, previous);
	const alpha = stories[1];

	assert.equal(alpha.firstGame.matchId, 1);
	assert.equal(alpha.lastGame.matchId, 20);
	assert.equal(alpha.summary.topPartners[0].player.username, 'Bravo');
	assert.equal(alpha.partnerHours, 6);
	assert.equal(alpha.topHeroHours, 10);
	assert.deepEqual(alpha.previous, { games: 1, winRate: 0, avgImpact: 100 });
	assert.equal(alpha.perGame.kills, 12);
	assert.equal(alpha.rankings.find((ranking) => ranking.key === 'kills')?.rank, 1);
	assert.equal(alpha.rankings.find((ranking) => ranking.key === 'kills')?.of, 2);
	assert.notEqual(alpha.archetype.key, stories[2].archetype.key);
	assert.equal(stories[2].archetype.key, 'guardian');
});

test('players under the pool threshold are cameos without rankings', () => {
	const rows = [row(1), row(2), row(3)];
	const { stories } = build(rows);
	assert.equal(stories[1].archetype.key, 'cameo');
	assert.deepEqual(stories[1].rankings, []);
	assert.equal(stories[1].busiestDay, null);
	assert.equal(stories[1].bestMonth, null);
});

test('hero pool is in first-play order and daily counts use UK days', () => {
	const rows = [
		row(3, { heroId: 2, heroName: 'Lina' }),
		row(1),
		row(2),
		// 23:30 UTC on 1 July is 00:30 on 2 July in London.
		row(4, { startTime: Date.UTC(2026, 6, 1, 23, 30) / 1000 })
	];
	const { stories } = build(rows);
	const alpha = stories[1];
	assert.deepEqual(
		alpha.heroPool.map((hero) => [hero.name, hero.games]),
		[
			['Axe', 3],
			['Lina', 1]
		]
	);
	assert.equal(alpha.daily.length, 365);
	assert.equal(alpha.daily[1], 1);
	assert.equal(alpha.daily[182], 1);
	assert.equal(
		alpha.daily.reduce((sum, value) => sum + value, 0),
		4
	);
});

test('foils are only ever main types, at most one per type and five a year', () => {
	const rows: WrappedRow[] = [];
	for (let match = 1; match <= 12; match += 1) {
		rows.push(row(match, { kills: 10, deaths: 1 }));
		rows.push(row(match, { playerId: 2, username: 'Bravo', kills: 2, deaths: 9 }));
		rows.push(row(match, { playerId: 3, username: 'Charlie', kills: 6, deaths: 5 }));
	}
	const { stories } = build(rows);
	const all = Object.values(stories);
	for (const story of all) {
		assert.ok(story.cards.slice(1).every((card) => !card.foil));
	}
	const mains = all.map((story) => story.cards[0]);
	for (const key of new Set(mains.map((card) => card.key))) {
		assert.ok(mains.filter((card) => card.key === key && card.foil).length <= 1, key);
	}
	assert.ok(mains.filter((card) => card.foil).length <= FOILS_PER_YEAR);
});

test('foils go to standouts only, never stand-ins, at most five a year', () => {
	const story = (id: number, games: number, key: string, score: number) =>
		({
			summary: { player: { id }, totals: { games } },
			cards: [
				{ key, score, foil: false },
				{ key: 'grinder', score: 0.9, foil: false }
			]
		}) as unknown as WrappedStory;
	// A weak fit (more than 64% of the group) is not foil.
	const weak = story(1, 50, 'assassin', 0.57);
	// Being #1 in the group at kills is.
	const top = story(2, 20, 'assassin', 0.9);
	const cameo = story(3, 5, 'cameo', 0);
	awardFoils([weak, top, cameo]);
	assert.equal(weak.cards[0].foil, false);
	assert.equal(top.cards[0].foil, true);
	assert.equal(top.cards[1].foil, false);
	assert.equal(cameo.cards[0].foil, false);

	// Seven standouts of different types: only the five with the most games foil.
	const standouts = [
		story(10, 100, 'closer', 0.9),
		story(11, 400, 'kamikaze', 0.88),
		story(12, 300, 'farmer', 1),
		story(13, 200, 'night-shift', 0.92),
		story(14, 50, 'difference-maker', 0.9),
		story(15, 250, 'guardian', 1),
		story(16, 150, 'mid-menace', 1)
	];
	awardFoils(standouts);
	const foiled = () =>
		standouts.filter((entry) => entry.cards[0].foil).map((entry) => entry.summary.player.id);
	assert.deepEqual(foiled(), [11, 12, 13, 15, 16]);

	// Players with fewer foils in earlier years go first, so the two busiest
	// players, who already have foils, make way for the rest.
	awardFoils(standouts, { 11: 2, 12: 1 });
	assert.deepEqual(foiled(), [10, 13, 14, 15, 16]);

	// Past foils feed the next year: one more for each main-type foil.
	assert.deepEqual(addFoils({ 10: 1, 11: 2 }, standouts), {
		10: 2,
		11: 2,
		13: 1,
		14: 1,
		15: 1,
		16: 1
	});
});

test('every player is dealt three distinct cards, main type first', () => {
	const rows: WrappedRow[] = [];
	for (let match = 1; match <= 20; match += 1) {
		rows.push(row(match, { kills: 12 }));
		if (match <= 12) {
			rows.push(row(match, { playerId: 2, username: 'Bravo', role: 5, kills: 1, assists: 20 }));
		}
	}
	rows.push(row(30, { playerId: 3, username: 'Cameo' }));
	const { stories } = build(rows);
	for (const story of Object.values(stories)) {
		assert.equal(story.cards.length, 3);
		assert.equal(story.cards[0].key, story.archetype.key);
		assert.equal(new Set(story.cards.map((card) => card.key)).size, 3);
	}
	// A Cameo only gets side cards scored from their own games.
	assert.equal(stories[3].cards[0].key, 'cameo');
	assert.ok(stories[3].cards.slice(1).every((card) => card.key !== 'assassin'));
});

test("a collection year carries the hand with each card's hero art", () => {
	const rows: WrappedRow[] = [];
	for (let match = 1; match <= 20; match += 1) {
		const hero =
			match <= 10
				? { heroId: 1, heroName: 'Axe' }
				: match <= 16
					? { heroId: 2, heroName: 'Lina' }
					: { heroId: 3, heroName: 'Lion' };
		rows.push(row(match, { kills: 12, ...hero }));
	}
	const { stories } = build(rows);
	const entry = toCollectionYear(stories[1]);
	assert.equal(entry.year, 2026);
	assert.equal(entry.isComplete, true);
	assert.equal(entry.games, 20);
	assert.equal(entry.player.username, 'Alpha');
	assert.deepEqual(
		entry.cards.map(({ card }) => card.key),
		stories[1].cards.map((card) => card.key)
	);
	// The main type shows the main hero; side cards take the next heroes,
	// except types about the main hero.
	assert.equal(entry.cards[0].hero?.name, 'Axe');
	for (const { card, hero } of entry.cards.slice(1)) {
		if (card.key === 'one-trick' || card.key === 'loyalist') assert.equal(hero?.name, 'Axe');
		else assert.notEqual(hero?.name, 'Axe');
	}
});

test('the role hero is the most played hero in the top position', () => {
	const rows = [
		row(1, { role: 2, heroId: 2, heroName: 'Lina' }),
		row(2, { role: 2, heroId: 2, heroName: 'Lina' }),
		row(3, { role: 2, heroId: 3, heroName: 'Puck' }),
		row(4, { role: 1 })
	];
	const { stories } = build(rows);
	assert.equal(stories[1].roleHero?.name, 'Lina');
	assert.equal(stories[1].roleHero?.games, 2);
});

test('stories carry win/loss by day, hour and hero, and full leaderboards', () => {
	const rows: WrappedRow[] = [];
	for (let match = 1; match <= 12; match += 1) {
		const won = match % 3 !== 0;
		rows.push(row(match, { kills: 10, team: won ? 'radiant' : 'dire' }));
		rows.push(
			row(match, { playerId: 2, username: 'Bravo', kills: 2, team: won ? 'radiant' : 'dire' })
		);
	}
	const { stories } = build(rows);
	const alpha = stories[1];
	assert.equal(
		alpha.dailyWins.reduce((sum, value) => sum + value, 0),
		8
	);
	assert.equal(alpha.dailyWins[1], 1);
	assert.equal(alpha.dailyWins[3], 0);
	assert.equal(
		alpha.hourlyWins.reduce((sum, value) => sum + value, 0),
		8
	);
	assert.deepEqual(
		alpha.heroPool.map((hero) => [hero.games, hero.wins]),
		[[12, 8]]
	);
	assert.deepEqual(
		alpha.leaderboards.kills?.map((entry) => [entry.player.username, entry.rank]),
		[
			['Alpha', 1],
			['Bravo', 2]
		]
	);
	// Alpha and Bravo share every side, so every game is a duo.
	assert.deepEqual(alpha.stackSizes, [0, 12, 0, 0, 0]);
	assert.equal(alpha.firstGame.with[0]?.username, 'Bravo');
	assert.equal(alpha.partner?.winRateWithout, null);
});

test('form marks where the longest runs start and lists their games', () => {
	const results = 'WLLLWWWWL';
	const rows = [...results].map((result, index) =>
		row(index + 1, { team: result === 'W' ? 'radiant' : 'dire' })
	);
	const { stories } = build(rows);
	const alpha = stories[1];
	assert.equal(alpha.form.results, results);
	assert.equal(alpha.form.winStreakStart, 4);
	assert.equal(alpha.form.lossStreakStart, 1);
	assert.equal(alpha.winStreakGames.length, 4);
	assert.ok(alpha.winStreakGames.every((game) => game.won));
	assert.equal(alpha.lossStreakGames.length, 3);
	assert.equal(alpha.mainHero?.winStreak, 4);
	assert.equal(alpha.mainHero?.monthly[0], 9);
});

test('teammates on smurfs or hidden from group stats still show on games', () => {
	const rows = [row(1), row(2), row(3)];
	// Bravo played the first game on an account outside the Wrapped population.
	const sideRows = [
		{ matchId: 1, team: 'radiant', playerId: 2, username: 'Bravo', playerImage: '' }
	];
	const report = buildWrappedReport({
		year: 2026,
		rows,
		previousRows: null,
		now: Date.UTC(2027, 0, 5)
	});
	const stories = buildWrappedStories({ report, rows, previousRows: null, sideRows });
	const alpha = stories[1];
	assert.deepEqual(
		alpha.firstGame.with.map((mate) => mate.username),
		['Bravo']
	);
	assert.deepEqual(alpha.lastGame.with, []);
	assert.deepEqual(alpha.stackSizes, [2, 1, 0, 0, 0]);
	// Partner stats keep to the eligible rows, like the report.
	assert.equal(alpha.summary.topPartners.length, 0);
	assert.equal(stories[2], undefined);
});
