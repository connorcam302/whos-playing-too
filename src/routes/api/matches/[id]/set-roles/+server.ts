import { db } from '$lib/server/database';
import { getImpactScore } from '$lib/server/match-impact';
import { matchData, matches } from '$lib/server/schema';
import { error, json, type RequestHandler } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';

export const POST: RequestHandler = async ({ params, request }) => {
	const matchId = Number(params.id);
	if (!Number.isSafeInteger(matchId) || matchId <= 0) error(400, 'Invalid match identifier.');
	const body = await request.json().catch(() => null);
	const changes = new Map<number, number>();
	if (!body?.roleData || typeof body.roleData !== 'object') error(400, 'Missing roles.');
	for (const change of Object.values<{ heroId: number; role: number }>(body.roleData)) {
		if (
			!Number.isSafeInteger(change?.heroId) ||
			changes.has(change.heroId) ||
			!Number.isInteger(change.role) ||
			change.role < 1 ||
			change.role > 5
		) {
			error(400, 'Invalid role assignment.');
		}
		changes.set(change.heroId, change.role);
	}
	if (!changes.size || changes.size > 10) error(400, 'Invalid number of roles.');

	await db.transaction(async (tx) => {
		const rows = await tx
			.select({
				id: matchData.id,
				team: matchData.team,
				role: matchData.role,
				hero_id: matchData.heroId,
				kills: matchData.kills,
				deaths: matchData.deaths,
				assists: matchData.assists,
				last_hits: matchData.lastHits,
				duration: matches.duration
			})
			.from(matchData)
			.innerJoin(matches, eq(matches.id, matchData.matchId))
			.where(eq(matchData.matchId, matchId))
			.orderBy(matchData.id)
			.for('update');

		const slots = new Set<string>();
		for (const row of rows) {
			const role = changes.get(row.hero_id) ?? row.role;
			const slot = `${row.team}:${role}`;
			if (slots.has(slot)) error(409, 'Two players cannot share a role on the same team.');
			slots.add(slot);
			if (!changes.has(row.hero_id)) continue;
			changes.delete(row.hero_id);
			if (row.duration <= 0) error(409, 'Missing match duration.');
			const impact = getImpactScore({ ...row, last_hits: row.last_hits ?? 0 }, role, row.duration);
			await tx.update(matchData).set({ role, impact }).where(eq(matchData.id, row.id));
		}
		if (changes.size) error(409, 'Player not found in the saved match.');
	});
	return json('Done');
};
