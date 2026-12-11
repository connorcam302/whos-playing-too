<script lang="ts">
	import { fade } from 'svelte/transition';
	import { page } from '$app/state';
	import { replaceState } from '$app/navigation';
	import { Link, Check } from 'lucide-svelte';
	import { currentPlayer } from '$lib/current-player';
	import GroupWrapped from '$lib/components/wrapped/GroupWrapped.svelte';
	import PlayerWrapped from '$lib/components/wrapped/PlayerWrapped.svelte';
	import { formatDayMonth } from '$lib/components/wrapped/format';

	let { data } = $props();

	let report = $derived(data.report);
	let players = $derived(
		report.players.slice().sort((a, b) => a.player.username.localeCompare(b.player.username))
	);

	const parsePlayerParam = () => {
		const value = Number(page.url.searchParams.get('player'));
		return Number.isInteger(value) && value > 0 ? value : null;
	};

	// null shows the group report; a number shows that person's report.
	let selectedId = $state<number | null>(parsePlayerParam());
	let copied = $state(false);

	let selected = $derived(
		selectedId === null ? null : (report.players.find((entry) => entry.player.id === selectedId) ?? null)
	);
	let missingSelection = $derived(selectedId !== null && selected === null);

	let chapters = $derived(
		selectedId === null
			? [
					{ id: 'numbers', label: 'Numbers' },
					{ id: 'calendar', label: 'Calendar' },
					{ id: 'heroes', label: 'Heroes' },
					{ id: 'stacks', label: 'Stacks' },
					{ id: 'awards', label: 'Awards' },
					{ id: 'cards', label: 'Player cards' }
				]
			: [
					{ id: 'you', label: 'Your year' },
					{ id: 'your-heroes', label: 'Heroes' },
					{ id: 'your-games', label: 'Moments' },
					{ id: 'your-calendar', label: 'Calendar' },
					{ id: 'your-stack', label: 'Your people' }
				]
	);

	const select = (id: number | null) => {
		selectedId = id;
		copied = false;
		const url = new URL(page.url);
		if (id === null) url.searchParams.delete('player');
		else url.searchParams.set('player', String(id));
		replaceState(url, page.state);
	};

	const showPersonal = () => {
		const preferred = $currentPlayer;
		const fallback =
			preferred !== null && report.players.some((entry) => entry.player.id === preferred)
				? preferred
				: (players[0]?.player.id ?? null);
		if (fallback !== null) select(fallback);
	};

	const copyLink = async () => {
		try {
			await navigator.clipboard.writeText(page.url.href);
			copied = true;
			setTimeout(() => (copied = false), 2000);
		} catch {
			copied = false;
		}
	};

	let periodLabel = $derived(
		report.period.isComplete
			? `1 Jan – 31 Dec ${report.year}`
			: `Year to date · 1 Jan – ${formatDayMonth(report.period.dataThrough)} ${report.year}`
	);
</script>

<svelte:head>
	<title>whos-playing | Wrapped {report.year}</title>
</svelte:head>

<div class="mx-auto flex w-full max-w-6xl flex-col gap-4 px-3 py-4 md:px-6">
	<header class="flex flex-col gap-4 rounded-lg border border-border bg-card p-4 md:p-6">
		<div class="flex flex-wrap items-end justify-between gap-4">
			<div class="flex flex-col gap-1">
				<p class="text-xs font-medium uppercase tracking-wide text-muted-foreground">
					{periodLabel}
				</p>
				<h1 class="font-display text-3xl font-semibold text-foreground md:text-4xl">
					Wrapped <span class="tabular-nums text-sky-400">{report.year}</span>
				</h1>
				<p class="max-w-prose text-sm text-muted-foreground">
					The group's year in Dota, from {report.group.totals.games.toLocaleString('en-GB')} stored
					games longer than 15 minutes on main accounts.
				</p>
			</div>
			<nav aria-label="Wrapped years" class="flex flex-wrap gap-1">
				{#each data.years as year}
					<a
						href="/wrapped/{year}{selectedId !== null ? `?player=${selectedId}` : ''}"
						data-sveltekit-noscroll
						aria-current={year === report.year ? 'page' : undefined}
						class="rounded-md px-2.5 py-1 text-sm tabular-nums transition-colors {year === report.year
							? 'bg-sky-500 font-semibold text-sky-950'
							: 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'}">{year}</a
					>
				{/each}
			</nav>
		</div>

		<div class="flex flex-wrap items-center gap-2 border-t border-zinc-800 pt-4">
			<div class="flex rounded-lg bg-zinc-950/60 p-1" role="group" aria-label="Report view">
				<button
					type="button"
					aria-pressed={selectedId === null}
					onclick={() => select(null)}
					class="rounded-md px-3 py-1.5 text-sm transition-colors {selectedId === null
						? 'bg-zinc-800 font-semibold text-foreground'
						: 'text-zinc-400 hover:text-zinc-100'}">Group</button
				>
				<button
					type="button"
					aria-pressed={selectedId !== null}
					onclick={showPersonal}
					disabled={players.length === 0}
					class="rounded-md px-3 py-1.5 text-sm transition-colors disabled:opacity-50 {selectedId !==
					null
						? 'bg-zinc-800 font-semibold text-foreground'
						: 'text-zinc-400 hover:text-zinc-100'}">Personal</button
				>
			</div>
			{#if selectedId !== null}
				<label class="flex items-center gap-2 text-sm text-muted-foreground">
					<span class="sr-only md:not-sr-only">Player</span>
					<select
						class="h-9 rounded-md border border-zinc-600 bg-[#09090b] px-2 text-sm text-foreground focus:border-zinc-400 focus:outline-none"
						value={selectedId}
						onchange={(event) => select(Number(event.currentTarget.value))}
					>
						{#if missingSelection}<option value={selectedId} disabled>Unavailable player</option>{/if}
						{#each players as entry (entry.player.id)}
							<option value={entry.player.id}>{entry.player.username}</option>
						{/each}
					</select>
				</label>
			{/if}
			<div class="ml-auto flex flex-wrap gap-2">
			{#if report.group.totals.games > 0}
				<a
					href="/wrapped/{report.year}/group"
					class="flex h-9 items-center gap-1.5 rounded-md border border-purple-500/60 px-3 font-display text-sm font-semibold text-purple-200 transition-colors hover:bg-purple-500/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
					>Play the group's Wrapped</a
				>
			{/if}
			{#if $currentPlayer !== null && report.players.some((entry) => entry.player.id === $currentPlayer)}
				<a
					href="/wrapped/{report.year}/{$currentPlayer}"
					class="flex h-9 items-center gap-1.5 rounded-md bg-purple-500 px-3 font-display text-sm font-semibold text-white transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
					>Play your Wrapped</a
				>
			{/if}
			<button
				type="button"
				onclick={copyLink}
				class="flex h-9 items-center gap-1.5 rounded-md border border-sky-500/60 px-3 text-sm text-sky-300 transition-colors hover:bg-sky-500/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
			>
				{#if copied}<Check class="h-4 w-4" /> Copied{:else}<Link class="h-4 w-4" /> Copy link{/if}
			</button>
			</div>
		</div>

		{#if report.group.totals.games > 0 && !missingSelection}
			<nav aria-label="Chapters" class="flex flex-wrap gap-x-4 gap-y-1 text-sm">
				{#each chapters as chapter, index}
					<a href="#{chapter.id}" class="text-zinc-400 hover:text-zinc-100">
						<span class="tabular-nums text-zinc-600">{String(index + 1).padStart(2, '0')}</span>
						{chapter.label}
					</a>
				{/each}
			</nav>
		{/if}
	</header>

	{#key `${report.year}-${selectedId}`}
		<div in:fade={{ duration: 180 }}>
			{#if report.group.totals.games === 0}
				<div class="rounded-lg border border-border bg-card p-6 text-center text-sm text-muted-foreground">
					No eligible games were stored for {report.year}.
				</div>
			{:else if missingSelection}
				<div class="rounded-lg border border-border bg-card p-6 text-center text-sm text-muted-foreground">
					That player has no eligible games in {report.year}. Choose another player or view the group
					report.
				</div>
			{:else if selected}
				<PlayerWrapped {report} wrapped={selected} />
			{:else}
				<GroupWrapped {report} />
			{/if}
		</div>
	{/key}

	<p class="px-1 text-xs text-muted-foreground">
		Wrapped counts games longer than 15 minutes on main accounts in every lobby type. Smurf accounts and
		players hidden from group stats are excluded. Days and hours use UK time. Updated {new Date(
			report.updatedAt * 1000
		).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/London' })}.
	</p>
</div>
