<!-- src/routes/friends/+page.svelte -->
<script lang="ts">
  import { onMount } from 'svelte';

  type Person = { id: string; name: string; picture: string | null; friendship_id: string | null };
  type SearchResult = Person & { relation: 'none' | 'requested' | 'incoming' | 'friends' };

  let friends = $state<Person[]>([]);
  let incoming = $state<Person[]>([]);
  let outgoing = $state<Person[]>([]);
  let loading = $state(true);
  let error = $state('');

  let query = $state('');
  let results = $state<SearchResult[]>([]);
  let searching = $state(false);
  let searchTimer: ReturnType<typeof setTimeout> | null = null;

  async function load() {
    try {
      const res = await fetch('/api/friends');
      if (!res.ok) throw new Error();
      const data = await res.json();
      friends = data.friends;
      incoming = data.incoming;
      outgoing = data.outgoing;
    } catch {
      error = 'Could not load friends.';
    } finally {
      loading = false;
    }
  }

  onMount(load);

  function onQueryInput() {
    if (searchTimer) clearTimeout(searchTimer);
    if (query.trim().length < 2) { results = []; return; }
    searchTimer = setTimeout(search, 300);
  }

  async function search() {
    searching = true;
    try {
      const res = await fetch(`/api/users/search?q=${encodeURIComponent(query.trim())}`);
      if (res.ok) results = await res.json();
    } finally {
      searching = false;
    }
  }

  async function sendRequest(p: SearchResult) {
    const res = await fetch('/api/friends', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: p.id })
    });
    if (res.ok) {
      const data = await res.json();
      p.relation = data.status === 'accepted' ? 'friends' : 'requested';
      await load();
    }
  }

  async function accept(friendshipId: string) {
    const res = await fetch('/api/friends', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: friendshipId })
    });
    if (res.ok) await load();
  }

  async function remove(friendshipId: string) {
    const res = await fetch(`/api/friends?id=${friendshipId}`, { method: 'DELETE' });
    if (res.ok) await load();
  }

  let confirmRemoveId = $state<string | null>(null);
</script>

<svelte:head><title>Friends</title></svelte:head>

{#snippet avatar(p: Person, size: string)}
  {#if p.picture}
    <img src={p.picture} alt={p.name} referrerpolicy="no-referrer" class="{size} rounded-full ring-1 ring-white/10 shrink-0" />
  {:else}
    <div class="{size} rounded-full bg-white/10 flex items-center justify-center text-sm font-medium text-white/60 shrink-0">{p.name[0]}</div>
  {/if}
{/snippet}

<div class="min-h-screen bg-neutral-950 text-white">
  <div class="max-w-2xl mx-auto px-6 py-10 space-y-6">

    <h1 class="text-2xl font-semibold tracking-tight">Friends</h1>

    <!-- Search -->
    <div class="space-y-2">
      <input
        type="text" bind:value={query} oninput={onQueryInput}
        placeholder="Search people by name or email…"
        class="w-full rounded-md bg-white/5 border border-white/10 px-3 py-2 text-sm text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-white/20"
      />
      {#if searching}
        <p class="text-xs text-white/30">Searching…</p>
      {:else if results.length > 0}
        <div class="rounded-md bg-white/5 border border-white/10 divide-y divide-white/5">
          {#each results as p (p.id)}
            <div class="flex items-center justify-between px-4 py-3">
              <div class="flex items-center gap-3">
                {@render avatar(p, 'w-9 h-9')}
                <p class="text-sm font-medium">{p.name}</p>
              </div>
              {#if p.relation === 'none'}
                <button
                  onclick={() => sendRequest(p)}
                  class="px-3 py-1.5 bg-white text-neutral-950 rounded text-xs font-medium hover:bg-white/90 active:bg-white/75 focus-visible:outline-none"
                >Add friend</button>
              {:else if p.relation === 'requested'}
                <span class="text-xs text-white/40">Request sent</span>
              {:else if p.relation === 'incoming'}
                <button
                  onclick={() => p.friendship_id && accept(p.friendship_id)}
                  class="px-3 py-1.5 bg-white text-neutral-950 rounded text-xs font-medium hover:bg-white/90 active:bg-white/75 focus-visible:outline-none"
                >Accept request</button>
              {:else}
                <span class="text-xs text-white/40">✓ Friends</span>
              {/if}
            </div>
          {/each}
        </div>
      {:else if query.trim().length >= 2}
        <p class="text-xs text-white/30">No one found for “{query.trim()}”.</p>
      {/if}
    </div>

    {#if loading}
      <div class="h-24 rounded-md bg-white/5 border border-white/10 animate-pulse"></div>
    {:else if error}
      <p class="text-sm text-red-400">{error}</p>
    {:else}

      <!-- Incoming requests -->
      {#if incoming.length > 0}
        <div class="rounded-md bg-white/5 border border-white/10">
          <p class="px-4 py-3 border-b border-white/10 text-xs font-medium text-white/40 uppercase tracking-wide">Friend requests</p>
          <div class="divide-y divide-white/5">
            {#each incoming as p (p.id)}
              <div class="flex items-center justify-between px-4 py-3">
                <div class="flex items-center gap-3">
                  {@render avatar(p, 'w-9 h-9')}
                  <p class="text-sm font-medium">{p.name}</p>
                </div>
                <div class="flex gap-2">
                  <button
                    onclick={() => p.friendship_id && accept(p.friendship_id)}
                    class="px-3 py-1.5 bg-white text-neutral-950 rounded text-xs font-medium hover:bg-white/90 active:bg-white/75 focus-visible:outline-none"
                  >Accept</button>
                  <button
                    onclick={() => p.friendship_id && remove(p.friendship_id)}
                    class="px-3 py-1.5 text-white/40 hover:text-white active:text-white/60 focus-visible:outline-none text-xs rounded"
                  >Decline</button>
                </div>
              </div>
            {/each}
          </div>
        </div>
      {/if}

      <!-- Outgoing requests -->
      {#if outgoing.length > 0}
        <div class="rounded-md bg-white/5 border border-white/10">
          <p class="px-4 py-3 border-b border-white/10 text-xs font-medium text-white/40 uppercase tracking-wide">Sent requests</p>
          <div class="divide-y divide-white/5">
            {#each outgoing as p (p.id)}
              <div class="flex items-center justify-between px-4 py-3">
                <div class="flex items-center gap-3">
                  {@render avatar(p, 'w-9 h-9')}
                  <p class="text-sm font-medium">{p.name}</p>
                </div>
                <button
                  onclick={() => p.friendship_id && remove(p.friendship_id)}
                  class="px-3 py-1.5 text-white/40 hover:text-white active:text-white/60 focus-visible:outline-none text-xs rounded"
                >Cancel</button>
              </div>
            {/each}
          </div>
        </div>
      {/if}

      <!-- Friends list -->
      <div class="rounded-md bg-white/5 border border-white/10">
        <p class="px-4 py-3 border-b border-white/10 text-xs font-medium text-white/40 uppercase tracking-wide">
          {friends.length} friend{friends.length !== 1 ? 's' : ''}
        </p>
        {#if friends.length === 0}
          <p class="px-4 py-6 text-sm text-white/40 text-center">No friends yet — search for people above.</p>
        {:else}
          <div class="divide-y divide-white/5">
            {#each friends as p (p.id)}
              <div class="flex items-center justify-between px-4 py-3">
                <div class="flex items-center gap-3">
                  {@render avatar(p, 'w-9 h-9')}
                  <p class="text-sm font-medium">{p.name}</p>
                </div>
                {#if confirmRemoveId === p.friendship_id}
                  <div class="flex gap-2">
                    <button
                      onclick={() => { if (p.friendship_id) remove(p.friendship_id); confirmRemoveId = null; }}
                      class="px-3 py-1.5 bg-red-500/15 border border-red-500/25 text-red-400 rounded text-xs font-medium hover:bg-red-500/25 active:bg-red-500/10 focus-visible:outline-none"
                    >Confirm</button>
                    <button
                      onclick={() => confirmRemoveId = null}
                      class="px-2 py-1.5 text-white/40 hover:text-white text-xs focus-visible:outline-none rounded"
                    >Cancel</button>
                  </div>
                {:else}
                  <button
                    onclick={() => confirmRemoveId = p.friendship_id}
                    class="px-2 py-1.5 text-white/30 hover:text-red-400 active:text-red-500 focus-visible:outline-none text-xs rounded"
                  >Remove</button>
                {/if}
              </div>
            {/each}
          </div>
        {/if}
      </div>

    {/if}
  </div>
</div>
