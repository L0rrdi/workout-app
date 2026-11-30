<script lang="ts">
	import Avatar from './Avatar.svelte';
	import Icon from './Icon.svelte';
	import { api } from '#lib/client/api.ts';
	import { attempt } from '#lib/client/toast.svelte.ts';
	import { timeAgo } from '#lib/domain/dates.ts';
	import type { PublicUser } from '#lib/domain/types.ts';

	type Comment = { id: string; body: string; created_at: string; user: PublicUser };

	let {
		workoutId,
		ownerId,
		viewerId,
		kudos = $bindable(),
		comments = $bindable()
	}: { workoutId: string; ownerId: string; viewerId: string; kudos: PublicUser[]; comments: Comment[] } = $props();

	const isOwner = $derived(ownerId === viewerId);
	const kudoed = $derived(kudos.some((k) => k.id === viewerId));
	let body = $state('');
	let sending = $state(false);
	let pop = $state(0);

	async function toggleKudos() {
		const r = await attempt(() => api<{ kudoed: boolean }>('POST', `/api/workouts/${workoutId}/kudos`));
		if (!r) return;
		if (r.kudoed) pop++;
		kudos = (await api<PublicUser[]>('GET', `/api/workouts/${workoutId}/kudos`)) ?? kudos;
	}

	async function send(e: SubmitEvent) {
		e.preventDefault();
		if (!body.trim()) return;
		sending = true;
		const r = await attempt(() => api<Comment[]>('POST', `/api/workouts/${workoutId}/comments`, { body }));
		sending = false;
		if (r) {
			comments = r;
			body = '';
		}
	}

	async function remove(id: string) {
		const r = await attempt(() => api('DELETE', `/api/comments/${id}`));
		if (r !== undefined) comments = comments.filter((c) => c.id !== id);
	}
</script>

<div class="card mt-4 scroll-mt-4 p-4" id="comments">
	<div class="flex items-center gap-3">
		{#if !isOwner}
			<button
				type="button"
				onclick={toggleKudos}
				aria-pressed={kudoed}
				class="btn btn-sm {kudoed ? 'btn-primary' : 'btn-gray'}"
			>
				{#key pop}<Icon name="heart" size={18} filled={kudoed} class={pop ? 'anim-pop' : ''} />{/key}
				{kudoed ? 'Kudos given' : 'Give kudos'}
			</button>
		{/if}
		{#if kudos.length}
			<div class="flex items-center">
				<div class="flex -space-x-2">
					{#each kudos.slice(0, 5) as k (k.id)}<span class="rounded-full ring-2 ring-[var(--surface)]"><Avatar name={k.name} picture={k.picture} size={26} /></span>{/each}
				</div>
				<span class="t-foot ml-2 text-label-2">{kudos.length} {kudos.length === 1 ? 'kudo' : 'kudos'}</span>
			</div>
		{:else if isOwner}
			<span class="t-foot text-label-2">No kudos yet</span>
		{/if}
	</div>

	{#if comments.length}
		<div class="mt-4 space-y-3">
			{#each comments as c (c.id)}
				<div class="flex gap-2.5">
					<a href="/u/{c.user.id}"><Avatar name={c.user.name} picture={c.user.picture} size={30} /></a>
					<div class="min-w-0 flex-1">
						<div class="rounded-2xl bg-surface-2 px-3 py-2">
							<a href="/u/{c.user.id}" class="t-foot font-semibold">{c.user.name}</a>
							<p class="t-sub break-words whitespace-pre-wrap">{c.body}</p>
						</div>
						<div class="t-cap mt-0.5 flex gap-3 px-3 text-label-2">
							<span>{timeAgo(c.created_at)}</span>
							{#if c.user.id === viewerId || isOwner}<button type="button" onclick={() => remove(c.id)}>Delete</button>{/if}
						</div>
					</div>
				</div>
			{/each}
		</div>
	{/if}

	<form class="mt-4 flex items-end gap-2" onsubmit={send}>
		<textarea
			class="field t-sub min-h-10 flex-1 resize-none rounded-[20px] py-2"
			rows="1"
			placeholder="Add a comment"
			bind:value={body}
			maxlength="1000"
			aria-label="Comment"
		></textarea>
		<button type="submit" class="btn btn-primary btn-sm h-10 w-10 rounded-full p-0" disabled={sending || !body.trim()} aria-label="Send">
			<Icon name="chevronLeft" size={20} stroke={2.6} class="rotate-90" />
		</button>
	</form>
</div>
