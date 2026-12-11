<script lang="ts">
	import { getHeroCrop, getHeroSlug } from '$lib/hero-assets';

	// A link into a full-screen story: avatars on a face-down card, a hero
	// crop fading in from the right, and a Play pill.
	type Props = {
		href: string;
		title: string;
		description: string;
		avatars: string[];
		heroImg?: string | null;
		compact?: boolean;
	};

	let { href, title, description, avatars, heroImg = null, compact = false }: Props = $props();

	let crop = $derived.by(() => {
		const slug = getHeroSlug(heroImg);
		return slug ? getHeroCrop(slug) : null;
	});
	let shown = $derived(avatars.slice(0, compact ? 1 : 4));
</script>

<a
	{href}
	class="story-banner group relative flex items-center gap-4 overflow-hidden rounded-lg border border-purple-500/50 p-4 outline-none hover:border-purple-400 focus-visible:ring-2 focus-visible:ring-ring md:p-5"
>
	{#if crop}
		<img
			src={crop}
			alt=""
			class="banner-art pointer-events-none absolute inset-y-0 right-0 h-full w-2/3 object-cover opacity-40 transition-opacity group-hover:opacity-60 md:w-1/2"
			onerror={(event) => event.currentTarget.remove()}
		/>
	{/if}
	<span
		class="banner-card relative grid aspect-[5/7] w-14 shrink-0 place-items-center rounded-md border border-purple-400 transition-transform group-hover:-rotate-6 md:w-16"
		aria-hidden="true"
	>
		<span class="grid gap-0.5 {shown.length > 1 ? 'grid-cols-2' : ''}">
			{#each shown as image, index (index)}
				<img
					src={image}
					alt=""
					class="rounded {shown.length > 1 ? 'h-5 w-5 md:h-6 md:w-6' : 'h-8 w-8'}"
				/>
			{/each}
		</span>
	</span>
	<span class="relative flex min-w-0 flex-col">
		<span class="font-display text-lg font-semibold text-foreground md:text-xl">{title}</span>
		<span class="text-sm text-zinc-300">{description}</span>
	</span>
	<span
		class="relative ml-auto shrink-0 rounded-full bg-purple-500 px-4 py-2 font-display text-sm font-semibold text-white"
		>Play</span
	>
</a>

<style>
	.story-banner {
		background:
			radial-gradient(80% 140% at 100% 0%, rgba(168, 85, 247, 0.22), transparent 60%),
			var(--card);
	}
	.banner-art {
		mask-image: linear-gradient(90deg, transparent, black 70%);
	}
	.banner-card {
		background-color: #15131c;
		background-image:
			repeating-linear-gradient(45deg, rgba(168, 85, 247, 0.25) 0 1px, transparent 1px 7px),
			repeating-linear-gradient(-45deg, rgba(168, 85, 247, 0.25) 0 1px, transparent 1px 7px);
		transform: rotate(-3deg);
	}
	@media (prefers-reduced-motion: reduce) {
		.banner-card,
		.banner-art {
			transition: none;
		}
	}
</style>
