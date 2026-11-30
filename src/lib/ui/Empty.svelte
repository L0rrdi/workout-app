<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon, { type IconName } from './Icon.svelte';

	let { icon = 'dumbbell', title, text = '', children }: { icon?: IconName; title: string; text?: string; children?: Snippet } = $props();
</script>

<div class="flex flex-col items-center px-8 py-14 text-center">
	<span class="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-fill text-label-2"><Icon name={icon} size={28} /></span>
	<p class="t-headline">{title}</p>
	{#if text}<p class="t-sub mt-1 max-w-xs text-label-2">{text}</p>{/if}
	{#if children}<div class="mt-5">{@render children()}</div>{/if}
</div>
