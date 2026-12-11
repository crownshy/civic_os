<script lang="ts">
	import { type IconProps } from '@lucide/svelte';
	import { type Component, type Snippet } from 'svelte';
	import { slide } from 'svelte/transition';

	type Props = {
		children: Snippet;
		color?: 'red' | 'green' | 'gray';
		icon?: Component<IconProps>;
	};

	let { children, color = 'gray', icon: Icon }: Props = $props();

	function styleFromColor(color: Props['color']): string {
		switch (color) {
			case 'red':
				return 'bg-red-100 text-red-700';
			case 'green':
				return 'bg-green-100 text-green-700';
			case 'gray':
			default:
				return 'bg-gray-100 text-gray-700';
		}
	}

	function iconStyleFromColor(color: Props['color']): string {
		switch (color) {
			case 'red':
				return 'bg-red-700/80 text-red-100';
			case 'green':
				return 'bg-green-700/80 text-green-100';
			case 'gray':
			default:
				return 'bg-gray-700/80 text-gray-100';
		}
	}
</script>

<div
	class="font-xs flex flex-row items-center gap-x-2 rounded-md py-3 pl-4 font-semibold {styleFromColor(
		color
	)}"
	aria-live="polite"
	transition:slide={{ duration: 300, axis: 'y' }}
>
	{#if Icon}
		<div class="rounded-full {iconStyleFromColor(color)} p-1">
			<Icon class="size-3" strokeWidth={4} />
		</div>
	{/if}
	{@render children()}
</div>
