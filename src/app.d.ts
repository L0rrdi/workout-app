// See https://svelte.dev/docs/kit/types#app.d.ts

// Minimal Cloudflare D1 typings so lib files can reference D1Database
// without importing @cloudflare/workers-types everywhere.
declare global {
	interface D1Database {
		prepare(query: string): D1PreparedStatement;
		batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
		exec(query: string): Promise<D1ExecResult>;
	}
	interface D1PreparedStatement {
		bind(...values: unknown[]): D1PreparedStatement;
		first<T = unknown>(colName?: string): Promise<T | null>;
		run<T = unknown>(): Promise<D1Result<T>>;
		all<T = unknown>(): Promise<D1Result<T>>;
		raw<T = unknown[]>(): Promise<T[]>;
	}
	interface D1Result<T = unknown> {
		results: T[];
		success: boolean;
		meta: Record<string, unknown>;
	}
	interface D1ExecResult {
		count: number;
		duration: number;
	}

	namespace App {
		interface Platform {
			env: {
				DB: D1Database;
				ADMIN_EMAIL: string;
				GOOGLE_CLIENT_ID: string;
				GOOGLE_CLIENT_SECRET: string;
			};
			context: ExecutionContext;
			caches: CacheStorage & { default: Cache };
		}
	}
}
export {};
