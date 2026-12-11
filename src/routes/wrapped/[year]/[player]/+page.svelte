<script lang="ts">
	import PlayerStory from '$lib/components/wrapped/story/PlayerStory.svelte';

	let { data } = $props();

	let name = $derived(data.story.summary.player.username);
	let title = $derived(`${name}'s Wrapped ${data.story.year}: ${data.story.archetype.name}`);
	let description = $derived(
		`${data.story.summary.totals.games} games, ${data.story.summary.totals.winRate}% won. ${data.story.archetype.tagline}`
	);
</script>

<svelte:head>
	<title>whos-playing | {data.story.summary.player.username}'s Wrapped {data.story.year}</title>
	<meta name="description" content={description} />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="whos-playing" />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={data.pageUrl} />
	<meta property="og:image" content={data.cardUrl} />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content="{name}'s Wrapped {data.story.year} player card" />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={title} />
	<meta name="twitter:description" content={description} />
	<meta name="twitter:image" content={data.cardUrl} />
	<meta name="theme-color" content="#0b0d11" />
</svelte:head>

{#key data.story.summary.player.id}
	<PlayerStory story={data.story} heroes={data.heroList} />
{/key}
