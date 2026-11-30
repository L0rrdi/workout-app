<script lang="ts">
	let { checked = $bindable(false), label, onchange }: { checked: boolean; label: string; onchange?: (v: boolean) => void } = $props();
</script>

<button
	type="button"
	role="switch"
	aria-checked={checked}
	aria-label={label}
	onclick={() => {
		checked = !checked;
		onchange?.(checked);
	}}
	class="relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-200 {checked ? 'bg-green' : 'bg-fill-2'}"
>
	<span
		class="absolute top-[2px] left-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-[0_3px_8px_rgb(0_0_0/0.15),0_1px_1px_rgb(0_0_0/0.16)] transition-transform duration-200
			{checked ? 'translate-x-[20px]' : ''}"
	></span>
</button>
