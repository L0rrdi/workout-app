import { describe, expect, it } from 'vitest';
import { e1rm, best, prsFor, topSet, volume } from '../../src/lib/domain/stats.ts';
import { fromDisplay, parseDecimal, toDisplay, fmtClock, fmtDuration, fmtPace } from '../../src/lib/domain/units.ts';
import { addDays, diffDays, relativeDay, today, weekStart, weekStreak, isDate } from '../../src/lib/domain/dates.ts';
import { workoutInput } from '../../src/lib/domain/schemas.ts';

describe('units', () => {
	it('parses decimals with comma or dot', () => {
		expect(parseDecimal('22,5')).toBe(22.5);
		expect(parseDecimal('1.25')).toBe(1.25);
		expect(parseDecimal(' 100 ')).toBe(100);
		expect(parseDecimal('')).toBeNull();
		expect(parseDecimal('abc')).toBeNull();
		expect(parseDecimal('1e3')).toBeNull();
	});
	it('round-trips lbs through kg storage', () => {
		const kg = fromDisplay(225, 'lbs')!;
		expect(toDisplay(kg, 'lbs')).toBe(225);
		expect(toDisplay(fromDisplay(22.25, 'kg'), 'kg')).toBe(22.25);
		expect(toDisplay(null, 'kg')).toBeNull();
	});
	it('formats durations and pace', () => {
		expect(fmtDuration(3900)).toBe('1h 05m');
		expect(fmtDuration(2520)).toBe('42m');
		expect(fmtClock(65)).toBe('1:05');
		expect(fmtClock(3725)).toBe('1:02:05');
		expect(fmtPace(1500, 5000)).toBe('5:00 /km');
	});
});

describe('dates', () => {
	it('computes Monday week starts', () => {
		expect(weekStart('2026-11-30')).toBe('2026-11-30'); // Monday
		expect(weekStart('2026-12-06')).toBe('2026-11-30'); // Sunday
		expect(weekStart('2026-11-29')).toBe('2026-11-23');
	});
	it('adds days across DST and months', () => {
		expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
		expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
		expect(diffDays('2026-11-30', '2026-11-01')).toBe(29);
	});
	it('uses the given timezone for today', () => {
		const t = Date.parse('2026-11-30T23:30:00Z');
		expect(today('Europe/Oslo', t)).toBe('2026-12-01');
		expect(today('America/New_York', t)).toBe('2026-11-30');
		expect(today('Not/AZone', t)).toBe('2026-12-01');
	});
	it('relative days', () => {
		expect(relativeDay('2026-11-30', '2026-11-30')).toBe('Today');
		expect(relativeDay('2026-11-29', '2026-11-30')).toBe('Yesterday');
		expect(relativeDay('2026-11-27', '2026-11-30')).toBe('3 days ago');
	});
	it('counts week streaks, tolerating an empty current week', () => {
		const dates = ['2026-11-24', '2026-11-17', '2026-11-10', '2026-10-20'];
		expect(weekStreak(dates, '2026-11-30')).toBe(3);
		expect(weekStreak(['2026-11-30', ...dates], '2026-11-30')).toBe(4);
		expect(weekStreak(['2026-11-10'], '2026-11-30')).toBe(0);
	});
	it('validates dates', () => {
		expect(isDate('2026-02-28')).toBe(true);
		expect(isDate('2026-13-01')).toBe(false);
		expect(isDate('26-1-1')).toBe(false);
	});
});

describe('stats', () => {
	const s = (reps: number | null, weight_kg: number | null, kind = 'working') => ({ reps, weight_kg, kind });

	it('e1rm uses Epley within 1–12 reps', () => {
		expect(e1rm(100, 1)).toBe(100);
		expect(e1rm(100, 10)).toBeCloseTo(133.33, 1);
		expect(e1rm(100, 15)).toBeNull();
		expect(e1rm(null, 5)).toBeNull();
	});
	it('volume ignores warm-ups and bodyweight', () => {
		expect(volume([s(10, 50), s(5, 20, 'warmup'), s(10, null)])).toBe(500);
	});
	it('best picks maxima', () => {
		const b = best([s(5, 100), s(10, 80), s(12, null)]);
		expect(b.maxWeight).toBe(100);
		expect(b.maxReps).toBe(12);
		expect(b.bestE1rm).toBeCloseTo(116.67, 1);
	});
	it('detects PRs against history, not on first log', () => {
		expect(prsFor([s(5, 100)], [])).toEqual([]);
		expect(prsFor([s(5, 105)], [s(5, 100)])).toEqual(['weight', 'e1rm']);
		expect(prsFor([s(8, 100)], [s(5, 100)])).toEqual(['e1rm']);
		expect(prsFor([s(15, null)], [s(12, null)])).toEqual(['reps']);
		expect(prsFor([s(5, 90)], [s(5, 100)])).toEqual([]);
	});
	it('top set is highest e1rm', () => {
		const sets = [s(10, 80), s(3, 100), s(8, 60, 'warmup')];
		expect(topSet(sets)).toBe(sets[1]);
	});
});

describe('schemas', () => {
	it('fills defaults and rejects bad dates', () => {
		const w = workoutInput.parse({ title: 'Push', date: '2026-11-30', exercises: [{ name: 'Bench', sets: [{ reps: 5, weight_kg: 100 }] }] });
		expect(w.visibility).toBe('private');
		expect(w.exercises[0].sets[0].kind).toBe('working');
		expect(workoutInput.safeParse({ title: 'x', date: '2026-02-30' }).success).toBe(false);
		expect(workoutInput.safeParse({ title: 'x', date: '2026-11-30', exercises: [{ sets: [] }] }).success).toBe(false);
	});
});
