<script lang="ts">
	import type { Snippet } from 'svelte';

	// Shows one tooltip for whichever child marked with data-tip="<index>" is
	// hovered, focused or tapped. Taps inside do not advance the story.
	type Props = {
		children: Snippet;
		tip: Snippet<[number]>;
		class?: string;
		label?: string;
	};

	let { children, tip, class: className = '', label }: Props = $props();

	let root: HTMLDivElement | undefined = $state();
	let tipWidth = $state(0);
	let tipHeight = $state(0);
	let active = $state<{ index: number; x: number; top: number; bottom: number } | null>(null);

	const locate = (target: EventTarget | null) => {
		const cell = target instanceof Element ? target.closest<HTMLElement>('[data-tip]') : null;
		if (!root || !cell || !root.contains(cell)) {
			active = null;
			return;
		}
		const box = root.getBoundingClientRect();
		const rect = cell.getBoundingClientRect();
		active = {
			index: Number(cell.dataset.tip),
			x: rect.left + rect.width / 2 - box.left,
			top: rect.top - box.top,
			bottom: rect.bottom - box.top
		};
	};

	// Keep the tooltip inside the container horizontally, and put it below the
	// cell when there is no room above it in the window.
	let left = $derived.by(() => {
		if (!active || !root) return 0;
		const half = tipWidth / 2;
		const width = root.clientWidth;
		return width <= tipWidth ? width / 2 : Math.max(half, Math.min(width - half, active.x));
	});
	let below = $derived.by(() => {
		if (!active || !root) return false;
		return root.getBoundingClientRect().top + active.top - tipHeight - 12 < 72;
	});
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<!-- svelte-ignore a11y_click_events_have_key_events -->
<div
	bind:this={root}
	class="relative {className}"
	data-story-ignore
	aria-label={label}
	onpointerover={(event) => locate(event.target)}
	onpointerleave={() => (active = null)}
	onclick={(event) => locate(event.target)}
	onfocusin={(event) => locate(event.target)}
	onfocusout={() => (active = null)}
>
	{@render children()}
	{#if active}
		<div
			role="tooltip"
			bind:clientWidth={tipWidth}
			bind:clientHeight={tipHeight}
			class="pointer-events-none absolute z-30 w-max max-w-[18rem] rounded-lg border border-white/15 bg-zinc-950/95 px-3 py-2 text-left text-xs text-zinc-200 shadow-xl shadow-black/50 backdrop-blur"
			style:left="{left}px"
			style:top="{below ? active.bottom + 8 : active.top - 8}px"
			style:transform={below ? 'translateX(-50%)' : 'translate(-50%, -100%)'}
		>
			{@render tip(active.index)}
		</div>
	{/if}
</div>
