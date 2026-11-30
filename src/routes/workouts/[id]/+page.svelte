<script lang="ts">
	import { goto, refreshAll } from '$app/navigation';
	import PageHeader from '#lib/ui/PageHeader.svelte';
	import Avatar from '#lib/ui/Avatar.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import Social from '#lib/ui/Social.svelte';
	import { api, store } from '#lib/client/api.ts';
	import { blankSet, blankState, key, KIND_LABEL } from '#lib/client/editor.ts';
	import { attempt, toast } from '#lib/client/toast.svelte.ts';
	import { fmtDateLong } from '#lib/domain/dates.ts';
	import { fmtCompact, fmtDistance, fmtDuration, fmtNumber, fmtPace, fmtWeight, round, toDisplay } from '#lib/domain/units.ts';
	import { e1rm, volume } from '#lib/domain/stats.ts';
	import { isCardio, label } from '#lib/domain/types.ts';

	let { data } = $props();

	const w = $derived(data.workout);
	const unit = $derived(data.user!.unit);
	const allSets = $derived(w.exercises.flatMap((e) => e.sets));
	const vol = $derived(volume(allSets));
	const workingSets = $derived(allSets.filter((s) => s.kind !== 'warmup').length);
	const prCount = $derived(Object.keys(data.prs).length);
	// svelte-ignore state_referenced_locally
	let kudos = $state(data.kudos);
	// svelte-ignore state_referenced_locally
	let comments = $state(data.comments);
	let menuOpen = $state(false);

	const PR_LABEL = { weight: 'Heaviest', e1rm: 'Best e1RM', reps: 'Most reps', volume: 'Volume' } as const;

	async function toggleShare() {
		const visibility = w.visibility === 'friends' ? 'private' : 'friends';
		const r = await attempt(() => api('PATCH', `/api/workouts/${w.id}`, { visibility }));
		if (r !== undefined) {
			toast(visibility === 'friends' ? 'Shared with friends' : 'Only you can see this now');
			await refreshAll();
		}
	}

	async function saveRoutine() {
		menuOpen = false;
		const r = await attempt(() => api<{ id: string }>('POST', '/api/templates', { from_workout_id: w.id }));
		if (r) {
			toast('Saved as routine', 'success');
			await goto(`/templates/${r.id}`);
		}
	}

	async function repeat() {
		menuOpen = false;
		if (store.get('draft:new')) {
			toast('Finish or discard the workout in progress first', 'error');
			return;
		}
		store.set('draft:new', {
			...blankState(data.today, w.visibility),
			title: w.title,
			tag: w.tag,
			kind: w.kind,
			started_at: Date.now(),
			exercises: w.exercises.map((e) => ({
				key: key(),
				exercise_id: e.exercise_id,
				name: e.name,
				notes: '',
				sets: e.sets.map((s) => ({ ...blankSet(s.kind), side: s.side }))
			}))
		});
		await goto('/workouts/new');
	}
</script>

<PageHeader title={w.title} large={false} back={data.isOwner ? '/workouts' : '/'} backLabel={data.isOwner ? 'Workouts' : 'Feed'}>
	{#snippet actions()}
		{#if data.isOwner}
			<a href="/workouts/{w.id}/edit" class="btn btn-plain btn-sm">Edit</a>
			<button type="button" class="rounded-full p-1.5 text-accent hover:bg-fill" aria-label="More" onclick={() => (menuOpen = true)}><Icon name="more" size={24} stroke={3} /></button>
		{/if}
	{/snippet}
</PageHeader>

<a href="/u/{data.owner.id}" class="mt-3 flex items-center gap-3">
	<Avatar name={data.owner.name} picture={data.owner.picture} size={40} />
	<span class="min-w-0">
		<span class="block font-semibold">{data.owner.name}</span>
		<span class="t-foot flex items-center gap-1 text-label-2">
			{fmtDateLong(w.date)}
			<Icon name={w.visibility === 'friends' ? 'people' : 'lock'} size={13} />
		</span>
	</span>
</a>

{#if w.notes}<p class="mt-3 whitespace-pre-wrap">{w.notes}</p>{/if}

<div class="card mt-4 grid grid-cols-3 divide-x divide-separator py-3 text-center">
	{#if isCardio(w.kind)}
		<div><div class="t-cap text-label-2">Distance</div><div class="t-title tabular">{w.distance_m ? fmtDistance(w.distance_m) : '—'}</div></div>
		<div><div class="t-cap text-label-2">Time</div><div class="t-title tabular">{fmtDuration(w.duration_s)}</div></div>
		<div><div class="t-cap text-label-2">Pace</div><div class="t-title tabular">{fmtPace(w.duration_s, w.distance_m) || '—'}</div></div>
	{:else}
		<div><div class="t-cap text-label-2">Time</div><div class="t-title tabular">{fmtDuration(w.duration_s)}</div></div>
		<div><div class="t-cap text-label-2">Volume</div><div class="t-title tabular">{fmtCompact(unit === 'lbs' ? vol / 0.45359237 : vol)}<span class="t-sub text-label-2"> {unit}</span></div></div>
		<div><div class="t-cap text-label-2">{prCount ? 'Records' : 'Sets'}</div><div class="t-title tabular {prCount ? 'text-gold' : ''}">{prCount || workingSets}</div></div>
	{/if}
</div>

{#each w.exercises as e (e.id)}
	{@const prs = data.prs[e.id] ?? []}
	<div class="card mt-3 overflow-hidden">
		<div class="flex items-start justify-between gap-2 px-4 pt-3">
			<div class="min-w-0">
				{#if data.isOwner}
					<a href="/exercises/{e.exercise_id}" class="t-headline block truncate text-accent">{e.name}</a>
				{:else}
					<span class="t-headline block truncate">{e.name}</span>
				{/if}
				{#if e.muscle_group}<span class="t-foot text-label-2">{label(e.muscle_group)}</span>{/if}
			</div>
			{#if prs.length}
				<div class="flex flex-wrap justify-end gap-1">
					{#each prs as p (p)}
						<span class="t-cap inline-flex items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--gold)_20%,transparent)] px-2 py-0.5 font-semibold text-[color-mix(in_srgb,var(--gold)_70%,var(--label))]">
							<Icon name="trophy" size={12} stroke={2.4} />{PR_LABEL[p]}
						</span>
					{/each}
				</div>
			{/if}
		</div>
		{#if e.notes}<p class="t-sub px-4 pt-1 text-label-2 italic">{e.notes}</p>{/if}
		<table class="mt-2 mb-2 w-full t-sub tabular">
			<thead class="t-cap text-label-2 uppercase">
				<tr><th class="w-12 py-1 text-center font-semibold">Set</th><th class="py-1 text-left font-semibold">Weight × reps</th><th class="py-1 pr-4 text-right font-semibold">e1RM</th></tr>
			</thead>
			<tbody>
				{#each e.sets as s, i (s.id ?? i)}
					{@const est = e1rm(s.weight_kg, s.reps)}
					<tr class={s.kind === 'warmup' ? 'text-label-2' : ''}>
						<td class="py-1 text-center font-semibold {s.kind === 'warmup' ? 'text-orange' : s.kind === 'drop' ? 'text-purple' : s.kind === 'failure' ? 'text-danger' : 'text-label-2'}">
							{s.kind === 'working' ? e.sets.slice(0, i + 1).filter((x) => x.kind === 'working').length : KIND_LABEL[s.kind]}
						</td>
						<td class="py-1">{s.weight_kg != null ? fmtWeight(s.weight_kg, unit) : 'Bodyweight'} × {s.reps ?? '–'}{s.side ? ` (${s.side})` : ''}</td>
						<td class="py-1 pr-4 text-right text-label-2">{est && s.kind !== 'warmup' ? fmtNumber(round(toDisplay(est, unit) ?? 0, 1)) : ''}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/each}

<Social workoutId={w.id} ownerId={w.user_id} viewerId={data.user!.id} bind:kudos bind:comments />

<Sheet bind:open={menuOpen} title={w.title}>
	<div class="group">
		<button type="button" class="pressable flex min-h-11 w-full items-center gap-3 px-4" onclick={repeat}><Icon name="play" size={20} class="text-accent" /> Do this workout again</button>
		<button type="button" class="pressable flex min-h-11 w-full items-center gap-3 px-4" onclick={saveRoutine}><Icon name="copy" size={20} class="text-accent" /> Save as routine</button>
		<button type="button" class="pressable flex min-h-11 w-full items-center gap-3 px-4" onclick={() => ((menuOpen = false), toggleShare())}>
			<Icon name={w.visibility === 'friends' ? 'lock' : 'people'} size={20} class="text-accent" />
			{w.visibility === 'friends' ? 'Make private' : 'Share with friends'}
		</button>
	</div>
</Sheet>
