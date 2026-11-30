<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		title = null,
		footer = null,
		action,
		children,
		plain = false,
		class: cls = ''
	}: { title?: string | null; footer?: string | null; action?: Snippet; children: Snippet; plain?: boolean; class?: string } = $props();
</script>

<section class="mt-7 {cls}">
	{#if title || action}
		<div class="mb-1.5 flex items-end justify-between px-4">
			{#if title}<h2 class="t-section">{title}</h2>{/if}
			{@render action?.()}
		</div>
	{/if}
	{#if plain}
		{@render children()}
	{:else}
		<div class="group">{@render children()}</div>
	{/if}
	{#if footer}<p class="t-foot mt-1.5 px-4 text-label-2">{footer}</p>{/if}
</section>
