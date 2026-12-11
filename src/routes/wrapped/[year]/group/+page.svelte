<script lang="ts">
	import GroupStory from '$lib/components/wrapped/story/GroupStory.svelte';

	let { data } = $props();

	let title = $derived(`The group's Wrapped ${data.story.year}`);
	let description = $derived(
		`${data.story.totals.games.toLocaleString('en-GB')} games, ${Math.round(data.story.totals.hours).toLocaleString('en-GB')} hours and ${data.story.totals.activePlayers} players.`
	);
</script>

<svelte:head>
	<title>whos-playing | Wrapped {data.story.year} · The group</title>
	<meta name="description" content={description} />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="whos-playing" />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={data.pageUrl} />
	<meta property="og:image" content={data.cardUrl} />
	<meta property="og:image:width" content="1080" />
	<meta property="og:image:height" content="1350" />
	<meta property="og:image:alt" content="The group's Wrapped {data.story.year} summary card" />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={title} />
	<meta name="twitter:description" content={description} />
	<meta name="twitter:image" content={data.cardUrl} />
	<meta name="theme-color" content="#0b0d11" />
</svelte:head>

<GroupStory story={data.story} heroes={data.heroList} />
