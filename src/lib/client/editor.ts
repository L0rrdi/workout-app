import type { SetKind, SetRow, Side, Visibility, WorkoutFull, WorkoutKind } from '#lib/domain/types.ts';
import type { WorkoutInput } from '#lib/domain/schemas.ts';
import { fromDisplay, toDisplay, type Unit } from '#lib/domain/units.ts';

export type EditorMode = 'live' | 'log' | 'edit';

export interface EditorSet {
	key: string;
	/** display unit; null = empty (falls back to the "previous" value when ticked) */
	weight: number | null;
	reps: number | null;
	kind: SetKind;
	rpe: number | null;
	side: Side | null;
	done: boolean;
}

export interface EditorExercise {
	key: string;
	exercise_id: string | null;
	name: string;
	notes: string;
	sets: EditorSet[];
}

export interface EditorState {
	v: 1;
	title: string;
	kind: WorkoutKind;
	tag: string | null;
	date: string;
	/** epoch ms when a live workout started */
	started_at: number | null;
	duration_min: number | null;
	distance_km: number | null;
	notes: string;
	visibility: Visibility;
	exercises: EditorExercise[];
	template_id: string | null;
}

export const key = () => Math.random().toString(36).slice(2, 10);

export function blankSet(kind: SetKind = 'working'): EditorSet {
	return { key: key(), weight: null, reps: null, kind, rpe: null, side: null, done: false };
}

export function blankState(date: string, visibility: Visibility): EditorState {
	return {
		v: 1,
		title: '',
		kind: 'strength',
		tag: null,
		date,
		started_at: null,
		duration_min: null,
		distance_km: null,
		notes: '',
		visibility,
		exercises: [],
		template_id: null
	};
}

/** Default title from time of day: "Morning workout" etc. */
export function defaultTitle(kind: WorkoutKind, at: Date = new Date()): string {
	const h = at.getHours();
	const part = h < 5 ? 'Night' : h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : h < 21 ? 'Evening' : 'Night';
	const what = kind === 'strength' ? 'Workout' : kind === 'run' ? 'Run' : kind === 'ride' ? 'Ride' : kind === 'walk' ? 'Walk' : kind === 'hike' ? 'Hike' : kind === 'swim' ? 'Swim' : 'Activity';
	return `${part} ${what}`;
}

/**
 * Sets for a newly added exercise: copy the shape of last time (count + kinds),
 * values stay empty so the "previous" column acts as the suggestion.
 */
export function setsFromLast(last: { sets: SetRow[] } | undefined, fallbackCount = 3): EditorSet[] {
	if (!last?.sets.length) return Array.from({ length: fallbackCount }, () => blankSet());
	return last.sets.map((s) => ({ ...blankSet(s.kind), side: s.side }));
}

export function fromWorkout(w: WorkoutFull, unit: Unit): EditorState {
	return {
		v: 1,
		title: w.title,
		kind: w.kind,
		tag: w.tag,
		date: w.date,
		started_at: null,
		duration_min: w.duration_s != null ? Math.round(w.duration_s / 60) : null,
		distance_km: w.distance_m != null ? Math.round(w.distance_m) / 1000 : null,
		notes: w.notes ?? '',
		visibility: w.visibility,
		template_id: null,
		exercises: w.exercises.map((e) => ({
			key: key(),
			exercise_id: e.exercise_id,
			name: e.name,
			notes: e.notes ?? '',
			sets: e.sets.map((s) => ({
				key: key(),
				weight: toDisplay(s.weight_kg, unit),
				reps: s.reps,
				kind: s.kind,
				rpe: s.rpe,
				side: s.side,
				done: true
			}))
		}))
	};
}

/** Fill an empty set from the matching "previous" set. */
export function fillFromPrevious(s: EditorSet, prev: SetRow | undefined, unit: Unit): void {
	if (!prev) return;
	if (s.weight == null && prev.weight_kg != null) s.weight = toDisplay(prev.weight_kg, unit);
	if (s.reps == null && prev.reps != null) s.reps = prev.reps;
}

/** Sets that will be saved: done ones in live mode; ones with reps or weight otherwise. */
export function keptSets(e: EditorExercise, mode: EditorMode): EditorSet[] {
	return e.sets.filter((s) => (mode === 'live' ? s.done : s.reps != null || s.weight != null));
}

export function toInput(st: EditorState, mode: EditorMode, unit: Unit, now: number = Date.now()): WorkoutInput {
	const strength = st.kind === 'strength';
	const liveSeconds = st.started_at ? Math.round((now - st.started_at) / 1000) : null;
	return {
		title: st.title.trim() || defaultTitle(st.kind, st.started_at ? new Date(st.started_at) : new Date()),
		kind: st.kind,
		tag: st.tag,
		date: st.date,
		started_at: st.started_at ? new Date(st.started_at).toISOString() : null,
		duration_s: mode === 'live' && liveSeconds != null ? liveSeconds : st.duration_min != null ? Math.round(st.duration_min * 60) : null,
		distance_m: !strength && st.distance_km != null ? Math.round(st.distance_km * 1000) : null,
		notes: st.notes.trim() || null,
		visibility: st.visibility,
		exercises: strength
			? st.exercises
					.filter((e) => e.name.trim())
					.map((e) => ({
						...(e.exercise_id ? { exercise_id: e.exercise_id } : { name: e.name.trim() }),
						notes: e.notes.trim() || null,
						sets: keptSets(e, mode).map((s) => ({
							reps: s.reps,
							weight_kg: fromDisplay(s.weight, unit),
							kind: s.kind,
							rpe: s.rpe,
							side: s.side
						}))
					}))
					.filter((e) => e.sets.length > 0)
			: []
	};
}

export const KIND_LABEL: Record<SetKind, string> = { warmup: 'W', working: '', drop: 'D', failure: 'F' };
export const KIND_NAME: Record<SetKind, string> = { warmup: 'Warm-up', working: 'Working set', drop: 'Drop set', failure: 'Failure' };
