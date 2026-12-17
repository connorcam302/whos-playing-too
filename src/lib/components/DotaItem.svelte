<script lang="ts">
	import * as Tooltip from '$lib/components/ui/tooltip';
	import { twMerge } from 'tailwind-merge';

	let { item, styles } = $props();
</script>

<Tooltip.Root>
	<Tooltip.Trigger class="h-full"
		><img
			class={twMerge('h-full w-auto', styles)}
			src={item?.img || '/empty-slot.webp'}
			alt={item?.name || 'Empty'}
		/></Tooltip.Trigger
	>
	<Tooltip.Content class="w-auto">{item?.name || 'Empty'}</Tooltip.Content>
</Tooltip.Root>
