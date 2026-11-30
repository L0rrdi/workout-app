<script lang="ts">
	import PageHeader from '#lib/ui/PageHeader.svelte';
	import Empty from '#lib/ui/Empty.svelte';
	import Icon from '#lib/ui/Icon.svelte';

	let { data } = $props();
</script>

<PageHeader title="Routines" back="/you" backLabel="You">
	{#snippet actions()}
		<a href="/templates/new" class="rounded-full p-1.5 text-accent hover:bg-fill" aria-label="New routine"><Icon name="plus" size={24} stroke={2.4} /></a>
	{/snippet}
</PageHeader>

{#if data.templates.length === 0}
	<Empty icon="copy" title="No routines yet" text="Build one here, or open a workout and choose “Save as routine”.">
		<a href="/templates/new" class="btn btn-primary">New routine</a>
	</Empty>
{:else}
	<div class="mt-4 space-y-3">
		{#each data.templates as t (t.id)}
			<div class="card p-4">
				<div class="flex items-start justify-between gap-3">
					<a href="/templates/{t.id}" class="min-w-0">
						<span class="t-headline block truncate">{t.title}</span>
						{#if t.tag}<span class="t-foot text-label-2">{t.tag}</span>{/if}
					</a>
					<a href="/workouts/new?template={t.id}" class="btn btn-primary btn-sm shrink-0">Start</a>
				</div>
				<ul class="t-sub mt-2 space-y-0.5 text-label-2">
					{#each t.exercises as e, i (i)}
						<li class="flex justify-between gap-3"><span class="truncate">{e.name}</span><span class="shrink-0 tabular">{e.target_sets} × {e.target_reps ?? '–'}</span></li>
					{/each}
				</ul>
			</div>
		{/each}
	</div>
{/if}
