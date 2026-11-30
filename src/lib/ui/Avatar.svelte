<script lang="ts">
	let { name, picture = null, size = 36 }: { name: string; picture?: string | null; size?: number } = $props();

	const initials = $derived(
		name
			.split(/\s+/)
			.filter(Boolean)
			.slice(0, 2)
			.map((p) => p[0]?.toUpperCase())
			.join('') || '?'
	);
	// Stable hue per name so initials avatars are distinguishable.
	const hue = $derived([...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7));
	let failed = $state(false);
</script>

{#if picture && !failed}
	<img
		src={picture}
		alt=""
		width={size}
		height={size}
		referrerpolicy="no-referrer"
		onerror={() => (failed = true)}
		class="shrink-0 rounded-full object-cover"
		style="width:{size}px;height:{size}px"
	/>
{:else}
	<span
		class="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white"
		style="width:{size}px;height:{size}px;font-size:{Math.round(size * 0.38)}px;background:hsl({hue} 45% 52%)"
		aria-hidden="true">{initials}</span
	>
{/if}
