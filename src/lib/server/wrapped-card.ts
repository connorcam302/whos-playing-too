// Renders a player's Wrapped images: a 1200×630 card for link previews
// (Discord, Slack, etc.) and a 1080×1350 summary card to download and share.
// Satori lays each out as SVG with text converted to paths, then sharp
// rasterises it.
import satori from 'satori';
import sharp from 'sharp';
import { read } from '$app/server';
import poppinsSemiBold from '$lib/server/fonts/Poppins-SemiBold.ttf';
import poppinsBlack from '$lib/server/fonts/Poppins-Black.ttf';
import { heroColours } from '$lib/data/heroColours';
import { getHeroCrop, getHeroSlug } from '$lib/hero-assets';
import { getRoleName } from '$lib/functions';
import type { WrappedStory } from '$lib/wrapped-story';
import type { WrappedGroupStory } from '$lib/wrapped-group-story';

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;
export const SUMMARY_WIDTH = 1080;
export const SUMMARY_HEIGHT = 1350;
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

const accentOf = (story: WrappedStory) => {
	const slug = getHeroSlug(story.summary.topHeroes[0]?.img);
	return (slug && heroColours[slug]) || '#a855f7';
};

// Renders once per year, player and data version; later requests reuse the PNG.
const renderPng = async (
	key: string,
	width: number,
	height: number,
	build: () => Promise<Node>
) => {
	const cached = cache.get(key);
	if (cached) return cached;
	const svg = await satori((await build()) as never, {
		width,
		height,
		fonts: await loadFonts()
	});
	const png = await sharp(Buffer.from(svg)).png().toBuffer();
	if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value!);
	cache.set(key, png);
	return png;
};

const versionOf = (story: WrappedStory) =>
	`${story.year}:${story.summary.player.id}:${story.dataThrough}`;

export const renderWrappedCard = (story: WrappedStory) =>
	renderPng(`card:${versionOf(story)}`, CARD_WIDTH, CARD_HEIGHT, async () => {
		const slug = getHeroSlug(story.summary.topHeroes[0]?.img);
		const [avatar, crop] = await Promise.all([
			toDataUri(story.summary.player.image),
			toDataUri(slug ? getHeroCrop(slug) : null)
		]);
		return buildCard(story, avatar, crop, accentOf(story));
	});

const summaryStat = (label: string, value: string, accent: string) =>
	el(
		'div',
		{
			flexDirection: 'column',
			flex: 1,
			padding: '22px 26px',
			borderRadius: 24,
			backgroundColor: 'rgba(255,255,255,0.05)',
			border: '1px solid rgba(255,255,255,0.08)'
		},
		[
			el('div', { fontSize: 64, fontWeight: 900, lineHeight: 1, color: accent }, value),
			el(
				'div',
				{ marginTop: 8, fontSize: 20, fontWeight: 600, letterSpacing: 3, color: '#a1a1aa' },
				label.toUpperCase()
			)
		]
	);

const fact = (label: string, value: string, image: string | null = null) =>
	el('div', { flexDirection: 'column', flex: 1, gap: 6 }, [
		el(
			'div',
			{ fontSize: 18, fontWeight: 600, letterSpacing: 3, color: '#71717a' },
			label.toUpperCase()
		),
		el('div', { alignItems: 'center', gap: 10 }, [
			image
				? el('img', { width: 40, height: 40, borderRadius: 10 }, undefined, {
						src: image,
						width: 40,
						height: 40
					})
				: null,
			el('div', { fontSize: 30, fontWeight: 900, color: '#f4f4f5' }, value)
		])
	]);

const buildSummary = (
	story: WrappedStory,
	images: { avatar: string | null; partner: string | null; crops: (string | null)[] },
	accent: string,
	site: string
) => {
	const summary = story.summary;
	const totals = summary.totals;
	const heroes = summary.topHeroes.slice(0, 5);
	const partner = summary.topPartners[0];
	const role = summary.roles[0];
	const foil = story.rankings.find((ranking) => ranking.key === story.foil[0]);
	const side = story.cards.slice(1).map((card) => card.name);

	return el(
		'div',
		{
			width: SUMMARY_WIDTH,
			height: SUMMARY_HEIGHT,
			flexDirection: 'column',
			padding: '64px 72px',
			backgroundColor: '#0b0d11',
			backgroundImage: `radial-gradient(circle at 90% 0%, ${accent}55, transparent 50%), radial-gradient(circle at 0% 100%, ${accent}33, transparent 45%)`,
			fontFamily: 'Poppins',
			color: '#f4f4f5'
		},
		[
			el('div', { justifyContent: 'space-between', alignItems: 'center' }, [
				el(
					'div',
					{ fontSize: 22, fontWeight: 600, letterSpacing: 6, color: accent },
					`WHOS-PLAYING · WRAPPED ${story.year}${story.isComplete ? '' : ' SO FAR'}`
				),
				foil
					? el(
							'div',
							{
								fontSize: 16,
								fontWeight: 900,
								letterSpacing: 3,
								color: '#0b0d11',
								padding: '6px 14px',
								borderRadius: 999,
								backgroundImage:
									'linear-gradient(90deg, #f0abfc, #fde68a, #86efac, #7dd3fc, #c4b5fd)'
							},
							`FOIL · #1 ${foil.label.toUpperCase()}`
						)
					: null
			]),
			el('div', { alignItems: 'center', gap: 28, marginTop: 44 }, [
				images.avatar
					? el(
							'img',
							{ width: 132, height: 132, borderRadius: 28, border: `5px solid ${accent}` },
							undefined,
							{ src: images.avatar, width: 132, height: 132 }
						)
					: null,
				el('div', { flexDirection: 'column', flex: 1 }, [
					el('div', { fontSize: 64, fontWeight: 900, lineHeight: 1 }, summary.player.username),
					el(
						'div',
						{ marginTop: 10, fontSize: 40, fontWeight: 900, color: accent, lineHeight: 1 },
						story.archetype.name.toUpperCase()
					),
					el(
						'div',
						{ marginTop: 8, fontSize: 24, fontWeight: 600, color: '#a1a1aa' },
						story.archetype.tagline
					)
				])
			]),
			el('div', { gap: 20, marginTop: 44 }, [
				summaryStat('Games', totals.games.toLocaleString('en-GB'), '#f4f4f5'),
				summaryStat('Hours', Math.round(totals.hours).toLocaleString('en-GB'), '#f4f4f5'),
				summaryStat('Win rate', `${Math.round(totals.winRate)}%`, accent),
				summaryStat('Impact', `${Math.round(totals.avgImpact)}`, accent)
			]),
			el(
				'div',
				{ marginTop: 44, fontSize: 20, fontWeight: 600, letterSpacing: 4, color: '#71717a' },
				'TOP HEROES'
			),
			el(
				'div',
				{ flexDirection: 'column', gap: 12, marginTop: 16 },
				heroes.map((hero, index) =>
					el(
						'div',
						{
							alignItems: 'center',
							gap: 22,
							padding: 10,
							borderRadius: 18,
							backgroundColor: index === 0 ? `${accent}22` : 'rgba(255,255,255,0.03)'
						},
						[
							el(
								'div',
								{
									width: 40,
									fontSize: 30,
									fontWeight: 900,
									color: index === 0 ? accent : '#52525b'
								},
								`${index + 1}`
							),
							images.crops[index]
								? el(
										'img',
										{ width: 128, height: 72, borderRadius: 12, objectFit: 'cover' },
										undefined,
										{
											src: images.crops[index],
											width: 128,
											height: 72
										}
									)
								: el('div', { width: 128, height: 72 }),
							el('div', { flex: 1, fontSize: 32, fontWeight: 900 }, hero.name),
							el('div', { flexDirection: 'column', alignItems: 'flex-end', paddingRight: 12 }, [
								el('div', { fontSize: 28, fontWeight: 900 }, `${hero.games} games`),
								el(
									'div',
									{ fontSize: 20, fontWeight: 600, color: '#a1a1aa' },
									`${Math.round(hero.winRate)}% won`
								)
							])
						]
					)
				)
			),
			el('div', { gap: 24, marginTop: 40 }, [
				role ? fact('Position', getRoleName(role.role) ?? 'Flex') : null,
				summary.winStreak ? fact('Best run', `${summary.winStreak.length} wins`) : null,
				partner ? fact('Played most with', partner.player.username, images.partner) : null
			]),
			el('div', { marginTop: 'auto', justifyContent: 'space-between', alignItems: 'flex-end' }, [
				el(
					'div',
					{ fontSize: 22, fontWeight: 600, color: '#a1a1aa', maxWidth: 700 },
					side.length > 0 ? `Also: ${side.join(' · ')}` : ''
				),
				el('div', { fontSize: 22, fontWeight: 600, color: '#52525b' }, site)
			])
		]
	);
};

export const renderWrappedSummary = (story: WrappedStory, site: string) =>
	renderPng(`summary:${versionOf(story)}:${site}`, SUMMARY_WIDTH, SUMMARY_HEIGHT, async () => {
		const [avatar, partner, ...crops] = await Promise.all([
			toDataUri(story.summary.player.image),
			toDataUri(story.summary.topPartners[0]?.player.image),
			...story.summary.topHeroes.slice(0, 5).map((hero) => {
				const slug = getHeroSlug(hero.img);
				return toDataUri(slug ? getHeroCrop(slug) : hero.img);
			})
		]);
		return buildSummary(story, { avatar, partner, crops }, accentOf(story), site);
	});

const groupAccentOf = (story: WrappedGroupStory) => {
	const slug = getHeroSlug(story.heroPool.toSorted((a, b) => b.games - a.games)[0]?.img);
	return (slug && heroColours[slug]) || '#a855f7';
};

const compactNumber = (value: number) =>
	value.toLocaleString('en-GB', { notation: 'compact', maximumFractionDigits: 1 });

const buildGroupSummary = (
	story: WrappedGroupStory,
	images: { crops: (string | null)[]; avatars: (string | null)[]; duo: (string | null)[] },
	heroes: WrappedGroupStory['heroPool'][number][],
	accent: string,
	site: string
) => {
	const totals = story.totals;
	const roster = story.roster.slice(0, 8);
	const duo = story.bestDuo;
	const civil = story.civilWars.standings[0];
	const awards = story.awards.slice(0, 3);

	return el(
		'div',
		{
			width: SUMMARY_WIDTH,
			height: SUMMARY_HEIGHT,
			flexDirection: 'column',
			padding: '64px 72px',
			backgroundColor: '#0b0d11',
			backgroundImage: `radial-gradient(circle at 90% 0%, ${accent}55, transparent 50%), radial-gradient(circle at 0% 100%, ${accent}33, transparent 45%)`,
			fontFamily: 'Poppins',
			color: '#f4f4f5'
		},
		[
			el(
				'div',
				{ fontSize: 22, fontWeight: 600, letterSpacing: 6, color: accent },
				`WHOS-PLAYING · WRAPPED ${story.year}${story.isComplete ? '' : ' SO FAR'}`
			),
			el('div', { marginTop: 36, fontSize: 84, fontWeight: 900, lineHeight: 1 }, 'The group'),
			el(
				'div',
				{ marginTop: 22, gap: 10 },
				roster.map((member, index) =>
					images.avatars[index]
						? el('img', { width: 72, height: 72, borderRadius: 18 }, undefined, {
								src: images.avatars[index],
								width: 72,
								height: 72
							})
						: el(
								'div',
								{
									width: 72,
									height: 72,
									borderRadius: 18,
									backgroundColor: 'rgba(255,255,255,0.08)',
									alignItems: 'center',
									justifyContent: 'center',
									fontSize: 28,
									fontWeight: 900
								},
								member.player.username.slice(0, 1).toUpperCase()
							)
				)
			),
			el('div', { gap: 20, marginTop: 40 }, [
				summaryStat('Games', totals.games.toLocaleString('en-GB'), '#f4f4f5'),
				summaryStat('Hours', Math.round(totals.hours).toLocaleString('en-GB'), '#f4f4f5'),
				summaryStat('Win rate', `${Math.round(totals.winRate)}%`, accent)
			]),
			el('div', { gap: 20, marginTop: 20 }, [
				summaryStat('Kills', compactNumber(story.sums.kills), '#f4f4f5'),
				summaryStat('Heroes', `${totals.heroesPlayed}`, '#f4f4f5'),
				summaryStat('Days played', `${story.activeDays}`, accent)
			]),
			el(
				'div',
				{ marginTop: 40, fontSize: 20, fontWeight: 600, letterSpacing: 4, color: '#71717a' },
				'MOST PICKED'
			),
			el(
				'div',
				{ gap: 14, marginTop: 16 },
				heroes.map((hero, index) =>
					el('div', { flexDirection: 'column', flex: 1, gap: 8 }, [
						images.crops[index]
							? el(
									'img',
									{ width: 170, height: 96, borderRadius: 14, objectFit: 'cover' },
									undefined,
									{ src: images.crops[index], width: 170, height: 96 }
								)
							: el('div', {
									width: 170,
									height: 96,
									borderRadius: 14,
									backgroundColor: 'rgba(255,255,255,0.05)'
								}),
						el('div', { fontSize: 22, fontWeight: 900 }, hero.name),
						el(
							'div',
							{ fontSize: 18, fontWeight: 600, color: '#a1a1aa' },
							`${hero.games} picks · ${Math.round((hero.wins / Math.max(hero.games, 1)) * 100)}%`
						)
					])
				)
			),
			el('div', { gap: 24, marginTop: 40 }, [
				duo
					? fact(
							'Best duo',
							duo.players.map((player) => player.username).join(' + '),
							images.duo[0]
						)
					: null,
				civil && story.civilWars.games > 0
					? fact('Civil war champion', `${civil.player.username} (${civil.wins}–${civil.losses})`)
					: fact('Busiest day', story.busiestDay ? `${story.busiestDay.games} games` : '—')
			]),
			el(
				'div',
				{ gap: 24, marginTop: 28 },
				awards.map((award) => fact(award.title, award.player.username))
			),
			el('div', { marginTop: 'auto', justifyContent: 'flex-end' }, [
				el('div', { fontSize: 22, fontWeight: 600, color: '#52525b' }, site)
			])
		]
	);
};

export const renderWrappedGroupSummary = (story: WrappedGroupStory, site: string) =>
	renderPng(
		`group-summary:${story.year}:${story.dataThrough}:${site}`,
		SUMMARY_WIDTH,
		SUMMARY_HEIGHT,
		async () => {
			const heroes = story.heroPool.toSorted((a, b) => b.games - a.games).slice(0, 5);
			const roster = story.roster.slice(0, 8);
			const [crops, avatars, duo] = await Promise.all([
				Promise.all(
					heroes.map((hero) => {
						const slug = getHeroSlug(hero.img);
						return toDataUri(slug ? getHeroCrop(slug) : hero.img);
					})
				),
				Promise.all(roster.map((member) => toDataUri(member.player.image))),
				Promise.all((story.bestDuo?.players ?? []).slice(0, 1).map((p) => toDataUri(p.image)))
			]);
			return buildGroupSummary(story, { crops, avatars, duo }, heroes, groupAccentOf(story), site);
		}
	);
