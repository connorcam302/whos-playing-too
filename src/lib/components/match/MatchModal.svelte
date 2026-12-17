<script lang="ts">
	import Loading from '$lib/components/Loading.svelte';
	import MatchTable from './MatchTable.svelte';
	import MatchAnalysisBanner from '$lib/components/stack-analysis/MatchAnalysisBanner.svelte';
	import * as Dialog from '$lib/components/ui/dialog';
	import type { PlayerWeightGroup } from '$lib/stack-analysis';
	import ExternalLink from 'lucide-svelte/icons/external-link';
	import dayjs from 'dayjs';
	import relativeTime from 'dayjs/plugin/relativeTime';

	dayjs.extend(relativeTime);

	type MatchData = {
		radiant_win: boolean;
		duration: number;
		pre_game_duration: number;
		start_time: number;
		match_id: number;
		match_seq_num: number;
		tower_status_radiant: number;
		tower_status_dire: number;
		barracks_status_radiant: number;
		barracks_status_dire: number;
		cluster: number;
		first_blood_time: number;
		lobby_type: number;
		human_players: number;
		leagueid: number;
		game_mode: number;
		flags: number;
		engine: number;
		radiant_score: number;
		dire_score: number;
		picks_bans: Array<{
			is_pick: boolean;
			hero_id: number;
			team: number;
			order: number;
		}>;
		picks: DotaAsset[];
		bans: DotaAsset[];
	};

	type DotaAsset = {
		id: number;
		name: string;
		img: string;
	};

	type PlayerData = {
		account_id: number;
		player_slot: number;
		team_number: number;
		team_slot: number;
		hero_id: number;
		hero: DotaAsset;
		item_0: number;
		item_1: number;
		item_2: number;
		item_3: number;
		item_4: number;
		item_5: number;
		backpack_0: number;
		backpack_1: number;
		backpack_2: number;
		item_neutral: number;
		items: DotaAsset[];
		neutralItem: DotaAsset;
		backpack: DotaAsset[];
		kills: number;
		deaths: number;
		assists: number;
		leaver_status: number;
		last_hits: number;
		denies: number;
		gold_per_min: number;
		xp_per_min: number;
		level: number;
		net_worth: number;
		aghanims_scepter: number;
		aghanims_shard: number;
		moonshard: number;
		hero_damage: number;
		tower_damage: number;
		hero_healing: number;
		gold: number;
		gold_spent: number;
		scaled_hero_damage: number;
		scaled_tower_damage: number;
		scaled_hero_healing: number;
		ability_upgrades: Array<{
			ability: number;
			time: number;
			level: number;
		}>;
		role: number;
		impactScore: number;
		user?: {
			id: number;
			username: string;
			steamId: number;
			smurf: boolean;
		};
	};

	interface Props {
		matchId: number | undefined;
		sequenceNum: number | undefined;
		buttonTrigger?: boolean;
		triggerLabel?: string;
		triggerClass?: string;
		children?: import('svelte').Snippet;
	}

	let {
		matchId,
		sequenceNum,
		buttonTrigger = false,
		triggerLabel,
		triggerClass = '',
		children
	}: Props = $props();

	let loading = $state(false);

	const fetchMatchData = async (): Promise<MatchDetails> => {
		if (!matchId && !sequenceNum) return { error: 400, message: 'Missing match identifier.' };
		const path = matchId || `sequence/${sequenceNum}`;
		for (const query of ['', '?stored=1']) {
			try {
				const response = await fetch(`/api/matches/${path}${query}`);
				if (!response.ok) continue;
				const details = await response.json();
				if (details?.matchData && Array.isArray(details.radiantData) && Array.isArray(details.direData)) {
					return details;
				}
			} catch {
				// The saved scoreboard can still work if the full response fails.
			}
		}
		return { error: 503, message: 'Match details are temporarily unavailable.' };
	};

	let open = $state(false);

	type MatchDetails =
		| {
				storedOnly?: boolean;
				matchData: MatchData;
				radiantData: PlayerData[];
				direData: PlayerData[];
				error?: undefined;
				message?: undefined;
		  }
		| {
				storedOnly?: undefined;
				error: number;
				message: string;
				matchData?: undefined;
				radiantData?: undefined;
				direData?: undefined;
		  };

	let matchDetails: MatchDetails | undefined = $state();
	const detailId = $derived(matchId || matchDetails?.matchData?.match_id);
	let playerWeightGroups: PlayerWeightGroup[] | undefined = $state();
	let playerWeightsLoading = $state(false);

	const fetchPlayerWeights = async (loadedMatchId: number) => {
		if (playerWeightsLoading || playerWeightGroups) return;
		playerWeightsLoading = true;

		try {
			const response = await fetch(`/api/matches/${loadedMatchId}/player-weights`);
			if (!response.ok) {
				playerWeightGroups = [];
				return;
			}
			const data: { playerWeightGroups: PlayerWeightGroup[] } = await response.json();
			playerWeightGroups = data.playerWeightGroups;
		} catch {
			playerWeightGroups = [];
		} finally {
			playerWeightsLoading = false;
		}
	};

	const handleOpenChange = async (isOpen: boolean) => {
		if (!isOpen || loading) return;
		if (!matchDetails || matchDetails.error || matchDetails.storedOnly) {
			loading = true;
			matchDetails = undefined;
			const loadedMatchDetails: MatchDetails = await fetchMatchData();
			matchDetails = loadedMatchDetails;
			loading = false;
			if (loadedMatchDetails.matchData) {
				void fetchPlayerWeights(loadedMatchDetails.matchData.match_id);
			}
		} else if (matchDetails.matchData) {
			void fetchPlayerWeights(matchDetails.matchData.match_id);
		}
	};
</script>

<Dialog.Root bind:open onOpenChange={handleOpenChange}>
	<Dialog.Trigger>
		{#snippet child({ props })}
			{#if buttonTrigger}
				<button
					type="button"
					{...props}
					aria-label={triggerLabel}
					class={`cursor-pointer transition-colors duration-150 ${triggerClass}`}
				>
					{@render children?.()}
				</button>
			{:else}
				<div
					{...props}
					class={`h-full w-full cursor-pointer transition-colors duration-150 ${triggerClass}`}
				>
					{@render children?.()}
				</div>
			{/if}
		{/snippet}
	</Dialog.Trigger>
	<Dialog.Content
		class="w-[min(96vw,1400px)] max-w-none gap-0 overflow-hidden rounded-md border-border bg-card p-0 shadow-2xl shadow-black/60"
	>
		<Dialog.Header class="flex-row items-center justify-between space-y-0 border-b border-border px-4 py-3 pr-12 text-left">
			<div class="min-w-0">
				<Dialog.Title class="text-sm font-medium text-zinc-100">Match Details</Dialog.Title>
				<Dialog.Description class="mt-1 text-xs text-zinc-500">
					{#if detailId}
						Match {detailId}
					{:else if sequenceNum}
						Sequence {sequenceNum}
					{:else}
						Loading match
					{/if}
				</Dialog.Description>
			</div>
			{#if detailId}
				<a
					href={`/match/${detailId}`}
					class="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-md border border-zinc-700 px-2.5 text-xs font-medium text-zinc-300 transition-colors hover:bg-zinc-900 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
				>
					Full match <ExternalLink class="h-3.5 w-3.5" />
				</a>
			{/if}
		</Dialog.Header>
		<div class="max-h-[calc(88vh-4rem)] overflow-auto p-3">
			{#if matchDetails}
				{#if matchDetails.error || matchDetails.storedOnly}
					<div class="mb-3 flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-sm text-zinc-300" role="status">
						{matchDetails.message ?? 'Full scoreboard unavailable. Showing saved stats for tracked players only.'}
						<button type="button" class="shrink-0 text-sky-400 hover:underline" onclick={() => handleOpenChange(true)}>Retry</button>
					</div>
				{/if}
				{#if matchDetails.matchData}
					<MatchTable {matchDetails} />
					{#if playerWeightGroups && playerWeightGroups.length > 0}
						<div class="mt-6">
							<MatchAnalysisBanner groups={playerWeightGroups} />
						</div>
					{:else if playerWeightsLoading}
						<div class="mt-6 rounded-md border border-border bg-card px-4 py-3" aria-live="polite">
							<div class="text-sm font-medium text-zinc-200">Match Analysis</div>
							<div class="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-900">
								<div class="h-full w-1/3 animate-pulse rounded-full bg-zinc-700"></div>
							</div>
						</div>
					{/if}
				{/if}
			{:else}
				<div class="flex min-h-40 items-center justify-center">
					<Loading />
				</div>
			{/if}
		</div>
	</Dialog.Content>
</Dialog.Root>
