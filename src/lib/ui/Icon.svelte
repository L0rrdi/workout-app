<script lang="ts" module>
	// 24×24 stroked icons (round caps/joins), drawn to sit alongside SF Symbols-style UI.
	const PATHS = {
		feed: 'M4 5h16M4 12h16M4 19h10',
		home: 'M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5',
		list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
		plus: 'M12 5v14M5 12h14',
		chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
		person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0',
		people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 13.5a6.5 6.5 0 0 1 3.5 6.5',
		dumbbell: 'M6.5 6.5v11M3.5 9v6M17.5 6.5v11M20.5 9v6M6.5 12h11',
		flame: 'M12 21c4 0 7-2.7 7-6.6 0-3.8-2.6-5.9-4.2-8.4-.5 2-1.6 3.2-2.9 3.7C12.4 6.8 11 4.3 8.5 3c.4 3.2-3.5 6-3.5 11.2C5 18.3 8 21 12 21Z',
		chevronRight: 'm9 5 7 7-7 7',
		chevronLeft: 'm15 5-7 7 7 7',
		chevronDown: 'm5 9 7 7 7-7',
		x: 'M6 6l12 12M18 6 6 18',
		check: 'm4.5 12.5 5 5 10-11',
		search: 'M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15ZM16 16l5 5',
		trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6',
		edit: 'M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4',
		more: 'M5 12h.01M12 12h.01M19 12h.01',
		heart: 'M12 20s-7.5-4.6-9-9.4C2 7.2 4.3 4.5 7.3 4.5c2 0 3.6 1.2 4.7 2.9 1.1-1.7 2.7-2.9 4.7-2.9 3 0 5.3 2.7 4.3 6.1C19.5 15.4 12 20 12 20Z',
		comment: 'M4 18.5V6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v8a2.5 2.5 0 0 1-2.5 2.5H8.5L4 20.5v-2Z',
		trophy: 'M8 4h8v5a4 4 0 0 1-8 0V4ZM8 6H4.5v1.5A3.5 3.5 0 0 0 8 11M16 6h3.5v1.5A3.5 3.5 0 0 1 16 11M12 13v4M8.5 20h7M10 17h4',
		clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7.5V12l3 2',
		timer: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM12 9v4.5M9.5 2.5h5M19 6.5l1.5-1.5',
		scale: 'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1ZM8.5 9.5a5 5 0 0 1 7 0M12 9.5l1.5-2',
		gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 13.5l1.6 1.2-2 3.4-1.9-.7a7.5 7.5 0 0 1-2.1 1.2L14.7 21h-4l-.3-2.4a7.5 7.5 0 0 1-2.1-1.2l-1.9.7-2-3.4 1.6-1.2a7.6 7.6 0 0 1 0-2.4L4.4 9.9l2-3.4 1.9.7a7.5 7.5 0 0 1 2.1-1.2L10.7 3h4l.3 2.4a7.5 7.5 0 0 1 2.1 1.2l1.9-.7 2 3.4-1.6 1.2a7.6 7.6 0 0 1 0 2.4Z',
		shield: 'M12 3 4.5 6v5.5c0 4.6 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.9 7.5-9.5V6L12 3Z',
		sparkles: 'M10 3.5 11.5 8 16 9.5 11.5 11 10 15.5 8.5 11 4 9.5 8.5 8 10 3.5ZM18 14l.8 2.2L21 17l-2.2.8L18 20l-.8-2.2L15 17l2.2-.8L18 14Z',
		copy: 'M9 9h10v11H9V9ZM5 15V4h10',
		play: 'M7 4.5v15l12-7.5-12-7.5Z',
		stop: 'M6 6h12v12H6z',
		pause: 'M8 5v14M16 5v14',
		grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
		image: 'M4 5h16v14H4V5ZM4 16l4.5-4.5 4 4L15 13l5 5M15.5 9.5h.01',
		lock: 'M6 11h12v9H6v-9ZM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
		globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c2.5 2.5 3.5 5.6 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.6-3.5-9s1-6.5 3.5-9Z',
		upload: 'M12 16V4M7 9l5-5 5 5M5 20h14',
		download: 'M12 4v12M7 11l5 5 5-5M5 20h14',
		calendar: 'M4.5 6h15v14h-15V6ZM4.5 10h15M8.5 3.5v4M15.5 3.5v4',
		bolt: 'M13 3 5 13.5h6L10 21l8-10.5h-6L13 3Z',
		history: 'M3.5 12a8.5 8.5 0 1 0 2.5-6M3.5 4v4h4M12 8v4.5l3 1.5',
		link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
		merge: 'M6 4v4a4 4 0 0 0 4 4h8M18 12l-3-3M18 12l-3 3M6 20v-4a4 4 0 0 1 4-4',
		archive: 'M3.5 5h17v4h-17V5ZM5 9v10h14V9M10 13h4',
		logout: 'M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10',
		run: 'M13.5 5.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM7 21l3-5 3 2v4M10 16l1.5-6.5L15 11l2.5 2.5M8 11.5 11.5 9.5M6 13h2',
		bike: 'M5.5 19a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM18.5 19a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM5.5 15.5l4-7h5l4 7M9.5 8.5 12 15.5h1.5M14.5 8.5l-1-3h-2',
		note: 'M5 4h14v16H5V4ZM8.5 9h7M8.5 13h7M8.5 17h4',
		bell: 'M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15L6 16ZM10 20.5a2 2 0 0 0 4 0'
	} as const;
	export type IconName = keyof typeof PATHS;
	export { PATHS };
</script>

<script lang="ts">
	let {
		name,
		size = 22,
		stroke = 2,
		filled = false,
		class: cls = ''
	}: { name: IconName; size?: number; stroke?: number; filled?: boolean; class?: string } = $props();
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 24 24"
	fill={filled ? 'currentColor' : 'none'}
	stroke="currentColor"
	stroke-width={stroke}
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
	class="shrink-0 {cls}"
>
	<path d={PATHS[name]} />
</svg>
