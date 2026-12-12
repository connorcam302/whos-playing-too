<script lang="ts">
	import type { Snippet } from 'svelte';
	import { onMount } from 'svelte';
	import ChevronLeft from 'lucide-svelte/icons/chevron-left';
	import ChevronRight from 'lucide-svelte/icons/chevron-right';
	import X from 'lucide-svelte/icons/x';

	type Props = {
		count: number;
		index: number;
		accent: string;
		title: string;
		slideLabel: string;
		closeHref: string;
		children: Snippet;
	};

	let {
		count,
		index = $bindable(0),
		accent,
		title,
		slideLabel,
		closeHref,
		children
	}: Props = $props();

	let touchStart: { x: number; y: number } | null = null;
	let closeLink: HTMLAnchorElement | undefined = $state();

	const go = (next: number) => {
		index = Math.max(0, Math.min(count - 1, next));
	};

	const isInteractive = (target: EventTarget | null) =>
		target instanceof Element && target.closest('a, button, select, input, [data-story-ignore]');

	// Tap the left third to go back, anywhere else to go forward.
	const handleTap = (event: MouseEvent) => {
		if (isInteractive(event.target)) return;
		const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect();
		go(event.clientX - bounds.left < bounds.width / 3 ? index - 1 : index + 1);
	};

	const handleKey = (event: KeyboardEvent) => {
		if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
		if (event.key === 'ArrowRight' || event.key === 'PageDown') go(index + 1);
		else if (event.key === 'ArrowLeft' || event.key === 'PageUp') go(index - 1);
		else if (event.key === ' ' && !isInteractive(event.target)) go(index + 1);
		else if (event.key === 'Home') go(0);
		else if (event.key === 'End') go(count - 1);
		else if (event.key === 'Escape') closeLink?.click();
		else return;
		event.preventDefault();
	};

	const handleTouchStart = (event: TouchEvent) => {
		// Areas with their own swipe, such as the Roll call hand, keep it.
		if (event.target instanceof Element && event.target.closest('[data-story-swipe-ignore]')) {
			touchStart = null;
			return;
		}
		touchStart = { x: event.touches[0].clientX, y: event.touches[0].clientY };
	};

	const handleTouchEnd = (event: TouchEvent) => {
		if (!touchStart) return;
		const dx = event.changedTouches[0].clientX - touchStart.x;
		const dy = event.changedTouches[0].clientY - touchStart.y;
		touchStart = null;
		if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
			go(dx < 0 ? index + 1 : index - 1);
		}
	};

	onMount(() => {
		const previous = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		return () => {
			document.body.style.overflow = previous;
		};
	});
</script>

<svelte:window onkeydown={handleKey} />

<div
	class="story-deck fixed inset-0 z-50 flex flex-col bg-[#0b0d11] text-zinc-100 select-none"
	style:--accent={accent}
	role="region"
	aria-roledescription="carousel"
	aria-label={title}
>
	<div class="absolute inset-x-0 top-0 z-20 flex flex-col gap-3 bg-gradient-to-b from-[#0b0d11] via-[#0b0d11]/85 to-transparent px-4 pt-3 pb-6 md:px-6">
		<div class="flex gap-1" aria-hidden="true">
			{#each Array.from({ length: count }, (_value, step) => step) as step}
				<div class="h-1 flex-1 overflow-hidden rounded-full bg-white/15">
					<div
						class="h-full rounded-full transition-all duration-500"
						style:width={step <= index ? '100%' : '0%'}
						style:background-color={step === index ? 'var(--accent)' : 'rgba(255,255,255,0.7)'}
					></div>
				</div>
			{/each}
		</div>
		<div class="flex items-center justify-between gap-3">
			<span class="truncate font-display text-xs font-semibold tracking-[0.2em] text-zinc-300 uppercase"
				>{title}</span
			>
			<a
				bind:this={closeLink}
				href={closeHref}
				class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-zinc-100 transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:outline-none"
				aria-label="Close Wrapped"
			>
				<X class="h-5 w-5" />
			</a>
		</div>
	</div>

	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class="relative flex-1 cursor-pointer"
		onclick={handleTap}
		ontouchstart={handleTouchStart}
		ontouchend={handleTouchEnd}
	>
		<div class="sr-only" aria-live="polite">{slideLabel}</div>
		{@render children()}
	</div>

	<div class="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-center justify-between bg-gradient-to-t from-[#0b0d11] via-[#0b0d11]/80 to-transparent px-4 pt-10 pb-4 md:px-6 [&>*]:pointer-events-auto">
		<button
			type="button"
			onclick={() => go(index - 1)}
			disabled={index === 0}
			class="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:outline-none disabled:opacity-30"
			aria-label="Previous slide"
		>
			<ChevronLeft class="h-6 w-6" />
		</button>
		<span class="font-display text-xs tabular-nums text-zinc-400">{index + 1} / {count}</span>
		<button
			type="button"
			onclick={() => go(index + 1)}
			disabled={index === count - 1}
			class="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--accent)] text-zinc-950 transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none disabled:opacity-30"
			aria-label="Next slide"
		>
			<ChevronRight class="h-6 w-6" />
		</button>
	</div>
</div>
