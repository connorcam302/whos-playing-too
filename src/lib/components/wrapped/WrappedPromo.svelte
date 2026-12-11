<script lang="ts">
	import { onMount } from 'svelte';
	import { X } from 'lucide-svelte';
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
		class="promo relative mt-6 flex flex-col gap-4 overflow-hidden rounded-lg border border-purple-500/50 p-4 sm:flex-row sm:items-center md:p-5"
	>
		<div class="deck relative hidden h-20 w-24 shrink-0 sm:block" aria-hidden="true">
			<span class="card absolute top-1 left-1 -rotate-12"></span>
			<span class="card absolute top-0 left-6 rotate-3"></span>
			<span class="card absolute top-1 left-11 rotate-12">
				<span class="font-display text-lg font-black text-purple-200">?</span>
			</span>
		</div>
		<div class="flex min-w-0 flex-col gap-1 pr-8">
			<p class="text-xs font-semibold uppercase tracking-[0.2em] text-purple-300">
				New · Wrapped {year}
			</p>
			<h2 class="font-display text-xl font-semibold text-foreground md:text-2xl">
				The group's year in Dota is ready
			</h2>
			<p class="text-sm text-zinc-300">
				Screen-by-screen stories for the group and every player, with awards, rivalries and a
				player card to flip.
			</p>
		</div>
		<div class="flex shrink-0 flex-wrap gap-2 sm:ml-auto">
			<a
				href="/wrapped/{year}/group"
				class="flex h-10 items-center rounded-full bg-purple-500 px-5 font-display text-sm font-semibold text-white transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
				>Play the group's Wrapped</a
			>
			<a
				href="/wrapped/{year}{$currentPlayer !== null ? `?player=${$currentPlayer}` : ''}"
				class="flex h-10 items-center rounded-full border border-purple-400/60 px-5 text-sm text-purple-100 transition-colors hover:bg-purple-500/15 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
				>{$currentPlayer !== null ? 'Find yours' : 'See the recap'}</a
			>
		</div>
		<button
			type="button"
			onclick={dismiss}
			aria-label="Hide the Wrapped banner"
			class="absolute top-2 right-2 rounded-md p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
		>
			<X class="h-4 w-4" />
		</button>
	</aside>
{/if}

<style>
	.promo {
		background:
			radial-gradient(70% 160% at 100% 0%, rgba(168, 85, 247, 0.28), transparent 60%),
			radial-gradient(50% 120% at 0% 100%, rgba(14, 165, 233, 0.14), transparent 60%),
			var(--card);
	}
	.card {
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 3.85rem;
		border-radius: 0.375rem;
		border: 1px solid rgb(192 132 252);
		background-color: #15131c;
		background-image:
			repeating-linear-gradient(45deg, rgba(168, 85, 247, 0.3) 0 1px, transparent 1px 7px),
			repeating-linear-gradient(-45deg, rgba(168, 85, 247, 0.3) 0 1px, transparent 1px 7px);
		box-shadow: 0 6px 16px rgba(0, 0, 0, 0.4);
		transition: transform 300ms ease;
	}
	.promo:hover .card:last-child {
		transform: rotate(18deg) translateY(-4px);
	}
	@media (prefers-reduced-motion: reduce) {
		.card {
			transition: none;
		}
	}
</style>
