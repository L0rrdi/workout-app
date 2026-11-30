<script lang="ts">
	import { goto, refreshAll } from '$app/navigation';
	import PageHeader from '#lib/ui/PageHeader.svelte';
	import Section from '#lib/ui/Section.svelte';
	import Row from '#lib/ui/Row.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import Avatar from '#lib/ui/Avatar.svelte';
	import WorkoutRow from '#lib/ui/WorkoutRow.svelte';
	import { api } from '#lib/client/api.ts';
	import { attempt, toast } from '#lib/client/toast.svelte.ts';
	import { fmtDateLong } from '#lib/domain/dates.ts';

	let { data } = $props();
	const u = $derived(data.target);
	const self = $derived(u.id === data.user!.id);
	let deleteOpen = $state(false);
	let confirmText = $state('');

	async function patch(body: Record<string, unknown>, msg: string) {
		if ((await attempt(() => api('PATCH', `/api/admin/users/${u.id}`, body), msg)) !== undefined) await refreshAll();
	}
	async function remove() {
		if ((await attempt(() => api('DELETE', `/api/admin/users/${u.id}`))) !== undefined) {
			toast('User deleted');
			await goto('/admin', { replace: true });
		}
	}
</script>

<PageHeader title={u.name} large={false} back="/admin" backLabel="Admin" />

<div class="mt-3 flex items-center gap-4">
	<Avatar name={u.name} picture={u.picture} size={64} />
	<div class="min-w-0">
		<div class="truncate font-semibold">{u.email}</div>
		<div class="t-foot text-label-2">Joined {fmtDateLong(u.created_at.slice(0, 10))} · {data.activeSessions} active session{data.activeSessions === 1 ? '' : 's'}</div>
		<div class="t-foot text-label-2">{data.totals.workouts} workouts · role {u.role}</div>
	</div>
</div>

<Section title="Actions">
	<Row onclick={() => patch({ role: u.role === 'admin' ? 'user' : 'admin' }, 'Role updated')} label={u.role === 'admin' ? 'Remove admin' : 'Make admin'} chevron={false} />
	<Row onclick={() => patch({ sign_out: true }, 'Signed out everywhere')} label="Sign out of all devices" chevron={false} />
	{#if !self}<Row onclick={() => (deleteOpen = true)} label="Delete user and all data" danger chevron={false} />{/if}
</Section>

<Section title="Workouts · {data.workouts.length}">
	{#each data.workouts as w (w.id)}
		<WorkoutRow {w} unit="kg" />
	{:else}
		<p class="t-sub px-4 py-4 text-label-2">No workouts.</p>
	{/each}
</Section>

<Sheet bind:open={deleteOpen} title="Delete {u.name}?">
	<p class="t-sub px-1 text-label-2">Deletes the account, all workouts, routines, exercises, comments and friendships. This can't be undone.</p>
	<input class="field mt-4" placeholder='Type "DELETE" to confirm' bind:value={confirmText} autocomplete="off" />
	<button type="button" class="btn btn-danger btn-block mt-4" disabled={confirmText !== 'DELETE'} onclick={remove}>Delete user</button>
</Sheet>
