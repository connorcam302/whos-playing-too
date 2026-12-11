export const formatNumber = (value: number) => value.toLocaleString('en-GB');

export const monthNames = [
	'January',
	'February',
	'March',
	'April',
	'May',
	'June',
	'July',
	'August',
	'September',
	'October',
	'November',
	'December'
];

export const formatHourRange = (hour: number) =>
	`${String(hour).padStart(2, '0')}:00–${String((hour + 1) % 24).padStart(2, '0')}:00`;

export const formatDayMonth = (timestamp: number) =>
	new Date(timestamp * 1000).toLocaleDateString('en-GB', {
		day: 'numeric',
		month: 'short',
		timeZone: 'Europe/London'
	});

export const formatIsoDate = (isoDate: string) =>
	new Date(`${isoDate}T12:00:00Z`).toLocaleDateString('en-GB', {
		weekday: 'long',
		day: 'numeric',
		month: 'long'
	});

export const ordinal = (value: number) => {
	const suffixes: Record<string, string> = { one: 'st', two: 'nd', few: 'rd', other: 'th' };
	return `${value}${suffixes[new Intl.PluralRules('en-GB', { type: 'ordinal' }).select(value)]}`;
};
