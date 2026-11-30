import type { Unit } from './units.ts';

export type Visibility = 'private' | 'friends';
export type Role = 'user' | 'admin';
export type SetKind = 'warmup' | 'working' | 'drop' | 'failure';
export type WorkoutKind = 'strength' | 'run' | 'ride' | 'walk' | 'hike' | 'swim' | 'other';
export type Side = 'L' | 'R';

export const WORKOUT_KINDS: { value: WorkoutKind; label: string; cardio: boolean }[] = [
	{ value: 'strength', label: 'Strength', cardio: false },
	{ value: 'run', label: 'Run', cardio: true },
	{ value: 'ride', label: 'Ride', cardio: true },
	{ value: 'walk', label: 'Walk', cardio: true },
	{ value: 'hike', label: 'Hike', cardio: true },
	{ value: 'swim', label: 'Swim', cardio: true },
	{ value: 'other', label: 'Other', cardio: true }
];

export function isCardio(kind: string): boolean {
	return kind !== 'strength';
}

export const MUSCLE_GROUPS = [
	'chest',
	'back',
	'shoulders',
	'biceps',
	'triceps',
	'forearms',
	'quads',
	'hamstrings',
	'glutes',
	'calves',
	'core',
	'full_body',
	'other'
] as const;
export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

export const EQUIPMENT = [
	'barbell',
	'dumbbell',
	'machine',
	'cable',
	'smith',
	'bodyweight',
	'kettlebell',
	'band',
	'other'
] as const;
export type Equipment = (typeof EQUIPMENT)[number];

export function label(s: string | null | undefined): string {
	if (!s) return '';
	return s.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
}

export interface SessionUser {
	id: string;
	email: string;
	name: string;
	picture: string | null;
	role: Role;
	unit: Unit;
	default_visibility: Visibility;
}

export interface PublicUser {
	id: string;
	name: string;
	picture: string | null;
}

export interface SetRow {
	id?: string;
	reps: number | null;
	weight_kg: number | null;
	kind: SetKind;
	rpe: number | null;
	side: Side | null;
}

export interface WorkoutExerciseFull {
	id: string;
	exercise_id: string;
	name: string;
	muscle_group: string | null;
	equipment: string | null;
	notes: string | null;
	sets: SetRow[];
}

export interface WorkoutFull {
	id: string;
	user_id: string;
	title: string;
	kind: WorkoutKind;
	tag: string | null;
	date: string;
	started_at: string | null;
	duration_s: number | null;
	distance_m: number | null;
	notes: string | null;
	visibility: Visibility;
	source: string;
	created_at: string;
	updated_at: string;
	exercises: WorkoutExerciseFull[];
}

export interface WorkoutSummary {
	id: string;
	user_id: string;
	title: string;
	kind: WorkoutKind;
	tag: string | null;
	date: string;
	duration_s: number | null;
	distance_m: number | null;
	visibility: Visibility;
	notes: string | null;
	exercise_count: number;
	set_count: number;
	volume_kg: number;
	exercise_names: string[];
}

export interface Exercise {
	id: string;
	name: string;
	muscle_group: MuscleGroup | null;
	equipment: Equipment | null;
	unilateral: boolean;
	notes: string | null;
	archived_at: string | null;
}

export interface ExerciseWithStats extends Exercise {
	times: number;
	last_date: string | null;
	best_e1rm: number | null;
	max_weight: number | null;
}

/** One logged session of an exercise. */
export interface HistoryEntry {
	workout_id: string;
	date: string;
	title: string;
	notes: string | null;
	sets: SetRow[];
}

export interface TemplateFull {
	id: string;
	title: string;
	tag: string | null;
	notes: string | null;
	exercises: {
		exercise_id: string;
		name: string;
		target_sets: number;
		target_reps: number | null;
		notes: string | null;
	}[];
}
