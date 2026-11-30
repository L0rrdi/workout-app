<script lang="ts" generics="T extends string | number">
	let {
		options,
		value = $bindable(),
		size = 'md',
		label = 'Options'
	}: { options: { value: T; label: string }[]; value: T; size?: 'sm' | 'md'; label?: string } = $props();
</script>

<div role="radiogroup" aria-label={label} class="flex rounded-[9px] bg-fill p-[2px] {size === 'sm' ? 't-foot' : 't-sub'}">
	{#each options as o (o.value)}
		<button
			type="button"
			role="radio"
			aria-checked={value === o.value}
			onclick={() => (value = o.value)}
			class="flex-1 rounded-[7px] px-2 font-medium whitespace-nowrap transition-[background-color,box-shadow] duration-150 {size === 'sm' ? 'py-1' : 'py-1.5'}
				{value === o.value ? 'bg-surface shadow-[0_1px_3px_rgb(0_0_0/0.12)] dark:bg-fill-2' : 'text-label'}"
		>
			{o.label}
		</button>
	{/each}
</div>
