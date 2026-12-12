import { error, json, type RequestHandler } from '@sveltejs/kit';
import { getWrappedCollection } from '$lib/server/wrapped';

// The player's Wrapped card collection: their hand from every open year.
export const GET: RequestHandler = async ({ params }) => {
	const playerId = Number(params.id);
	if (!Number.isSafeInteger(playerId) || playerId <= 0) error(400, 'Invalid player');

	return json(await getWrappedCollection(playerId), {
		headers: { 'Cache-Control': 'private, max-age=300' }
	});
};
