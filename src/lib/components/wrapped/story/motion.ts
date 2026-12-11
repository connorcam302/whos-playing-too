import { readable } from 'svelte/store';

// True when the visitor asked the OS for reduced motion; false on the server.
export const prefersReducedMotion = readable(false, (set) => {
	if (typeof window === 'undefined' || !window.matchMedia) return;
	const query = window.matchMedia('(prefers-reduced-motion: reduce)');
	set(query.matches);
	const update = (event: MediaQueryListEvent) => set(event.matches);
	query.addEventListener('change', update);
	return () => query.removeEventListener('change', update);
});
