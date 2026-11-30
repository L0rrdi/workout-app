<script lang="ts">
	import { page } from '$app/state';
	import Empty from '#lib/ui/Empty.svelte';
</script>

<svelte:head><title>{page.status} · Workout</title></svelte:head>

<div class="pt-16">
	<Empty icon="bolt" title={page.status === 404 ? 'Not found' : 'Something went wrong'} text={page.error?.message ?? ''}>
		<a href="/" class="btn btn-tinted">Go home</a>
	</Empty>
</div>
