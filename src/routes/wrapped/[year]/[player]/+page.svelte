<script lang="ts">
	import PlayerStory from '$lib/components/wrapped/story/PlayerStory.svelte';

	let { data } = $props();
</script>

<svelte:head>
	<title>whos-playing | {data.story.summary.player.username}'s Wrapped {data.story.year}</title>
	<meta
		property="og:title"
		content="{data.story.summary.player.username}'s Wrapped {data.story.year}: {data.story.archetype
			.name}"
	/>
</svelte:head>

{#key data.story.summary.player.id}
	<PlayerStory story={data.story} />
{/key}
