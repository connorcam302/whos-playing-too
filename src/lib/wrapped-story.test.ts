import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildWrappedReport, type WrappedRow } from './wrapped';
import { assignArchetypes, buildWrappedStories, percentileOf } from './wrapped-story';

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
