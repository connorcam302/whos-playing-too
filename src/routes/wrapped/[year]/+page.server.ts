import { error } from '@sveltejs/kit';
import { getWrappedReport } from '$lib/server/wrapped';
import { getCurrentWrappedYear, isValidWrappedYear, WRAPPED_FIRST_YEAR } from '$lib/wrapped';

export const load = async ({ params }) => {
	const year = Number(params.year);
	if (!/^\d{4}$/.test(params.year) || !isValidWrappedYear(year)) {
		error(404, 'No Wrapped for that year');
	}

	const currentYear = getCurrentWrappedYear();
	const years = Array.from(
		{ length: currentYear - WRAPPED_FIRST_YEAR + 1 },
		(_, index) => currentYear - index
	);

	return { report: await getWrappedReport(year), years };
};
