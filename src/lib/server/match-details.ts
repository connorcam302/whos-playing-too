import { getImpactScore, type ImpactStats } from './match-impact';
import { loadSteamMatch } from './steam-match';
import { storedMatchDetails } from './stored-match';
import { env } from '$env/dynamic/private';
import { error, json } from '@sveltejs/kit';
import { laneRates } from '$lib/server/laneRates';
import { heroMap } from '$lib/data/heroMap';
import { itemMap } from '$lib/data/itemMap';
import { accounts, matchData, matches, players } from '$lib/server/schema';
import { db } from '$lib/server/database';
import { and, eq, inArray } from 'drizzle-orm';

const getRoles = (team: any[], definedRoles: any[]) => {
	const heroes = laneRates;
	let heroIds = team.map((hero) => hero.hero_id);
	let roles = ['1', '2', '3', '4', '5'];
	const heroRoles: any[] = [];

	definedRoles.forEach((role) => {
		heroRoles.push({
			id: role.heroId,
			role: role.role
		});
		heroIds.splice(heroIds.indexOf(role.heroId), 1);

		roles = roles.filter((entry) => entry !== role.role.toString());
	});

	roles.forEach((role) => {
		const eligibleHeroes = heroes
			.filter(
				(hero) =>
					heroIds.includes(hero.id) &&
					hero.data.length > 0 &&
					!heroRoles.some((entry) => entry.role === role)
			)
			.sort((a, b) => {
				const percentageA = parseFloat(a.data[roles.indexOf(role)].replace('%', ''));
				const percentageB = parseFloat(b.data[roles.indexOf(role)].replace('%', ''));
				const lastHitsA = team.find((hero: any) => hero.heroId === a.id)?.last_hits || 0;
				const lastHitsB = team.find((hero: any) => hero.heroId === b.id)?.last_hits || 0;

				// Weighted average calculation
				const weightedAverageA = percentageA * 0.8 + lastHitsA * 0.2;
				const weightedAverageB = percentageB * 0.8 + lastHitsB * 0.2;

				return weightedAverageB - weightedAverageA;
			});
		if (eligibleHeroes.length > 0) {
			// Assign the role based on the first eligible hero

			heroRoles.push({
				id: eligibleHeroes[0].id,
				role: Number(role)
			});
			heroIds.splice(heroIds.indexOf(eligibleHeroes[0].id), 1);

			// Remove the assigned hero from the list to avoid duplicate assignments
		} else {
			// If no eligible hero for the role, assign 'Unknown'
			heroRoles.push({ id: 0, role: role });
		}
	});

	return heroRoles.sort((a, b) => a.role - b.role);
};

export const matchDetails = async (id: number, { bySequence = false, storedOnly = false } = {}) => {
	if (!Number.isSafeInteger(id) || id <= 0) error(400, 'Invalid match identifier.');
	const [stored] = await db
		.select()
		.from(matches)
		.where(eq(bySequence ? matches.sequenceNumber : matches.id, id))
		.limit(1);
	const matchId = bySequence ? stored?.id : id;
	const sequence = bySequence ? id : stored?.sequenceNumber;
	const steamMatchData = storedOnly
		? undefined
		: await loadSteamMatch(env.STEAM_KEY, matchId, sequence);
	if (!steamMatchData) {
		const fallback = stored && (await storedMatchDetails(stored));
		if (fallback) return json(fallback, { headers: { 'Cache-Control': 'no-store' } });
		error(503, 'Match details are temporarily unavailable.');
	}

	const participants: (ImpactStats & Record<string, number>)[] = steamMatchData.players;
	const accountIds = participants.map((player) => player.account_id);

	const allAccounts = await db
		.select({
			id: players.id,
			username: players.username,
			steamId: accounts.accountId,
			smurf: accounts.smurf
		})
		.from(accounts)
		.innerJoin(players, eq(accounts.owner, players.id))
		.where(inArray(accounts.accountId, accountIds));

	const radiantPresetRoles = await db
		.select({ heroId: matchData.heroId, role: matchData.role })
		.from(matchData)
		.where(and(eq(matchData.matchId, steamMatchData.match_id), eq(matchData.team, 'radiant')));

	const direPresetRoles = await db
		.select({ heroId: matchData.heroId, role: matchData.role })
		.from(matchData)
		.where(and(eq(matchData.matchId, steamMatchData.match_id), eq(matchData.team, 'dire')));

	const buildTeam = (team: typeof participants, preset: typeof radiantPresetRoles) => {
		const roles = getRoles(team, preset);
		return team.map((player) => {
			const role = roles.find((entry) => entry.id === player.hero_id)?.role;
			return {
				...player,
				role,
				impactScore: getImpactScore(player, role, steamMatchData.duration),
				hero: heroMap.get(player.hero_id) ?? {
					id: player.hero_id,
					name: 'Unknown hero',
					img: '/empty-slot.webp'
				},
				user: allAccounts.find((account) => account.steamId === player.account_id),
				items: [0, 1, 2, 3, 4, 5].map((index) => itemMap.get(player[`item_${index}`])),
				neutralItem: itemMap.get(player.item_neutral),
				backpack: [0, 1, 2].map((index) => itemMap.get(player[`backpack_${index}`]))
			};
		});
	};
	const radiantData = buildTeam(
		participants.filter((player) => player.player_slot <= 127),
		radiantPresetRoles
	);
	const direData = buildTeam(
		participants.filter((player) => player.player_slot >= 128),
		direPresetRoles
	);
	steamMatchData.picks = [];
	steamMatchData.bans = [];

	try {
		steamMatchData.picks_bans = JSON.parse(steamMatchData.picks_bans);
		steamMatchData.picks_bans.map((entry: { is_pick: boolean; hero_id: number; order: number }) => {
			if (!heroMap.has(entry.hero_id)) return;
			if (entry.is_pick) {
				steamMatchData.picks.push(heroMap.get(entry.hero_id));
			} else {
				steamMatchData.bans.push(heroMap.get(entry.hero_id));
			}
		});
	} catch {
		/* Some Steam responses omit draft data. */
	}

	delete steamMatchData.players;

	return json({ radiantData, direData, matchData: steamMatchData });
};
