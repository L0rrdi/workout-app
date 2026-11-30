import { env } from 'cloudflare:workers';
import { error } from '@sveltejs/kit';
import type { ZodType } from 'zod';
import { issueText } from '#lib/domain/schemas.ts';

export type DB = D1Database;

export function getDb(): DB {
	return env.DB;
}

export const uuid = () => crypto.randomUUID();

export async function all<T>(db: DB, sql: string, ...params: unknown[]): Promise<T[]> {
	const r = await db
		.prepare(sql)
		.bind(...params)
		.all<T>();
	return r.results;
}

export async function first<T>(db: DB, sql: string, ...params: unknown[]): Promise<T | null> {
	return db
		.prepare(sql)
		.bind(...params)
		.first<T>();
}

export async function run(db: DB, sql: string, ...params: unknown[]): Promise<number> {
	const r = await db
		.prepare(sql)
		.bind(...params)
		.run();
	return r.meta.changes ?? 0;
}

export function stmt(db: DB, sql: string, ...params: unknown[]): D1PreparedStatement {
	return db.prepare(sql).bind(...params);
}

/** "?,?,?" for an IN clause. D1 allows at most 100 bound parameters per statement. */
export function marks(n: number): string {
	return Array.from({ length: n }, () => '?').join(',');
}

export function chunks<T>(arr: T[], size = 90): T[][] {
	const out: T[][] = [];
	for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
	return out;
}

/** Run a batch in slices (D1 batches are transactional per call). */
export async function batch(db: DB, statements: D1PreparedStatement[]): Promise<void> {
	if (statements.length) await db.batch(statements);
}

/** Parse a request/tool body with a zod schema or throw a 400. */
export function parse<T>(schema: ZodType<T>, body: unknown): T {
	const r = schema.safeParse(body);
	if (!r.success) error(400, issueText(r.error));
	return r.data;
}

export async function readJson(request: Request): Promise<unknown> {
	try {
		return await request.json();
	} catch {
		error(400, 'Body must be JSON');
	}
}
