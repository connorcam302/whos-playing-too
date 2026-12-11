import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	dedupePlayerMatches,
	getLatestWrappedYear,
	getWrappedPromoYear,
	buildWrappedReport,
	calculateStreaks,
	calculateTotals,
	getLocalParts,
	getWrappedYearBounds,
	isValidWrappedYear,
	type WrappedRow
} from './wrapped';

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

test('year bounds use UTC calendar years', () => {
	assert.deepEqual(getWrappedYearBounds(2026), {
		start: Date.UTC(2026, 0, 1) / 1000,
		end: Date.UTC(2027, 0, 1) / 1000
	});
	const now = Date.UTC(2026, 11, 11);
	assert.equal(isValidWrappedYear(2026, now), true);
	assert.equal(isValidWrappedYear(2027, now), false);
	assert.equal(isValidWrappedYear(2020, now), false);
	assert.equal(isValidWrappedYear(2025.5, now), false);
});

test('a year opens on 1 December, UK time', () => {
	const november = Date.UTC(2026, 10, 30, 23, 59);
	assert.equal(getLatestWrappedYear(november), 2025);
	assert.equal(isValidWrappedYear(2026, november), false);
	assert.equal(isValidWrappedYear(2025, november), true);
	const december = Date.UTC(2026, 11, 1, 0, 0);
	assert.equal(getLatestWrappedYear(december), 2026);
	assert.equal(isValidWrappedYear(2026, december), true);
	// January keeps the finished year and does not open the new one.
	assert.equal(getLatestWrappedYear(Date.UTC(2027, 0, 1, 0, 0)), 2026);
	assert.equal(getLatestWrappedYear(Date.UTC(2027, 6, 1)), 2026);
});

test('local parts follow UK time including daylight saving', () => {
	// 1 July 2026 23:30 UTC is 00:30 on 2 July in London (BST).
	const summer = getLocalParts(Date.UTC(2026, 6, 1, 23, 30) / 1000);
	assert.equal(summer.date, '2026-07-02');
	assert.equal(summer.hour, 0);
	assert.equal(summer.weekday, 3);
	const winter = getLocalParts(Date.UTC(2026, 0, 5, 23, 30) / 1000);
	assert.equal(winter.date, '2026-01-05');
	assert.equal(winter.hour, 23);
	assert.equal(winter.weekday, 0);
});

test('totals count games once but appearances per person', () => {
	const rows = [
		row(1),
		row(1, { playerId: 2, username: 'Bravo' }),
		row(2, { team: 'dire' }),
		// Tracked players on both sides of one game count as two sides.
		row(3, { team: 'radiant' }),
		row(3, { playerId: 2, username: 'Bravo', team: 'dire' })
	];
	const totals = calculateTotals(rows);
	assert.equal(totals.games, 3);
	assert.equal(totals.appearances, 5);
	assert.equal(totals.sides, 4);
	assert.equal(totals.wins, 2);
	assert.equal(totals.winRate, 50);
	assert.equal(totals.hours, 2);
	assert.equal(totals.activePlayers, 2);
});

test('streaks follow start order and ignore single games', () => {
	const rows = [row(4, { team: 'dire' }), row(1), row(3), row(2), row(5, { team: 'dire' }), row(6)];
	const streaks = calculateStreaks(rows);
	assert.equal(streaks.winStreak?.length, 3);
	assert.equal(streaks.winStreak?.start, row(1).startTime);
	assert.equal(streaks.lossStreak?.length, 2);
	assert.equal(calculateStreaks([row(1), row(2, { team: 'dire' })]).lossStreak, null);
});

test('report ranks players, partners and stacks', () => {
	const rows: WrappedRow[] = [];
	for (let match = 1; match <= 30; match += 1) {
		rows.push(row(match, { heroId: match <= 20 ? 1 : 2, heroName: match <= 20 ? 'Axe' : 'Lina' }));
		if (match <= 24) {
			rows.push(
				row(match, {
					playerId: 2,
					username: 'Bravo',
					heroId: 3,
					heroName: 'Lion',
					role: 5,
					team: 'radiant',
					winner: match <= 18 ? 'radiant' : 'dire'
				})
			);
			// Shared games must agree on the result for both rows.
			rows[rows.length - 2].winner = match <= 18 ? 'radiant' : 'dire';
		}
	}
	const report = buildWrappedReport({
		year: 2026,
		rows,
		previousRows: null,
		now: Date.UTC(2026, 11, 11)
	});

	assert.equal(report.period.isComplete, false);
	assert.equal(report.group.previousComparison, 'year-to-date');
	assert.equal(report.group.totals.games, 30);
	assert.equal(report.players[0].player.username, 'Alpha');
	assert.equal(report.players[0].activityRank, 1);
	assert.equal(report.players[1].activityRank, 2);

	const alpha = report.players[0];
	assert.equal(alpha.topHeroes[0].name, 'Axe');
	assert.equal(alpha.soloGames, 6);
	assert.equal(alpha.topPartners[0].player.username, 'Bravo');
	assert.equal(alpha.topPartners[0].games, 24);
	assert.equal(alpha.bestPartner?.winRate, 75);
	assert.ok(alpha.personas.some((persona) => persona.key === 'loyalist'));

	assert.equal(report.group.topStacks[0].games, 24);
	assert.equal(report.group.bestDuo?.games, 24);
	assert.equal(report.group.monthly[0], 30);
	assert.equal(report.group.topHeroes[0].name, 'Lion');

	// Award thresholds: 30 games is below the 50-game rate threshold.
	const keys = report.group.awards.map((award) => award.key);
	assert.ok(keys.includes('most-games'));
	assert.ok(!keys.includes('best-win-rate'));
	assert.ok(keys.includes('one-trick'));
	assert.ok(keys.includes('game-of-the-year'));
});

test('empty year produces an empty report without awards', () => {
	const report = buildWrappedReport({
		year: 2025,
		rows: [],
		previousRows: [],
		now: Date.UTC(2026, 11, 11)
	});
	assert.equal(report.period.isComplete, true);
	assert.equal(report.group.totals.games, 0);
	assert.equal(report.group.previousTotals, null);
	assert.deepEqual(report.group.awards, []);
	assert.deepEqual(report.players, []);
});

test('the home page promo runs through December in UK time', () => {
	assert.equal(getWrappedPromoYear(Date.UTC(2026, 11, 1, 0, 0)), 2026);
	assert.equal(getWrappedPromoYear(Date.UTC(2026, 11, 31, 23, 59)), 2026);
	assert.equal(getWrappedPromoYear(Date.UTC(2026, 10, 30, 23, 59)), null);
	assert.equal(getWrappedPromoYear(Date.UTC(2027, 0, 1, 0, 0)), null);
});

test('two accounts of one person in a match count once', () => {
	const rows = [
		row(1, { playerId: 1, heroId: 10 }),
		row(1, { playerId: 1, heroId: 11 }),
		row(1, { playerId: 2 }),
		row(2, { playerId: 1 })
	];
	const deduped = dedupePlayerMatches(rows);
	assert.equal(deduped.length, 3);
	assert.equal(deduped[0].heroId, 10);
});
