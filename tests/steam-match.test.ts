import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSteamMatchLoader } from '../src/lib/server/steam-match';

const game = { match_id: 42, match_seq_num: 15, players: [{ hero_id: 1, player_slot: 0 }] };

test('requests only sequence history and verifies the returned game', async () => {
	const calls: string[] = [];
	const result = await createSteamMatchLoader(async (url) => {
		calls.push(String(url));
		return Response.json({ result: { matches: [game] } });
	})('test', 42, 15);
	assert.deepEqual(result, game);
	assert.equal(calls.length, 1);
	const url = new URL(calls[0]);
	assert.equal(url.pathname, '/IDOTA2Match_570/GetMatchHistoryBySequenceNum/v1');
	assert.equal(url.searchParams.get('start_at_match_seq_num'), '15');
	assert.equal(url.searchParams.get('matches_requested'), '1');
	assert.equal(url.searchParams.has('match_id'), false);
});

test('rejects malformed or unrelated history without a second lookup', async () => {
	for (const history of [
		new Response('<html>Unavailable</html>'),
		Response.json({ result: { matches: [{ ...game, match_id: 43 }] } }),
		Response.json({ result: { matches: [{ ...game, match_seq_num: 16 }] } }),
		Response.json({ result: { matches: [{ ...game, players: [] }] } })
	]) {
		let calls = 0;
		const result = await createSteamMatchLoader(async () => {
			calls++;
			return history;
		})('test', 42, 15);
		assert.equal(result, undefined);
		assert.equal(calls, 1);
	}
});

test('does not issue another Steam request after a rate limit', async () => {
	let calls = 0;
	const result = await createSteamMatchLoader(async () => {
		calls++;
		return new Response('<html>Too Many Requests</html>', { status: 429 });
	})('test', 42, 15);
	assert.equal(result, undefined);
	assert.equal(calls, 1);
});

test('skips Steam when the sequence is missing or invalid, even with a match ID', async () => {
	let calls = 0;
	for (const sequence of [undefined, null, 0, -1, 1.5, NaN, Infinity]) {
		const result = await createSteamMatchLoader(async () => {
			calls++;
			return Response.json({ result: game });
		})('test', 42, sequence);
		assert.equal(result, undefined);
	}
	assert.equal(calls, 0);
});

test('can look up a sequence without a known match ID', async () => {
	const result = await createSteamMatchLoader(async () =>
		Response.json({ result: { matches: [game] } })
	)('test', undefined, 15);
	assert.deepEqual(result, game);
});

test('handles network errors', async () => {
	assert.equal(
		await createSteamMatchLoader(async () => {
			throw new Error('offline');
		})('test', 42, 15),
		undefined
	);
});

const history = (match = game) => Response.json({ result: { matches: [match] } });

test('shares concurrent requests, isolates scoreboard mutations and checks each ID', async () => {
	let calls = 0;
	const load = createSteamMatchLoader(async () => {
		calls++;
		return history();
	});
	const [first, second, unrelated] = await Promise.all([
		load('test', 42, 15),
		load('test', undefined, 15),
		load('test', 43, 15)
	]);
	delete first.players;
	assert.deepEqual(second, game);
	assert.equal(unrelated, undefined);
	assert.equal(await load('test', 43, 15), undefined);
	assert.deepEqual(await load('test', 42, 15), game);
	assert.equal(calls, 1);
});

test('expires successes after 24 hours without extending on reads', async () => {
	let time = 0;
	let calls = 0;
	const load = createSteamMatchLoader(
		async () => {
			calls++;
			return history();
		},
		() => time
	);
	await load('test', 42, 15);
	time = 86_399_999;
	await load('test', 42, 15);
	assert.equal(calls, 1);
	time++;
	await load('test', 42, 15);
	assert.equal(calls, 2);
});

test('failed and mismatched responses do not poison subsequent lookups', async () => {
	const responses = [
		new Response('', { status: 500 }),
		history({ ...game, match_id: 43 }),
		history()
	];
	const load = createSteamMatchLoader(async () => responses.shift()!);
	assert.equal(await load('test', 42, 15), undefined);
	assert.equal(await load('test', 42, 15), undefined);
	assert.deepEqual(await load('test', 42, 15), game);
});

test('429 pauses new lookups across games while cached matches remain available', async () => {
	for (const [header, delay] of [
		[null, 30000],
		['45', 45000],
		['Thu, 01 Jan 1970 00:01:00 GMT', 60000]
	] as const) {
		let time = 0;
		let calls = 0;
		const load = createSteamMatchLoader(
			async () => {
				calls++;
				if (calls === 1) return history();
				if (calls === 2)
					return new Response('', {
						status: 429,
						headers: header ? { 'Retry-After': header } : {}
					});
				return history({ ...game, match_seq_num: 17, match_id: 44 });
			},
			() => time
		);
		await load('test', 42, 15);
		assert.equal(await load('test', 43, 16), undefined);
		time = delay - 1;
		assert.deepEqual(await load('test', 42, 15), game);
		assert.equal(await load('test', 44, 17), undefined);
		assert.equal(calls, 2);
		time++;
		assert.equal((await load('test', 44, 17)).match_id, 44);
		assert.equal(calls, 3);
	}
});

test('evicts the oldest game when the cache exceeds 256 entries', async () => {
	let calls = 0;
	const load = createSteamMatchLoader(async (url) => {
		calls++;
		const sequence = Number(new URL(String(url)).searchParams.get('start_at_match_seq_num'));
		return history({ ...game, match_id: sequence, match_seq_num: sequence });
	});
	for (let sequence = 1; sequence <= 257; sequence++) {
		await load('test', sequence, sequence);
	}
	await load('test', 2, 2);
	assert.equal(calls, 257);
	await load('test', 1, 1);
	assert.equal(calls, 258);
});
