<script lang="ts">
	import type { WrappedHero } from '$lib/wrapped';

	type Props = {
		heroes: WrappedHero[];
		// Rank of the first hero minus one, for a list split across columns.
		start?: number;
	};

	let { heroes, start = 0 }: Props = $props();
	let max = $derived(Math.max(1, ...heroes.map((hero) => hero.games)));
</script>

<ol class="flex flex-col gap-1.5" start={start + 1}>
	{#each heroes as hero, index (hero.id)}
		<li>
			<a
				href="/heroes/{hero.id}"
				class="grid grid-cols-[1.25rem_3rem_minmax(0,1fr)_auto] items-center gap-2 rounded-sm px-1 py-1 outline-none transition-colors hover:bg-zinc-900/60 focus-visible:ring-2 focus-visible:ring-ring"
			>
				<span class="text-right text-xs tabular-nums text-zinc-500">{start + index + 1}</span>
				<img src={hero.img} alt="" class="h-7 w-12 rounded-sm object-cover ring-1 ring-zinc-800" />
				<span class="flex min-w-0 flex-col gap-1">
					<span class="truncate text-sm font-medium text-foreground">{hero.name}</span>
					<span class="h-1.5 rounded-full bg-zinc-900">
						<span
							class="block h-full rounded-full bg-zinc-500"
							style:width="{(hero.games / max) * 100}%"
						></span>
					</span>
				</span>
				<span class="flex flex-col items-end text-xs tabular-nums">
					<span class="text-foreground">{hero.games} games</span>
					<span class={hero.winRate >= 50 ? 'text-green-500' : 'text-red-400'}
						>{hero.winRate}% won</span
					>
				</span>
			</a>
		</li>
	{/each}
</ol>
