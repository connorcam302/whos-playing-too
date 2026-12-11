import { error } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { getWrappedStory } from '$lib/server/wrapped';
import { isValidWrappedYear } from '$lib/wrapped';

export const load = async ({ params, url }) => {
	const year = Number(params.year);
	const playerId = Number(params.player);
	if (!/^\d{4}$/.test(params.year) || !isValidWrappedYear(year)) {
		error(404, 'No Wrapped for that year');
	}
	if (!/^\d+$/.test(params.player)) error(404, 'Unknown player');

	const story = await getWrappedStory(year, playerId);
	if (!story) error(404, `No eligible games for this player in ${year}`);

	// Link previews need an absolute URL; BASE_URL is the public site address.
	const origin = env.BASE_URL?.replace(/\/+$/, '') || url.origin;
	return {
		story,
		cardUrl: `${origin}/wrapped/${year}/${playerId}/card.png`,
		pageUrl: `${origin}${url.pathname}`
	};
};
