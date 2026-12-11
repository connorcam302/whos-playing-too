// Valve's dota2.com hero assets, derived from the hero image URL stored in the
// database (…/dota_react/heroes/<slug>.png). Renders are the animated full-body
// cut-outs used on dota2.com hero pages: WebM (VP9 + alpha) for Chromium and
// Firefox, HEVC-with-alpha MOV for Safari, and a PNG poster.
const CDN = 'https://cdn.cloudflare.steamstatic.com/apps/dota2';

export const getHeroSlug = (img: string | null | undefined) =>
	img?.match(/\/heroes\/(?:[a-z]+\/)?([a-z0-9_]+)\.png/)?.[1] ?? null;

export const getHeroRender = (slug: string) => ({
	webm: `${CDN}/videos/dota_react/heroes/renders/${slug}.webm`,
	mov: `${CDN}/videos/dota_react/heroes/renders/${slug}.mov`,
	poster: `${CDN}/videos/dota_react/heroes/renders/${slug}.png`
});

export const getHeroCrop = (slug: string) => `${CDN}/images/dota_react/heroes/crops/${slug}.png`;

export const getHeroIcon = (slug: string) => `${CDN}/images/dota_react/heroes/icons/${slug}.png`;
