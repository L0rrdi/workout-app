<script lang="ts">
	import { enhance } from '$app/forms';
	import PageHeader from '#lib/ui/PageHeader.svelte';
	import Section from '#lib/ui/Section.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import { timeAgo } from '#lib/domain/dates.ts';

	let { data } = $props();
</script>

<PageHeader title="Connected apps" large={false} back="/settings" backLabel="Settings" />

<Section footer="Disconnecting signs the app out immediately. Your data isn't affected.">
	{#each data.grants as g (g.id)}
		<div class="flex items-center gap-3 px-4 py-2.5" style="--inset:58px">
			<span class="flex h-[30px] w-[30px] items-center justify-center rounded-[8px] bg-teal text-white"><Icon name="sparkles" size={18} /></span>
			<span class="min-w-0 flex-1">
				<span class="block truncate">{g.client_name}</span>
				<span class="t-foot text-label-2">{g.last_used_at ? `Used ${timeAgo(g.last_used_at)} ago` : `Connected ${timeAgo(g.created_at)} ago`}</span>
			</span>
			<form method="POST" action="?/revoke" use:enhance>
				<input type="hidden" name="id" value={g.id} />
				<button class="btn btn-danger btn-sm" type="submit">Disconnect</button>
			</form>
		</div>
	{:else}
		<p class="t-sub px-4 py-4 text-label-2">Nothing connected yet. Add the connector URL from Settings → Claude.</p>
	{/each}
</Section>
