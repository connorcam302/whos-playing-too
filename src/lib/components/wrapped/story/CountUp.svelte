<script lang="ts">
	import { onMount } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { cubicOut } from 'svelte/easing';
	import { prefersReducedMotion } from './motion';

	type Props = {
		value: number;
		decimals?: number;
		suffix?: string;
		duration?: number;
	};

	let { value, decimals = 0, suffix = '', duration = 1400 }: Props = $props();

	const tween = new Tween(0, { easing: cubicOut });

	onMount(() => {
		tween.set(value, { duration: $prefersReducedMotion ? 0 : duration });
	});

	let display = $derived(
		tween.current.toLocaleString('en-GB', {
			minimumFractionDigits: decimals,
			maximumFractionDigits: decimals
		})
	);
</script>

<span class="tabular-nums" aria-hidden="true">{display}{suffix}</span>
<span class="sr-only"
	>{value.toLocaleString('en-GB', { maximumFractionDigits: decimals })}{suffix}</span
>
