<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';

	let {
		title,
		back = null,
		backLabel = 'Back',
		subtitle = null,
		large = true,
		actions
	}: {
		title: string;
		back?: string | null;
		backLabel?: string;
		subtitle?: string | null;
		large?: boolean;
		actions?: Snippet;
	} = $props();
</script>

<svelte:head><title>{title} · Workout</title></svelte:head>

<header class="pt-safe">
	<div class="flex min-h-11 items-center justify-between gap-2 pt-2">
		{#if back}
			<a href={back} class="-ml-2 flex items-center gap-0.5 rounded-lg px-1 py-1 text-accent">
				<Icon name="chevronLeft" size={24} stroke={2.4} />
				<span class="max-w-[12rem] truncate">{backLabel}</span>
			</a>
		{:else}
			<span></span>
		{/if}
		<div class="flex items-center gap-1">{@render actions?.()}</div>
	</div>
	{#if large}
		<h1 class="t-large-title mt-1">{title}</h1>
	{:else}
		<h1 class="t-title mt-1">{title}</h1>
	{/if}
	{#if subtitle}<p class="t-sub mt-1 text-label-2">{subtitle}</p>{/if}
</header>
