/** Longest a page waits for Polis to list statements while it loads. */
export const POLIS_LIST_TIMEOUT_MS = 5_000;
/** Longest a participant waits on a lookup or the next statement. */
export const POLIS_READ_TIMEOUT_MS = 10_000;
/** Votes and statements get longer: giving up early asks for a needless retry. */
export const POLIS_WRITE_TIMEOUT_MS = 20_000;

type PolisRequest = RequestInit & { timeoutMs: number };

/**
 * `fetch` for Polis that gives up after `timeoutMs`. Without a limit a Polis
 * that accepts the connection and never answers keeps the page loading forever.
 * Rejects on timeout, the same as a network failure.
 */
export function polisFetch(
	url: string,
	{ timeoutMs, ...init }: PolisRequest,
	fetchFn: typeof fetch = fetch
): Promise<Response> {
	return fetchFn(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
}
