import { eq } from 'drizzle-orm';
import { heroMap } from '$lib/data/heroMap';
import { itemMap } from '$lib/data/itemMap';
import { db } from './database';
import { accounts, matchData, matches, players } from './schema';

export const storedMatchDetails = async (match: typeof matches.$inferSelect) => {
	const rows = await db
		.select({
			stats: matchData,
			id: players.id,
			username: players.username,
			smurf: accounts.smurf
		})
		.from(matchData)
		.innerJoin(accounts, eq(accounts.accountId, matchData.playerId))
		.innerJoin(players, eq(players.id, accounts.owner))
		.where(eq(matchData.matchId, match.id))
		.orderBy(matchData.role);
	if (!rows.length) return;

	const team = (side: string) =>
		rows
			.filter(({ stats }) => stats.team === side)
			.map(({ stats: p, id, username, smurf }) => ({
				user: { id, username, smurf, steamId: p.playerId },
				account_id: p.playerId,
				hero_id: p.heroId,
				hero: heroMap.get(p.heroId) ?? {
					id: p.heroId,
					name: 'Unknown hero',
					img: '/empty-slot.webp'
				},
				role: p.role,
				impactScore: p.impact,
				level: p.level,
				kills: p.kills,
				deaths: p.deaths,
				assists: p.assists,
				last_hits: p.lastHits,
				gold_per_min: p.goldPerMin,
				xp_per_min: p.xpPerMin,
				hero_damage: p.heroDamage,
				tower_damage: p.towerDamage,
				aghanims_scepter: p.aghanimsScepter,
				aghanims_shard: p.aghanimsShard,
				items: [p.item0, p.item1, p.item2, p.item3, p.item4, p.item5].map((id) => itemMap.get(id)),
				neutralItem: p.itemNeutral ? itemMap.get(p.itemNeutral) : undefined
			}));

	return {
		storedOnly: true,
		matchData: {
			match_id: match.id,
			match_seq_num: match.sequenceNumber,
			start_time: match.startTime,
			duration: match.duration,
			radiant_win: match.winner === 'radiant'
		},
		radiantData: team('radiant'),
		direData: team('dire')
	};
};
