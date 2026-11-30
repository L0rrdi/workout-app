<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon, { type IconName } from './Icon.svelte';

	let {
		href = null,
		onclick = null,
		label = '',
		sub = null,
		value = null,
		icon = null,
		iconBg = 'var(--accent)',
		chevron = undefined,
		danger = false,
		leading,
		trailing,
		children
	}: {
		href?: string | null;
		onclick?: (() => void) | null;
		label?: string;
		sub?: string | null;
		value?: string | number | null;
		icon?: IconName | null;
		iconBg?: string;
		chevron?: boolean;
		danger?: boolean;
		leading?: Snippet;
		trailing?: Snippet;
		children?: Snippet;
	} = $props();

	const showChevron = $derived(chevron ?? !!href);
</script>

{#snippet body()}
	{#if leading}{@render leading()}{:else if icon}
		<span class="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[8px] text-white" style="background:{iconBg}">
			<Icon name={icon} size={18} stroke={2.2} />
		</span>
	{/if}
	<span class="min-w-0 flex-1 py-[11px]">
		{#if children}{@render children()}{:else}
			<span class="block truncate {danger ? 'text-danger' : ''}">{label}</span>
			{#if sub}<span class="t-foot block truncate text-label-2">{sub}</span>{/if}
		{/if}
	</span>
	{#if value != null}<span class="shrink-0 text-label-2 tabular">{value}</span>{/if}
	{@render trailing?.()}
	{#if showChevron}<Icon name="chevronRight" size={16} stroke={2.6} class="text-label-3" />{/if}
{/snippet}

{#if href}
	<a {href} class="pressable flex min-h-11 w-full items-center gap-3 px-4 text-left" style={icon || leading ? '--inset:58px' : ''}>
		{@render body()}
	</a>
{:else if onclick}
	<button type="button" {onclick} class="pressable flex min-h-11 w-full items-center gap-3 px-4 text-left" style={icon || leading ? '--inset:58px' : ''}>
		{@render body()}
	</button>
{:else}
	<div class="flex min-h-11 w-full items-center gap-3 px-4" style={icon || leading ? '--inset:58px' : ''}>
		{@render body()}
	</div>
{/if}
