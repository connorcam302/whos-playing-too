import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildWrappedReport, type WrappedRow } from './wrapped';
import { buildWrappedStories } from './wrapped-story';
import { buildWrappedGroupStory } from './wrapped-group-story';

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
	gpm: 600,
	heroDamage: 20000,
	...extra
});

const build = (rows: WrappedRow[]) => {
	const report = buildWrappedReport({
		year: 2026,
		rows,
		previousRows: null,
		now: Date.UTC(2027, 0, 5)
	});
	const stories = buildWrappedStories({ report, rows, previousRows: null });
	return buildWrappedGroupStory({ report, rows, stories })!;
};

test('group days, runs and counts use matches for games and sides for results', () => {
	const rows = [
		row(1),
		row(1, { playerId: 2, username: 'Bravo', heroId: 2, heroName: 'Lina' }),
		row(2, { team: 'dire' }),
		row(3),
		// Match 5: a civil war, Alpha on radiant (won) and Bravo on dire.
		row(5),
		row(5, { playerId: 2, username: 'Bravo', team: 'dire', heroId: 2, heroName: 'Lina' })
	];
	const group = build(rows);
	assert.deepEqual(group.daily[1], { games: 1, wins: 1, losses: 0 });
	assert.deepEqual(group.daily[5], { games: 1, wins: 1, losses: 1 });
	assert.equal(group.activeDays, 4);
	assert.deepEqual(group.dayRun, { length: 3, start: 1, end: 3 });
	assert.equal(group.civilWars.games, 1);
	assert.deepEqual(
		group.civilWars.standings.map((entry) => [entry.player.username, entry.wins, entry.losses]),
		[
			['Alpha', 1, 0],
			['Bravo', 0, 1]
		]
	);
	assert.equal(group.civilWars.latest?.teams.length, 2);
	// Match 1 is a duo; every other side is solo.
	assert.equal(group.stackSizes[1].games, 1);
	assert.equal(group.stackSizes[0].games, 4);
	assert.equal(group.firstGame.players.length, 2);
	assert.equal(group.sums.gold, 600 * 30 * rows.length);
	assert.equal(group.heroPool[0].name, 'Axe');
	assert.equal(group.heroPool[0].topPlayer.player.username, 'Alpha');
});

test('fastest win, best and worst heroes and the roster', () => {
	const rows: WrappedRow[] = [];
	for (let match = 1; match <= 20; match += 1) {
		rows.push(row(match, { duration: 1000 + match * 60 }));
		rows.push(
			row(match + 100, {
				playerId: 2,
				username: 'Bravo',
				heroId: 2,
				heroName: 'Lina',
				team: 'dire'
			})
		);
	}
	const group = build(rows);
	assert.equal(group.fastestWin?.duration, 1060);
	assert.equal(group.bestHero?.name, 'Axe');
	assert.equal(group.worstHero?.name, 'Lina');
	assert.deepEqual(
		group.roster.map((entry) => entry.player.username),
		['Alpha', 'Bravo']
	);
	assert.ok(group.roster.every((entry) => entry.archetype !== ''));
});
