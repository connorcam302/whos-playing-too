import { redirect } from '@sveltejs/kit';
import { getLatestWrappedYear } from '$lib/wrapped';

export const load = async ({ url }) => {
	const target = new URL(`/wrapped/${getLatestWrappedYear()}`, url);
	target.search = url.search;
	redirect(307, `${target.pathname}${target.search}`);
};
