<!-- src/lib/components/Heatmap.svelte -->
<!-- GitHub-style workout heatmap. Pass workout dates (YYYY-MM-DD) and a month range. -->
<script lang="ts">
  import { SvelteMap } from 'svelte/reactivity';

  let { dates, months = 6 }: { dates: string[]; months?: number } = $props();

  const DAY_MS = 86400000;
  const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function toKey(ts: number): string {
    const d = new Date(ts);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  // Workouts per day
  const counts = $derived(() => {
    const map = new SvelteMap<string, number>();
    for (const d of dates) {
      const key = d.slice(0, 10);
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  });

  type Cell = { key: string; count: number; future: boolean };

  // Columns of 7 days (Mon–Sun), from ~`months` back through today
  const grid = $derived(() => {
    const now = new Date();
    const endTs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startDate = new Date(now.getFullYear(), now.getMonth() - months, now.getDate());
    // Align to Monday
    const mondayOffset = (startDate.getDay() + 6) % 7;
    let ts = startDate.getTime() - mondayOffset * DAY_MS;

    const weeks: Cell[][] = [];
    const monthLabels: { index: number; label: string }[] = [];
    let lastMonth = -1;

    while (ts <= endTs) {
      const week: Cell[] = [];
      const firstDayMonth = new Date(ts).getMonth();
      if (firstDayMonth !== lastMonth) {
        monthLabels.push({ index: weeks.length, label: MONTH_NAMES[firstDayMonth] });
        lastMonth = firstDayMonth;
      }
      for (let i = 0; i < 7; i++) {
        week.push({ key: toKey(ts), count: counts().get(toKey(ts)) ?? 0, future: ts > endTs });
        ts += DAY_MS;
      }
      weeks.push(week);
    }
    return { weeks, monthLabels };
  });

  function cellClass(c: Cell): string {
    if (c.future) return 'bg-transparent';
    if (c.count === 0) return 'bg-white/[0.06]';
    if (c.count === 1) return 'bg-white/25';
    if (c.count === 2) return 'bg-white/50';
    return 'bg-white/85';
  }

  function cellTitle(c: Cell): string {
    if (c.count === 0) return `${c.key} · rest day`;
    return `${c.key} · ${c.count} workout${c.count > 1 ? 's' : ''}`;
  }
</script>

<div class="overflow-x-auto">
  <div class="inline-block min-w-full">
    <!-- Month labels -->
    <div class="relative h-4 mb-1">
      {#each grid().monthLabels as m (m.index + m.label)}
        <span class="absolute text-[10px] text-white/30" style="left: {m.index * 13}px">{m.label}</span>
      {/each}
    </div>
    <!-- Grid: one column per week -->
    <div class="flex gap-[3px]">
      {#each grid().weeks as week, wi (wi)}
        <div class="flex flex-col gap-[3px]">
          {#each week as cell (cell.key)}
            <div class="w-2.5 h-2.5 rounded-[2px] {cellClass(cell)}" title={cellTitle(cell)}></div>
          {/each}
        </div>
      {/each}
    </div>
    <!-- Legend -->
    <div class="flex items-center gap-1.5 mt-2 justify-end">
      <span class="text-[10px] text-white/30">Less</span>
      <div class="w-2.5 h-2.5 rounded-[2px] bg-white/[0.06]"></div>
      <div class="w-2.5 h-2.5 rounded-[2px] bg-white/25"></div>
      <div class="w-2.5 h-2.5 rounded-[2px] bg-white/50"></div>
      <div class="w-2.5 h-2.5 rounded-[2px] bg-white/85"></div>
      <span class="text-[10px] text-white/30">More</span>
    </div>
  </div>
</div>
