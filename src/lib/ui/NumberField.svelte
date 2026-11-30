<script lang="ts">
	import { parseDecimal } from '#lib/domain/units.ts';

	// Decimal-safe number input: accepts "," or "." (Norwegian keyboards), no spinners,
	// no browser step validation. `value` is null when empty.
	let {
		value = $bindable(null),
		placeholder = '',
		integer = false,
		min = 0,
		max = 100000,
		class: cls = 'field',
		label = '',
		id = undefined,
		onenter = undefined
	}: {
		value: number | null;
		placeholder?: string;
		integer?: boolean;
		min?: number;
		max?: number;
		class?: string;
		label?: string;
		id?: string;
		onenter?: () => void;
	} = $props();

	let text = $state(value == null ? '' : String(value));
	let focused = $state(false);

	// Reflect outside changes when the user isn't typing.
	$effect(() => {
		const v = value;
		if (!focused) text = v == null ? '' : String(v);
	});

	function oninput(e: Event) {
		const el = e.currentTarget as HTMLInputElement;
		let t = el.value.replace(integer ? /[^\d]/g : /[^\d.,]/g, '');
		if (!integer) {
			// keep only the first separator
			const i = t.search(/[.,]/);
			if (i >= 0) t = t.slice(0, i + 1) + t.slice(i + 1).replace(/[.,]/g, '');
		}
		if (t !== el.value) el.value = t;
		text = t;
		const n = parseDecimal(t);
		value = n == null ? null : Math.min(max, Math.max(min, integer ? Math.round(n) : n));
	}
</script>

<input
	{id}
	type="text"
	inputmode={integer ? 'numeric' : 'decimal'}
	autocomplete="off"
	enterkeyhint="next"
	aria-label={label || undefined}
	{placeholder}
	value={text}
	{oninput}
	onfocus={(e) => {
		focused = true;
		(e.currentTarget as HTMLInputElement).select();
	}}
	onblur={() => {
		focused = false;
		text = value == null ? '' : String(value);
	}}
	onkeydown={(e) => {
		if (e.key === 'Enter' && onenter) {
			e.preventDefault();
			onenter();
		}
	}}
	class="tabular {cls}"
/>
