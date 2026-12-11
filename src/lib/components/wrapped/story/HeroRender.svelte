<script lang="ts">
	import { onMount } from 'svelte';
	import { getHeroRender } from '$lib/hero-assets';
	import { prefersReducedMotion } from './motion';

	type Props = {
		slug: string;
		alt: string;
		class?: string;
	};

	let { slug, alt, class: className = '' }: Props = $props();

	let render = $derived(getHeroRender(slug));
	let source = $state<{ src: string; type: string } | null>(null);
	let playing = $state(false);
	let posterFailed = $state(false);

	// Safari only plays the alpha channel from HEVC; everyone else gets VP9 WebM.
	onMount(() => {
		const connection = (navigator as Navigator & { connection?: { saveData?: boolean } })
			.connection;
		if ($prefersReducedMotion || connection?.saveData) return;
		const agent = navigator.userAgent;
		const isSafari = /Safari\//.test(agent) && !/Chrome|Chromium|CriOS|Android|Edg\//.test(agent);
		source = isSafari
			? { src: render.mov, type: 'video/quicktime' }
			: { src: render.webm, type: 'video/webm' };
	});
</script>

{#if !posterFailed}
	<div class="hero-render relative aspect-square {className}">
		<img
			src={render.poster}
			{alt}
			class="absolute inset-0 h-full w-full object-contain transition-opacity duration-500"
			class:opacity-0={playing}
			onerror={() => (posterFailed = true)}
		/>
		{#if source}
			<video
				class="absolute inset-0 h-full w-full object-contain transition-opacity duration-500"
				class:opacity-0={!playing}
				autoplay
				muted
				loop
				playsinline
				disablepictureinpicture
				aria-hidden="true"
				onplaying={() => (playing = true)}
				onerror={() => (source = null)}
			>
				<source src={source.src} type={source.type} />
			</video>
		{/if}
	</div>
{/if}

<style>
	.hero-render {
		filter: drop-shadow(0 30px 60px color-mix(in srgb, var(--accent) 35%, transparent));
		mask-image: linear-gradient(to bottom, black 78%, transparent 100%);
	}
</style>
