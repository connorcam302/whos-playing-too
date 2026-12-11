import { error } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { getWrappedGroupStory } from '$lib/server/wrapped';
import { renderWrappedGroupSummary } from '$lib/server/wrapped-card';
import { isValidWrappedYear } from '$lib/wrapped';

export const GET = async ({ params, url }) => {
	const year = Number(params.year);
	if (!/^\d{4}$/.test(params.year) || !isValidWrappedYear(year)) error(404, 'Not found');
	const story = await getWrappedGroupStory(year);
	if (!story) error(404, 'Not found');

	// The card's footer names the site, from BASE_URL when it is set.
	const origin = env.BASE_URL?.replace(/\/+$/, '') || url.origin;
	const site = origin.replace(/^https?:\/\//, '');
	const png = await renderWrappedGroupSummary(story, site);
	const download = url.searchParams.has('download');
	return new Response(new Uint8Array(png), {
		headers: {
			'content-type': 'image/png',
			'cache-control': story.isComplete ? 'public, max-age=86400' : 'public, max-age=600',
			...(download
				? { 'content-disposition': `attachment; filename="wrapped-${year}-group.png"` }
				: {})
		}
	});
};
