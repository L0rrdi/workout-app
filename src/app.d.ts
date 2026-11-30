import type { SessionUser } from '#lib/domain/types.ts';

declare global {
	namespace App {
		interface Locals {
			db: D1Database;
			user: SessionUser | null;
			/** IANA timezone from the `tz` cookie (set by the client), used for "today". */
			tz: string;
		}
	}
}

export {};
