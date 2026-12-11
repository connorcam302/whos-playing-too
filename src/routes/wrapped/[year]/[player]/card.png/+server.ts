import { error } from '@sveltejs/kit';
import { getWrappedStory } from '$lib/server/wrapped';
import { renderWrappedCard } from '$lib/server/wrapped-card';
import { isValidWrappedYear } from '$lib/wrapped';

export const GET = async ({ params }) => {
	const year = Number(params.year);
	if (!/^\d{4}$/.test(params.year) || !isValidWrappedYear(year) || !/^\d+$/.test(params.player)) {
		error(404, 'Not found');
	}
	const story = await getWrappedStory(year, Number(params.player));
	if (!story) error(404, 'Not found');

	const png = await renderWrappedCard(story);
	return new Response(new Uint8Array(png), {
		headers: {
			'content-type': 'image/png',
			'cache-control': story.isComplete ? 'public, max-age=86400' : 'public, max-age=600'
		}
	});
};
