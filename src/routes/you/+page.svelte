<script lang="ts">
	import PageHeader from '#lib/ui/PageHeader.svelte';
	import ProfileHeader from '#lib/ui/ProfileHeader.svelte';
	import Section from '#lib/ui/Section.svelte';
	import Row from '#lib/ui/Row.svelte';
	import WorkoutRow from '#lib/ui/WorkoutRow.svelte';

	let { data } = $props();
	const user = $derived(data.user!);
</script>

<PageHeader title="You" large={false}>
	{#snippet actions()}<a href="/settings" class="btn btn-plain btn-sm">Settings</a>{/snippet}
</PageHeader>

<ProfileHeader name={user.name} picture={user.picture} bio={data.bio} totals={data.totals} streak={data.streak} activity={data.activity} today={data.today} unit={user.unit} />

<Section>
	<Row href="/friends" icon="people" iconBg="var(--blue)" label="Friends" value={data.pendingRequests ? `${data.pendingRequests} new` : String(data.friendCount)} />
	<Row href="/exercises" icon="dumbbell" iconBg="var(--orange)" label="Exercises" />
	<Row href="/templates" icon="copy" iconBg="var(--purple)" label="Routines" />
	<Row href="/progress" icon="chart" iconBg="var(--green)" label="Progress" />
	<Row href="/settings#claude" icon="sparkles" iconBg="var(--teal)" label="Connect Claude" />
	<Row href="/import" icon="upload" iconBg="var(--label-2)" label="Import" />
	{#if user.role === 'admin'}<Row href="/admin" icon="shield" iconBg="var(--danger)" label="Admin" />{/if}
</Section>

<Section title="Recent">
	{#snippet action()}<a href="/workouts" class="t-foot text-accent">See all</a>{/snippet}
	{#each data.recent as w (w.id)}
		<WorkoutRow {w} unit={user.unit} />
	{:else}
		<p class="t-sub px-4 py-4 text-label-2">No workouts yet.</p>
	{/each}
</Section>
