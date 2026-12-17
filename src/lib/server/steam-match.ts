const CACHE_TTL = 24 * 60 * 60 * 1000;
const MAX_MATCHES = 256;
const DEFAULT_COOLDOWN = 30_000;

const retryAt = (header: string | null, now: number) => {
	if (header && /^\d+$/.test(header)) {
		const delay = Number(header) * 1000;
		if (Number.isSafeInteger(delay) && delay > 0) return now + delay;
	}
	const date = header ? Date.parse(header) : NaN;
	return date > now ? date : now + DEFAULT_COOLDOWN;
};

export const createSteamMatchLoader = (request = fetch, now = Date.now) => {
	let cooldownUntil = 0;

	const fetchSequence = async (key: string, sequence: number) => {
		try {
			const response = await request(
				`https://api.steampowered.com/IDOTA2Match_570/GetMatchHistoryBySequenceNum/v1?start_at_match_seq_num=${sequence}&matches_requested=1&key=${key}`,
				{ signal: AbortSignal.timeout(4000) }
			);
			if (response.status === 429) {
				cooldownUntil = Math.max(
					cooldownUntil,
					retryAt(response.headers.get('retry-after'), now())
				);
			}
			if (!response.ok) return;
			const { result } = await response.json();
			const match = result?.matches?.[0];
			// Sequence history can return the next available game.
			if (match?.match_seq_num !== sequence) return;
			if (
				Number.isSafeInteger(match.match_id) &&
				Array.isArray(match.players) &&
				match.players.length &&
				match.players.every(
					(player: { hero_id: number; player_slot: number }) =>
						Number.isInteger(player?.hero_id) && Number.isInteger(player?.player_slot)
				)
			)
				return match;
		} catch {
			// The caller can still show stored stats on timeout or malformed JSON.
			return;
		}
	};

	type Lookup = ReturnType<typeof fetchSequence>;
	const pending = new Map<number, Lookup>();
	const cache = new Map<number, { match: Awaited<Lookup>; expiresAt: number }>();

	return async (
		key: string | undefined,
		matchId: number | undefined,
		sequence: number | null | undefined
	) => {
		if (!key || !sequence || !Number.isSafeInteger(sequence) || sequence < 1) return;

		const cached = cache.get(sequence);
		let match = cached?.match;
		if (!cached || cached.expiresAt <= now()) {
			cache.delete(sequence);
			let lookup = pending.get(sequence);
			if (!lookup) {
				if (now() < cooldownUntil) return;
				lookup = fetchSequence(key, sequence).finally(() => pending.delete(sequence));
				pending.set(sequence, lookup);
			}
			match = await lookup;
		}

		// Every caller checks its own ID, including callers sharing a pending lookup.
		if (!match || (matchId !== undefined && match.match_id !== matchId)) return;
		if (!cache.has(sequence)) {
			if (cache.size >= MAX_MATCHES) {
				const oldest = cache.keys().next().value;
				if (oldest !== undefined) cache.delete(oldest);
			}
			cache.set(sequence, { match, expiresAt: now() + CACHE_TTL });
		}
		// Scoreboard enrichment modifies draft data and removes the players array.
		return structuredClone(match);
	};
};

export const loadSteamMatch = createSteamMatchLoader();
