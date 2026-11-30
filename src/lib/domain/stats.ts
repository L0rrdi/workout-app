import type { SetKind } from './types.ts';

export interface SetLike {
	reps: number | null;
	weight_kg: number | null;
	kind?: SetKind | string;
}

/** Sets that count toward volume/PRs (warm-ups excluded). */
export function isCounted(s: SetLike): boolean {
	return s.kind !== 'warmup' && s.reps != null && s.reps > 0;
}

/**
 * Estimated one-rep max (Epley). Only meaningful for weighted sets of 1–12 reps;
 * returns null otherwise.
 */
export function e1rm(weightKg: number | null, reps: number | null): number | null {
	if (weightKg == null || weightKg <= 0 || reps == null || reps < 1 || reps > 12) return null;
	if (reps === 1) return weightKg;
	return weightKg * (1 + reps / 30);
}

export function setVolume(s: SetLike): number {
	return isCounted(s) && s.weight_kg != null ? s.weight_kg * (s.reps ?? 0) : 0;
}

export function volume(sets: SetLike[]): number {
	return sets.reduce((sum, s) => sum + setVolume(s), 0);
}

export interface Best {
	/** Heaviest weight lifted for ≥1 rep. */
	maxWeight: number | null;
	/** Best estimated 1RM across sets. */
	bestE1rm: number | null;
	/** Most reps in a single set (any weight, incl. bodyweight). */
	maxReps: number | null;
	/** Highest single-set volume. */
	bestSetVolume: number | null;
}

export function best(sets: SetLike[]): Best {
	const b: Best = { maxWeight: null, bestE1rm: null, maxReps: null, bestSetVolume: null };
	for (const s of sets) {
		if (!isCounted(s)) continue;
		if (s.weight_kg != null && (b.maxWeight == null || s.weight_kg > b.maxWeight)) b.maxWeight = s.weight_kg;
		const e = e1rm(s.weight_kg, s.reps);
		if (e != null && (b.bestE1rm == null || e > b.bestE1rm)) b.bestE1rm = e;
		if (s.reps != null && (b.maxReps == null || s.reps > b.maxReps)) b.maxReps = s.reps;
		const v = setVolume(s);
		if (v > 0 && (b.bestSetVolume == null || v > b.bestSetVolume)) b.bestSetVolume = v;
	}
	return b;
}

export type PrKind = 'weight' | 'e1rm' | 'reps' | 'volume';

/**
 * Which records a session beat, compared with all earlier history for the same exercise.
 * The first time an exercise is logged doesn't count as a PR.
 * `reps` only counts for bodyweight work (no weighted sets), where it's the main metric.
 */
export function prsFor(session: SetLike[], history: SetLike[]): PrKind[] {
	if (!history.some(isCounted)) return [];
	const now = best(session);
	const before = best(history);
	const out: PrKind[] = [];
	if (now.maxWeight != null && before.maxWeight != null && now.maxWeight > before.maxWeight) out.push('weight');
	if (now.bestE1rm != null && (before.bestE1rm == null || now.bestE1rm > before.bestE1rm + 1e-9)) out.push('e1rm');
	const bodyweightOnly = !session.some((s) => s.weight_kg != null) && !history.some((s) => s.weight_kg != null);
	if (bodyweightOnly && now.maxReps != null && before.maxReps != null && now.maxReps > before.maxReps) out.push('reps');
	return out;
}

/** The set to show as "top set": highest e1RM, else heaviest, else most reps. */
export function topSet<T extends SetLike>(sets: T[]): T | null {
	let top: T | null = null;
	let topScore = -1;
	for (const s of sets) {
		if (!isCounted(s)) continue;
		const score = e1rm(s.weight_kg, s.reps) ?? (s.weight_kg ?? 0) * 1000 + (s.reps ?? 0) / 1000;
		if (score > topScore) {
			top = s;
			topScore = score;
		}
	}
	return top;
}
