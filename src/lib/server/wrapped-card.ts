// Renders a player's Wrapped card as a 1200×630 PNG for link previews
// (Discord, Slack, etc.). Satori lays out the card as SVG with text converted to
// paths, then sharp rasterises it.
import satori from 'satori';
import sharp from 'sharp';
import { read } from '$app/server';
import poppinsSemiBold from '$lib/server/fonts/Poppins-SemiBold.ttf';
import poppinsBlack from '$lib/server/fonts/Poppins-Black.ttf';
import { heroColours } from '$lib/data/heroColours';
import { getHeroCrop, getHeroSlug } from '$lib/hero-assets';
import type { WrappedStory } from '$lib/wrapped-story';

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;
const IMAGE_TIMEOUT_MS = 4000;
const CACHE_LIMIT = 100;

type Node = { type: string; props: Record<string, unknown> };

// Fonts are bundled assets, read once on first use.
let fontsPromise: Promise<
	{ name: string; data: ArrayBuffer; weight: 600 | 900; style: 'normal' }[]
> | null = null;
const loadFonts = () =>
	(fontsPromise ??= Promise.all([
		read(poppinsSemiBold).arrayBuffer(),
		read(poppinsBlack).arrayBuffer()
	]).then(([semiBold, black]) => [
		{ name: 'Poppins', data: semiBold, weight: 600 as const, style: 'normal' as const },
		{ name: 'Poppins', data: black, weight: 900 as const, style: 'normal' as const }
	])).catch((cause) => {
		fontsPromise = null;
		throw cause;
	});

const cache = new Map<string, Buffer>();

const el = (
	type: string,
	style: Record<string, unknown>,
	children?: unknown,
	extra = {}
): Node => ({
	type,
	props: { style: { display: 'flex', ...style }, children, ...extra }
});

// Remote images are inlined so a slow or missing image never breaks the card.
const toDataUri = async (url: string | null | undefined) => {
	if (!url) return null;
	try {
		const response = await fetch(url, { signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS) });
		if (!response.ok) return null;
		const type = response.headers.get('content-type') ?? 'image/png';
		if (!type.startsWith('image/')) return null;
		return `data:${type};base64,${Buffer.from(await response.arrayBuffer()).toString('base64')}`;
	} catch {
		return null;
	}
};

const stat = (label: string, value: string) =>
	el('div', { flexDirection: 'column', gap: 2 }, [
		el('div', { fontSize: 40, fontWeight: 900, color: '#f4f4f5', lineHeight: 1 }, value),
		el(
			'div',
			{ fontSize: 18, fontWeight: 600, color: '#71717a', letterSpacing: 2 },
			label.toUpperCase()
		)
	]);

const buildCard = (
	story: WrappedStory,
	avatar: string | null,
	crop: string | null,
	accent: string
) => {
	const summary = story.summary;
	const topHero = summary.topHeroes[0];
	const foil = story.rankings.find((ranking) => ranking.key === story.foil[0]);

	return el(
		'div',
		{
			width: CARD_WIDTH,
			height: CARD_HEIGHT,
			position: 'relative',
			backgroundColor: '#0b0d11',
			backgroundImage: `radial-gradient(circle at 85% 15%, ${accent}66, transparent 55%)`,
			fontFamily: 'Poppins',
			color: '#f4f4f5'
		},
		[
			crop
				? el(
						'img',
						{
							position: 'absolute',
							right: 0,
							bottom: 0,
							width: 720,
							height: 450,
							objectFit: 'cover'
						},
						undefined,
						{
							src: crop,
							width: 720,
							height: 450
						}
					)
				: null,
			el('div', {
				position: 'absolute',
				inset: 0,
				backgroundImage:
					'linear-gradient(90deg, #0b0d11 38%, rgba(11,13,17,0.75) 62%, rgba(11,13,17,0.1) 100%)'
			}),
			el('div', {
				position: 'absolute',
				left: 0,
				top: 0,
				bottom: 0,
				width: 12,
				backgroundColor: accent
			}),
			el(
				'div',
				{
					position: 'relative',
					flexDirection: 'column',
					padding: '56px 64px',
					width: '100%',
					height: '100%'
				},
				[
					el(
						'div',
						{ fontSize: 20, fontWeight: 600, letterSpacing: 6, color: accent },
						`WHOS-PLAYING · WRAPPED ${story.year}`
					),
					el('div', { alignItems: 'center', gap: 24, marginTop: 36 }, [
						avatar
							? el(
									'img',
									{ width: 96, height: 96, borderRadius: 20, border: `4px solid ${accent}` },
									undefined,
									{
										src: avatar,
										width: 96,
										height: 96
									}
								)
							: null,
						el('div', { flexDirection: 'column' }, [
							el('div', { fontSize: 56, fontWeight: 900, lineHeight: 1 }, summary.player.username),
							foil
								? el(
										'div',
										{
											marginTop: 10,
											fontSize: 16,
											fontWeight: 900,
											letterSpacing: 3,
											color: '#0b0d11',
											padding: '4px 12px',
											borderRadius: 999,
											backgroundImage:
												'linear-gradient(90deg, #f0abfc, #fde68a, #86efac, #7dd3fc, #c4b5fd)'
										},
										`FOIL · #1 ${foil.label.toUpperCase()}`
									)
								: null
						])
					]),
					el(
						'div',
						{
							marginTop: 40,
							fontSize: 68,
							fontWeight: 900,
							lineHeight: 0.95,
							color: accent,
							maxWidth: 600
						},
						story.archetype.name.toUpperCase()
					),
					el(
						'div',
						{ marginTop: 14, fontSize: 28, fontWeight: 600, color: '#d4d4d8', maxWidth: 640 },
						story.archetype.tagline
					),
					el('div', { marginTop: 'auto', gap: 56 }, [
						stat('Games', summary.totals.games.toLocaleString('en-GB')),
						stat('Won', `${Math.round(summary.totals.winRate)}%`),
						stat('Impact', `${Math.round(summary.totals.avgImpact)}`),
						topHero ? stat('Main', topHero.name) : null
					])
				]
			)
		]
	);
};

export const renderWrappedCard = async (story: WrappedStory) => {
	const key = `${story.year}:${story.summary.player.id}:${story.dataThrough}`;
	const cached = cache.get(key);
	if (cached) return cached;

	const slug = getHeroSlug(story.summary.topHeroes[0]?.img);
	const accent = (slug && heroColours[slug]) || '#a855f7';
	const [avatar, crop] = await Promise.all([
		toDataUri(story.summary.player.image),
		toDataUri(slug ? getHeroCrop(slug) : null)
	]);
	const svg = await satori(buildCard(story, avatar, crop, accent) as never, {
		width: CARD_WIDTH,
		height: CARD_HEIGHT,
		fonts: await loadFonts()
	});
	const png = await sharp(Buffer.from(svg)).png().toBuffer();

	if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value!);
	cache.set(key, png);
	return png;
};
