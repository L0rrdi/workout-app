<!-- src/routes/feed/+page.svelte -->
<script lang="ts">
  import { onMount } from 'svelte';

  type FeedExercise = { workout_id: string; name: string; sets: number; reps: number; weight: number | null; unit: string | null };
  type FeedItem = {
    id: string; title: string; date: string; tag: string | null;
    duration_minutes: number | null; user_id: string; user_name: string;
    user_picture: string | null; is_me: boolean; exercises: FeedExercise[];
  };

  let items = $state<FeedItem[]>([]);
  let loading = $state(true);
  let error = $state('');

  onMount(async () => {
    try {
      const res = await fetch('/api/feed');
      if (!res.ok) throw new Error();
      items = await res.json();
    } catch {
      error = 'Could not load the feed.';
    } finally {
      loading = false;
    }
  });

  const fmt = (d: string) =>
    new Date(d + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

  function exerciseSummary(item: FeedItem): string {
    const names = item.exercises.map((e) => e.name).filter(Boolean);
    if (names.length === 0) return '';
    if (names.length <= 3) return names.join(' · ');
    return `${names.slice(0, 3).join(' · ')} +${names.length - 3} more`;
  }
</script>

<svelte:head><title>Feed</title></svelte:head>

<div class="min-h-screen bg-neutral-950 text-white">
  <div class="max-w-2xl mx-auto px-6 py-10 space-y-6">

    <h1 class="text-2xl font-semibold tracking-tight">Feed</h1>

    {#if loading}
      <div class="space-y-4 animate-pulse">
        {#each [1, 2, 3] as i (i)}
          <div class="h-28 rounded-md bg-white/5 border border-white/10"></div>
        {/each}
      </div>

    {:else if error}
      <p class="text-sm text-red-400">{error}</p>

    {:else if items.length === 0}
      <div class="rounded-md bg-white/5 border border-white/10 p-8 text-center space-y-2">
        <p class="text-sm text-white/50">Nothing here yet.</p>
        <p class="text-sm text-white/40">
          <a href="/friends" class="text-white underline hover:text-white/70">Add friends</a>
          and set workouts to <span class="text-white/60">👥 Friends</span> when saving — they'll show up here.
        </p>
      </div>

    {:else}
      <div class="space-y-4">
        {#each items as item (item.id)}
          <div class="rounded-md bg-white/5 border border-white/10">
            <!-- Poster -->
            <div class="flex items-center gap-3 px-4 pt-4">
              {#if item.user_picture}
                <img src={item.user_picture} alt={item.user_name} referrerpolicy="no-referrer" class="w-9 h-9 rounded-full ring-1 ring-white/10" />
              {:else}
                <div class="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center text-sm font-medium text-white/60">{item.user_name[0]}</div>
              {/if}
              <div>
                <p class="text-sm font-medium">{item.is_me ? 'You' : item.user_name}</p>
                <p class="text-xs text-white/40">{fmt(item.date)}</p>
              </div>
              {#if item.tag}
                <span class="ml-auto px-1.5 py-0.5 rounded text-xs font-medium bg-white/10 text-white/60 border border-white/10">{item.tag}</span>
              {/if}
            </div>

            <!-- Workout -->
            <div class="px-4 py-3">
              {#if item.is_me}
                <a href="/workouts/{item.id}" class="text-base font-semibold tracking-tight hover:underline">{item.title}</a>
              {:else}
                <p class="text-base font-semibold tracking-tight">{item.title}</p>
              {/if}
              {#if exerciseSummary(item)}
                <p class="text-sm text-white/50 mt-1">{exerciseSummary(item)}</p>
              {/if}
            </div>

            <!-- Stats strip -->
            <div class="flex gap-6 px-4 py-3 border-t border-white/5 text-sm">
              <div>
                <p class="text-xs text-white/30">Exercises</p>
                <p class="font-medium tabular-nums">{item.exercises.length}</p>
              </div>
              {#if item.duration_minutes}
                <div>
                  <p class="text-xs text-white/30">Duration</p>
                  <p class="font-medium tabular-nums">{item.duration_minutes} min</p>
                </div>
              {/if}
            </div>
          </div>
        {/each}
      </div>
    {/if}

  </div>
</div>
