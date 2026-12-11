import { error } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { getWrappedGroupStory } from '$lib/server/wrapped';
import { isValidWrappedYear } from '$lib/wrapped';

export const load = async ({ params, url }) => {
	const year = Number(params.year);
	if (!/^\d{4}$/.test(params.year) || !isValidWrappedYear(year)) {
		error(404, 'No Wrapped for that year');
	}

	const story = await getWrappedGroupStory(year);
	if (!story) error(404, `No eligible games in ${year}`);

	// Link previews need an absolute URL; BASE_URL is the public site address.
	const origin = env.BASE_URL?.replace(/\/+$/, '') || url.origin;
	return {
		story,
		cardUrl: `${origin}/wrapped/${year}/group/summary.png`,
		pageUrl: `${origin}${url.pathname}`
	};
};
