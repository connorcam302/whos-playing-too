import { redirect } from '@sveltejs/kit';
import { getCurrentWrappedYear } from '$lib/wrapped';

export const load = async ({ url }) => {
	const target = new URL(`/wrapped/${getCurrentWrappedYear()}`, url);
	target.search = url.search;
	redirect(307, `${target.pathname}${target.search}`);
};
