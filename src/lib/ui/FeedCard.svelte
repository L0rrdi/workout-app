<script lang="ts">
	import Avatar from './Avatar.svelte';
	import Icon from './Icon.svelte';
	import { api } from '#lib/client/api.ts';
	import { attempt } from '#lib/client/toast.svelte.ts';
	import { relativeDay } from '#lib/domain/dates.ts';
	import { fmtCompact, fmtDistance, fmtDuration, fmtPace, type Unit } from '#lib/domain/units.ts';
	import { isCardio, WORKOUT_KINDS, type PublicUser, type WorkoutSummary } from '#lib/domain/types.ts';

	type Item = WorkoutSummary & { user: PublicUser; kudos_count: number; comment_count: number; kudoed: boolean; is_me: boolean };
	let { item = $bindable(), unit, today }: { item: Item; unit: Unit; today: string } = $props();

	const vol = $derived(unit === 'lbs' ? item.volume_kg / 0.45359237 : item.volume_kg);
	const kindLabel = $derived(WORKOUT_KINDS.find((k) => k.value === item.kind)?.label ?? '');
	let pop = $state(0);

	async function kudos() {
		const r = await attempt(() => api<{ kudoed: boolean; count: number }>('POST', `/api/workouts/${item.id}/kudos`));
		if (!r) return;
		item.kudoed = r.kudoed;
		item.kudos_count = r.count;
		if (r.kudoed) pop++;
	}
</script>

<article class="card overflow-hidden">
	<div class="flex items-center gap-3 px-4 pt-3.5">
		<a href="/u/{item.user.id}"><Avatar name={item.user.name} picture={item.user.picture} size={40} /></a>
		<div class="min-w-0 flex-1">
			<a href="/u/{item.user.id}" class="block truncate font-semibold">{item.user.name}</a>
			<div class="t-foot flex items-center gap-1 text-label-2">
				{relativeDay(item.date, today)} · {kindLabel}
				{#if item.is_me && item.visibility === 'private'}<Icon name="lock" size={12} />{/if}
			</div>
		</div>
	</div>

	<a href="/workouts/{item.id}" class="block px-4 pt-3 pb-3">
		<h3 class="t-title">{item.title}</h3>
		{#if item.notes}<p class="t-sub mt-1 line-clamp-2 text-label-2">{item.notes}</p>{/if}

		<div class="mt-3 flex gap-6">
			{#if isCardio(item.kind)}
				{#if item.distance_m}<div><div class="t-cap text-label-2">Distance</div><div class="t-headline tabular">{fmtDistance(item.distance_m)}</div></div>{/if}
				{#if item.distance_m && item.duration_s}<div><div class="t-cap text-label-2">Pace</div><div class="t-headline tabular">{fmtPace(item.duration_s, item.distance_m)}</div></div>{/if}
				<div><div class="t-cap text-label-2">Time</div><div class="t-headline tabular">{fmtDuration(item.duration_s)}</div></div>
			{:else}
				{#if item.duration_s}<div><div class="t-cap text-label-2">Time</div><div class="t-headline tabular">{fmtDuration(item.duration_s)}</div></div>{/if}
				<div><div class="t-cap text-label-2">Volume</div><div class="t-headline tabular">{fmtCompact(vol)} {unit}</div></div>
				<div><div class="t-cap text-label-2">Sets</div><div class="t-headline tabular">{item.set_count}</div></div>
			{/if}
		</div>

		{#if item.exercise_names.length}
			<ul class="t-sub mt-3 space-y-0.5 text-label-2">
				{#each item.exercise_names.slice(0, 4) as n, i (i)}<li class="truncate">{n}</li>{/each}
				{#if item.exercise_names.length > 4}<li class="text-label-3">+{item.exercise_names.length - 4} more</li>{/if}
			</ul>
		{/if}
	</a>

	<div class="flex items-center gap-1 border-t border-separator px-2 py-1">
		{#if !item.is_me}
			<button type="button" class="t-sub flex items-center gap-1.5 rounded-lg px-2.5 py-2 {item.kudoed ? 'text-accent' : 'text-label-2'}" onclick={kudos} aria-pressed={item.kudoed} aria-label="Kudos">
				{#key pop}<Icon name="heart" size={20} filled={item.kudoed} class={pop ? 'anim-pop' : ''} />{/key}
				{#if item.kudos_count}<span class="tabular">{item.kudos_count}</span>{/if}
			</button>
		{:else}
			<span class="t-sub flex items-center gap-1.5 px-2.5 py-2 text-label-2"><Icon name="heart" size={20} />{item.kudos_count || ''}</span>
		{/if}
		<a href="/workouts/{item.id}#comments" class="t-sub flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-label-2" aria-label="Comments">
			<Icon name="comment" size={20} />{#if item.comment_count}<span class="tabular">{item.comment_count}</span>{/if}
		</a>
	</div>
</article>
