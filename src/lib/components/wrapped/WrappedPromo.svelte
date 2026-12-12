<script lang="ts">
	import { onMount } from 'svelte';
	import Sparkles from 'lucide-svelte/icons/sparkles';
	import X from 'lucide-svelte/icons/x';
	import { Button } from '$lib/components/ui/button';
	import { currentPlayer } from '$lib/current-player';

	// Temporary December promo on the home page. The server only passes a year
	// during December (UK time), so it disappears on its own in January.
	type Props = { year: number };

	let { year }: Props = $props();

	const storageKey = (value: number) => `whos-playing:wrapped-promo-dismissed:${value}`;

	// Shown after mount so a dismissed promo never flashes in.
	let visible = $state(false);

	onMount(() => {
		try {
			visible = window.localStorage.getItem(storageKey(year)) === null;
		} catch {
			visible = true;
		}
	});

	const dismiss = () => {
		visible = false;
		try {
			window.localStorage.setItem(storageKey(year), '1');
		} catch {
			// Private mode: hide for this visit only.
		}
	};
</script>

{#if visible}
	<aside
		aria-label="Wrapped {year}"
		class="relative mt-6 flex flex-col gap-3 rounded-md border border-primary/50 bg-primary/[0.05] p-4 sm:flex-row sm:items-center"
	>
		<div class="flex min-w-0 items-start gap-3 pr-8 sm:items-center sm:pr-0">
			<span
				class="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/15 text-primary"
				aria-hidden="true"
			>
				<Sparkles class="h-4 w-4" />
			</span>
			<div class="flex min-w-0 flex-col gap-0.5">
				<h2 class="text-base font-semibold text-foreground">Wrapped {year} is here</h2>
				<p class="text-xs text-zinc-400">
					The group's year in Dota: awards, rivalries, stacks and a recap for every player.
				</p>
			</div>
		</div>
		<div class="flex shrink-0 flex-wrap items-center gap-2 sm:ml-auto">
			<Button href="/wrapped/{year}/group" size="sm">Play the group's Wrapped</Button>
			{#if $currentPlayer !== null}
				<Button href="/wrapped/{year}?player={$currentPlayer}" size="sm" variant="outline"
					>Your Wrapped</Button
				>
			{:else}
				<Button href="/wrapped/{year}" size="sm" variant="outline">See the recap</Button>
			{/if}
			<Button
				size="icon"
				variant="ghost"
				onclick={dismiss}
				aria-label="Hide the Wrapped banner"
				class="absolute top-2 right-2 h-8 w-8 text-zinc-400 sm:static"
			>
				<X />
			</Button>
		</div>
	</aside>
{/if}
