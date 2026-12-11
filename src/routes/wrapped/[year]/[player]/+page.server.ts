import { error } from '@sveltejs/kit';
import { getWrappedStory } from '$lib/server/wrapped';
import { isValidWrappedYear } from '$lib/wrapped';

export const load = async ({ params }) => {
	const year = Number(params.year);
	const playerId = Number(params.player);
	if (!/^\d{4}$/.test(params.year) || !isValidWrappedYear(year)) {
		error(404, 'No Wrapped for that year');
	}
	if (!/^\d+$/.test(params.player)) error(404, 'Unknown player');

	const story = await getWrappedStory(year, playerId);
	if (!story) error(404, `No eligible games for this player in ${year}`);

	return { story };
};
