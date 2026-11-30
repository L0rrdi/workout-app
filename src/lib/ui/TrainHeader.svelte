<script lang="ts">
	import type { Snippet } from 'svelte';

	// "Train" tab header: large title + Routines | Exercises tabs.
	let { active, actions }: { active: 'routines' | 'exercises'; actions?: Snippet } = $props();

	const tabs = [
		{ key: 'routines', label: 'Routines', href: '/templates' },
		{ key: 'exercises', label: 'Exercises', href: '/exercises' }
	] as const;
</script>

<svelte:head><title>{active === 'routines' ? 'Routines' : 'Exercises'} · Workout</title></svelte:head>

<header class="pt-safe">
	<div class="flex min-h-12 items-center justify-end gap-1 pt-2">{@render actions?.()}</div>
	<h1 class="t-large-title">Train</h1>
	<nav class="mt-3 flex border-b border-separator" aria-label="Train">
		{#each tabs as t (t.key)}
			<a
				href={t.href}
				aria-current={active === t.key ? 'page' : undefined}
				class="t-sub relative flex-1 pb-2.5 text-center font-semibold {active === t.key ? 'text-label' : 'text-label-2'}"
			>
				{t.label}
				{#if active === t.key}<span class="absolute inset-x-6 -bottom-px h-[3px] rounded-full bg-accent"></span>{/if}
			</a>
		{/each}
	</nav>
</header>
