// Global, minimal toast queue.
type Toast = { id: number; text: string; tone: 'default' | 'error' | 'success' };

let nextId = 1;
export const toasts = $state<Toast[]>([]);

export function toast(text: string, tone: Toast['tone'] = 'default', ms = 2600): void {
	const id = nextId++;
	toasts.push({ id, text, tone });
	setTimeout(() => {
		const i = toasts.findIndex((t) => t.id === id);
		if (i >= 0) toasts.splice(i, 1);
	}, ms);
}

/** Run an async action and toast its error message if it throws. */
export async function attempt<T>(fn: () => Promise<T>, success?: string): Promise<T | undefined> {
	try {
		const r = await fn();
		if (success) toast(success, 'success');
		return r;
	} catch (e) {
		toast(e instanceof Error ? e.message : 'Something went wrong', 'error', 4000);
		return undefined;
	}
}
