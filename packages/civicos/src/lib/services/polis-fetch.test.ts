import { expect, it, vi } from 'vitest';
import { polisFetch } from './polis-fetch';
import { listStatements } from './polis-statements';

/** A Polis that takes the request and never answers until it is aborted. */
const hangingFetch: typeof fetch = (_url, init) =>
	new Promise((_resolve, reject) => {
		init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
	});

it('gives up on a Polis that never answers', async () => {
	await expect(
		polisFetch('https://polis.test', { timeoutMs: 10 }, hangingFetch)
	).rejects.toMatchObject({ name: 'TimeoutError' });
});

it('lists statements as unavailable when Polis hangs', async () => {
	vi.spyOn(console, 'error').mockImplementation(() => {});
	vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort());
	const abortedFetch: typeof fetch = async (_url, init) => {
		init?.signal?.throwIfAborted();
		return new Response('[]');
	};

	expect(await listStatements(abortedFetch, 'https://polis.test', 'poll')).toBeNull();
	vi.restoreAllMocks();
});
