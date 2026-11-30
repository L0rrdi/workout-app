<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		open = $bindable(false),
		title = '',
		children,
		actions,
		full = false
	}: { open: boolean; title?: string; children: Snippet; actions?: Snippet; full?: boolean } = $props();

	let panel = $state<HTMLDivElement | null>(null);

	function close() {
		open = false;
	}

	$effect(() => {
		if (!open) return;
		const prev = document.activeElement as HTMLElement | null;
		document.documentElement.style.overflow = 'hidden';
		queueMicrotask(() => panel?.focus());
		const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
		window.addEventListener('keydown', onKey);
		return () => {
			document.documentElement.style.overflow = '';
			window.removeEventListener('keydown', onKey);
			prev?.focus?.();
		};
	});
</script>

{#if open}
	<div class="fixed inset-0 z-50 flex items-end justify-center md:items-center" role="presentation">
		<button type="button" class="absolute inset-0 bg-black/40" style="animation:fade-in 160ms ease-out" aria-label="Close" onclick={close}></button>
		<div
			bind:this={panel}
			role="dialog"
			aria-modal="true"
			aria-label={title}
			tabindex="-1"
			class="relative flex w-full flex-col overflow-hidden rounded-t-[14px] bg-bg shadow-2xl outline-none md:max-w-lg md:rounded-[14px]
				{full ? 'h-[92dvh] md:h-[80dvh]' : 'max-h-[92dvh] md:max-h-[80dvh]'}"
			style="animation:sheet-up 260ms cubic-bezier(0.2, 0.9, 0.3, 1)"
		>
			<div class="relative flex min-h-14 items-center justify-center px-4">
				<div class="absolute top-1.5 h-[5px] w-9 rounded-full bg-fill-2 md:hidden"></div>
				<h2 class="t-headline max-w-[60%] truncate">{title}</h2>
				<div class="absolute right-2 flex items-center">
					{#if actions}{@render actions()}{:else}
						<button type="button" class="btn btn-plain btn-sm font-semibold" onclick={close}>Done</button>
					{/if}
				</div>
			</div>
			<div class="pb-safe min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6">
				{@render children()}
			</div>
		</div>
	</div>
{/if}
