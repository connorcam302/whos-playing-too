import { error } from '@sveltejs/kit';
import { getWrappedReport } from '$lib/server/wrapped';
import { getLatestWrappedYear, isValidWrappedYear, WRAPPED_FIRST_YEAR } from '$lib/wrapped';

export const load = async ({ params }) => {
	const year = Number(params.year);
	if (!/^\d{4}$/.test(params.year) || !isValidWrappedYear(year)) {
		error(404, 'No Wrapped for that year');
	}

	// Only years whose Wrapped has opened (see getLatestWrappedYear).
	const latestYear = getLatestWrappedYear();
	const years = Array.from(
		{ length: latestYear - WRAPPED_FIRST_YEAR + 1 },
		(_, index) => latestYear - index
	);

	return { report: await getWrappedReport(year), years };
};
