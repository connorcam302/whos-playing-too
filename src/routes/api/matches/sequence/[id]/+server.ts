import type { RequestHandler } from '@sveltejs/kit';
import { matchDetails } from '$lib/server/match-details';

export const GET: RequestHandler = ({ params, url }) =>
	matchDetails(Number(params.id), {
		bySequence: true,
		storedOnly: url.searchParams.get('stored') === '1'
	});
