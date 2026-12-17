import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getImpactScore } from '../src/lib/server/match-impact';

test('role corrections recalculate original impact from saved stats alone', () => {
	const stats = { hero_id: 1, kills: 6, deaths: 3, assists: 7, last_hits: 110 };
	assert.equal(getImpactScore(stats, 3, 1800), 64);
	assert.equal(getImpactScore({ ...stats, hero_id: 2 }, 1, 1800), 68);
	assert.equal(getImpactScore({ ...stats, hero_id: 5 }, 4, 1800), 77);
});
