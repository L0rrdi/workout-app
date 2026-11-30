<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import WorkoutEditor from '#lib/ui/WorkoutEditor.svelte';
	import PageHeader from '#lib/ui/PageHeader.svelte';
	import Section from '#lib/ui/Section.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import { store } from '#lib/client/api.ts';
	import { blankSet, blankState, key, setsFromLast, type EditorMode, type EditorState } from '#lib/client/editor.ts';

	let { data } = $props();

	const unit = $derived(data.user!.unit);
	let ready = $state(false);
	let mode = $state<EditorMode | null>(null);
	let initial = $state<EditorState | null>(null);
	let draftKey = $state<string | null>(null);

	function fresh(): EditorState {
		return blankState(data.today, data.user!.default_visibility);
	}

	function begin(m: EditorMode, st: EditorState) {
		draftKey = m === 'live' ? 'draft:new' : 'draft:log';
		store.set(draftKey, st);
		initial = st;
		mode = m;
	}

	function startEmpty() {
		begin('live', { ...fresh(), started_at: Date.now() });
	}

	function startTemplate(id: string) {
		const t = data.templates.find((x) => x.id === id);
		if (!t) return;
		const st: EditorState = {
			...fresh(),
			title: t.title,
			tag: t.tag,
			started_at: Date.now(),
			template_id: t.id,
			exercises: t.exercises.map((e) => {
				const last = data.last[e.exercise_id];
				const sets = last && last.sets.filter((s) => s.kind !== 'warmup').length === e.target_sets ? setsFromLast(last) : Array.from({ length: e.target_sets }, () => blankSet());
				return { key: key(), exercise_id: e.exercise_id, name: e.name, notes: e.notes ?? '', sets };
			})
		};
		begin('live', st);
	}

	function logPast() {
		begin('log', { ...fresh(), date: data.today });
	}

	onMount(() => {
		const q = page.url.searchParams;
		const live = store.get<EditorState>('draft:new');
		const log = store.get<EditorState>('draft:log');
		if (q.get('template') && !live) startTemplate(q.get('template')!);
		else if (q.get('mode') === 'log') {
			if (log) {
				draftKey = 'draft:log';
				initial = log;
				mode = 'log';
			} else logPast();
		} else if (live) {
			draftKey = 'draft:new';
			initial = live;
			mode = 'live';
		}
		if (q.size) history.replaceState(history.state, '', '/workouts/new');
		ready = true;
	});
</script>

<svelte:head><title>{mode === 'live' ? 'Workout in progress' : mode === 'log' ? 'Log workout' : 'Start'} · Workout</title></svelte:head>

{#if mode && initial}
	<WorkoutEditor
		{mode}
		{initial}
		catalog={data.catalog}
		last={data.last}
		{unit}
		tags={data.tags}
		{draftKey}
		cancelHref="/workouts/new"
		ondiscard={() => {
			mode = null;
			initial = null;
		}}
	/>
{:else if ready}
	<PageHeader title="Start" />

	<div class="mt-5 grid grid-cols-2 gap-3">
		<button type="button" onclick={startEmpty} class="card pressable col-span-2 flex items-center gap-4 p-4 text-left shadow-[var(--shadow)]">
			<span class="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-white"><Icon name="play" size={22} filled stroke={1.5} /></span>
			<span>
				<span class="t-headline block">Start empty workout</span>
				<span class="t-foot text-label-2">Tick sets as you go, with a rest timer</span>
			</span>
		</button>
		<button type="button" onclick={logPast} class="card pressable flex flex-col gap-2 p-4 text-left">
			<Icon name="calendar" class="text-accent" />
			<span class="t-sub font-semibold">Log past workout</span>
		</button>
		<a href="/templates/new" class="card pressable flex flex-col gap-2 p-4 text-left">
			<Icon name="copy" class="text-accent" />
			<span class="t-sub font-semibold">New routine</span>
		</a>
	</div>

	<Section title="Routines">
		{#each data.templates as t (t.id)}
			<div class="flex items-center gap-3 px-4 py-3">
				<a href="/templates/{t.id}" class="min-w-0 flex-1">
					<span class="block truncate font-medium">{t.title}</span>
					<span class="t-foot block truncate text-label-2">{t.exercises.map((e) => e.name).join(', ') || 'No exercises'}</span>
				</a>
				<button type="button" class="btn btn-tinted btn-sm" onclick={() => startTemplate(t.id)}>Start</button>
			</div>
		{:else}
			<p class="t-sub px-4 py-4 text-label-2">Save a workout as a routine to start it in one tap.</p>
		{/each}
	</Section>
{/if}
