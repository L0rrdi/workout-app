<script lang="ts">
	import Icon from '#lib/ui/Icon.svelte';
	import Avatar from '#lib/ui/Avatar.svelte';
	import { page } from '$app/state';

	let { data } = $props();
</script>

<svelte:head><title>Connect {data.clientName} · Workout</title></svelte:head>

<div class="pt-safe flex min-h-dvh items-center justify-center px-5">
	<div class="w-full max-w-sm">
		<div class="flex items-center justify-center gap-3">
			<span class="flex h-14 w-14 items-center justify-center rounded-[16px] bg-accent text-white"><Icon name="dumbbell" size={30} stroke={2.2} /></span>
			<Icon name="link" class="text-label-3" />
			<span class="flex h-14 w-14 items-center justify-center rounded-[16px] bg-teal text-white"><Icon name="sparkles" size={30} /></span>
		</div>
		<h1 class="t-title mt-6 text-center">Connect {data.clientName}?</h1>
		<p class="t-sub mt-2 text-center text-label-2">It will be able to read and change your workouts, exercises, routines and body weight.</p>

		<div class="card mt-6 flex items-center gap-3 p-3.5">
			<Avatar name={data.user!.name} picture={data.user!.picture} size={36} />
			<div class="min-w-0">
				<div class="truncate font-medium">{data.user!.name}</div>
				<div class="t-foot truncate text-label-2">{data.user!.email}</div>
			</div>
		</div>
		<p class="t-foot mt-3 px-1 text-label-2">You'll be sent back to <b>{data.redirectHost}</b>. You can disconnect anytime in Settings → Claude.</p>

		<form method="POST" class="mt-6 grid gap-2">
			<!-- keep the authorize query string; SvelteKit reads the action name from the "/approve" param -->
			<button formaction="{page.url.search}&/approve" class="btn btn-primary btn-block" type="submit">Allow</button>
			<button formaction="{page.url.search}&/deny" class="btn btn-gray btn-block" type="submit">Cancel</button>
		</form>
	</div>
</div>
