<script lang="ts">
	import { goto, refreshAll } from '$app/navigation';
	import PageHeader from '#lib/ui/PageHeader.svelte';
	import Section from '#lib/ui/Section.svelte';
	import Segmented from '#lib/ui/Segmented.svelte';
	import Row from '#lib/ui/Row.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import Avatar from '#lib/ui/Avatar.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import { api } from '#lib/client/api.ts';
	import { attempt, toast } from '#lib/client/toast.svelte.ts';

	let { data } = $props();
	const user = $derived(data.user!);

	// svelte-ignore state_referenced_locally
	let name = $state(data.user!.name);
	// svelte-ignore state_referenced_locally
	let bio = $state(data.bio ?? '');
	// svelte-ignore state_referenced_locally
	let unit = $state(data.user!.unit);
	// svelte-ignore state_referenced_locally
	let visibility = $state(data.user!.default_visibility);

	async function patch(body: Record<string, unknown>, msg = 'Saved') {
		const r = await attempt(() => api('PATCH', '/api/me', body), msg);
		if (r !== undefined) await refreshAll();
	}

	$effect(() => {
		if (unit !== data.user!.unit) patch({ unit });
	});
	$effect(() => {
		if (visibility !== data.user!.default_visibility) patch({ default_visibility: visibility });
	});

	let deleteOpen = $state(false);
	let confirmText = $state('');
	async function deleteAll() {
		const r = await attempt(() => api('DELETE', '/api/me/data', { confirm: confirmText }));
		if (r !== undefined) {
			toast('All training data deleted');
			deleteOpen = false;
			await goto('/');
		}
	}

	const mcpUrl = $derived(`${data.origin}/mcp`);
	async function copy(text: string) {
		try {
			await navigator.clipboard.writeText(text);
			toast('Copied');
		} catch {
			toast('Copy failed', 'error');
		}
	}
</script>

<PageHeader title="Settings" back="/you" backLabel="You" />

<Section title="Profile">
	<div class="flex items-center gap-3 px-4 py-3">
		<Avatar name={user.name} picture={user.picture} size={52} />
		<div class="min-w-0 flex-1">
			<input class="w-full bg-transparent font-semibold outline-none" bind:value={name} maxlength="60" aria-label="Display name" onblur={() => name.trim() && name !== user.name && patch({ name: name.trim() })} />
			<div class="t-foot truncate text-label-2">{user.email}</div>
		</div>
	</div>
	<textarea class="w-full resize-none bg-transparent px-4 py-3 outline-none placeholder:text-label-3" rows="2" placeholder="Bio — shown to friends" bind:value={bio} maxlength="300" onblur={() => bio !== (data.bio ?? '') && patch({ bio: bio.trim() || null })}></textarea>
</Section>

<Section title="Preferences" footer="New workouts start with this sharing setting. You can change it per workout.">
	<div class="flex min-h-11 items-center justify-between gap-3 px-4 py-1.5">
		<span>Units</span>
		<div class="w-36"><Segmented bind:value={unit} size="sm" label="Units" options={[{ value: 'kg', label: 'kg' }, { value: 'lbs', label: 'lb' }]} /></div>
	</div>
	<div class="flex min-h-11 items-center justify-between gap-3 px-4 py-1.5">
		<span>New workouts</span>
		<div class="w-44"><Segmented bind:value={visibility} size="sm" label="Default sharing" options={[{ value: 'private', label: 'Private' }, { value: 'friends', label: 'Friends' }]} /></div>
	</div>
</Section>

<section id="claude" class="mt-7 scroll-mt-4">
	<h2 class="t-section mb-1.5 px-4">Claude</h2>
	<div class="card p-4">
		<div class="flex items-center gap-3">
			<span class="flex h-10 w-10 items-center justify-center rounded-[10px] bg-teal text-white"><Icon name="sparkles" /></span>
			<div>
				<div class="font-semibold">Connect Claude</div>
				<div class="t-foot text-label-2">Let Claude read and organize your workouts and exercises.</div>
			</div>
		</div>
		<p class="t-sub mt-3 text-label-2">
			Add this as a custom connector in Claude (Settings → Connectors → Add custom connector), or in Claude Code. You'll be asked to sign in and approve access.
		</p>
		<div class="mt-3 flex items-center gap-2 rounded-[10px] bg-fill px-3 py-2">
			<code class="t-sub min-w-0 flex-1 truncate font-mono">{mcpUrl}</code>
			<button type="button" class="btn btn-plain btn-sm" onclick={() => copy(mcpUrl)}>Copy</button>
		</div>
		<div class="mt-2 flex items-center gap-2 rounded-[10px] bg-fill px-3 py-2">
			<code class="t-foot min-w-0 flex-1 truncate font-mono">claude mcp add --transport http workout {mcpUrl}</code>
			<button type="button" class="btn btn-plain btn-sm" onclick={() => copy(`claude mcp add --transport http workout ${mcpUrl}`)}>Copy</button>
		</div>
		<a href="/settings/connections" class="t-sub mt-3 inline-block text-accent">Manage connected apps</a>
	</div>
</section>

<Section title="Data">
	<Row href="/import" label="Import workouts" />
	{#if user.role === 'admin'}<Row href="/admin" label="Admin console" />{/if}
	<Row onclick={() => (deleteOpen = true)} label="Delete all training data" danger chevron={false} />
</Section>

<Section>
	<form method="POST" action="/auth/logout" onsubmit={() => navigator.serviceWorker?.controller?.postMessage('clear-pages')}>
		<button type="submit" class="pressable flex min-h-11 w-full items-center px-4 text-danger">Sign out</button>
	</form>
</Section>

<Sheet bind:open={deleteOpen} title="Delete all training data">
	<p class="t-sub px-1 text-label-2">Deletes every workout, set, routine, exercise and body-weight entry. Your account and friends stay. This can't be undone.</p>
	<input class="field mt-4" placeholder='Type "DELETE" to confirm' bind:value={confirmText} autocomplete="off" />
	<button type="button" class="btn btn-danger btn-block mt-4" disabled={confirmText !== 'DELETE'} onclick={deleteAll}>Delete everything</button>
</Sheet>
