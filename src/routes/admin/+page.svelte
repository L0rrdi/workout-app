<script lang="ts">
	import PageHeader from '#lib/ui/PageHeader.svelte';
	import Section from '#lib/ui/Section.svelte';
	import Avatar from '#lib/ui/Avatar.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import { fmtDate } from '#lib/domain/dates.ts';

	let { data } = $props();
</script>

<PageHeader title="Admin" back="/you" backLabel="You" />

<div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
	{#each [['Users', data.counts.users], ['Active 30d', data.counts.active_30d], ['Workouts', data.counts.workouts], ['Sets', data.counts.sets]] as [l, v] (l)}
		<div class="card p-3.5"><div class="t-foot text-label-2">{l}</div><div class="t-title">{v}</div></div>
	{/each}
</div>

<Section title="Users">
	{#each data.users as u (u.id)}
		<a href="/admin/users/{u.id}" class="pressable flex items-center gap-3 px-4 py-2.5" style="--inset:64px">
			<Avatar name={u.name} picture={u.picture} size={36} />
			<span class="min-w-0 flex-1">
				<span class="flex items-center gap-1.5 truncate font-medium">{u.name}{#if u.role === 'admin'}<Icon name="shield" size={14} class="text-accent" />{/if}</span>
				<span class="t-foot block truncate text-label-2">{u.email}</span>
			</span>
			<span class="t-foot text-right text-label-2">
				<span class="block tabular">{u.workouts} workouts</span>
				<span class="block">{u.last_date ? fmtDate(u.last_date, data.today) : 'never'}</span>
			</span>
			<Icon name="chevronRight" size={16} stroke={2.6} class="text-label-3" />
		</a>
	{/each}
</Section>

<Section title="Recent workouts">
	{#each data.recent as w (w.id)}
		<a href="/workouts/{w.id}" class="pressable flex items-center gap-3 px-4 py-2.5" style="--inset:58px">
			<Avatar name={w.user_name} picture={w.user_picture} size={30} />
			<span class="min-w-0 flex-1 truncate">{w.title}</span>
			<span class="t-foot text-label-2">{fmtDate(w.date, data.today)}</span>
		</a>
	{/each}
</Section>

<Section title="Most logged exercises">
	{#each data.topExercises as e (e.name)}
		<div class="flex min-h-11 items-center justify-between px-4"><span class="truncate">{e.name}</span><span class="text-label-2 tabular">{e.n}</span></div>
	{/each}
</Section>
