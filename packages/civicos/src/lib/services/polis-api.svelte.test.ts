import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import PolisApi from './polis-api.svelte';

const fetchMock = vi.fn<typeof fetch>();

function answer(body: unknown) {
	return new Response(JSON.stringify(body));
}

function requestedPaths() {
	return fetchMock.mock.calls.map(([url]) => new URL(String(url)).pathname);
}

beforeEach(() => {
	fetchMock.mockReset();
	vi.stubGlobal('fetch', fetchMock);
	vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

const newPolis = () => new PolisApi('participant', 'poll', 'en', 'https://polis.test');

it('holds a vote until the participant lookup has finished', async () => {
	let finishLookup!: (response: Response) => void;
	fetchMock.mockReturnValueOnce(new Promise((resolve) => (finishLookup = resolve)));
	fetchMock.mockResolvedValueOnce(answer({ currentPid: 7 }));
	const polis = newPolis();

	const vote = polis.voteOn(1, 'agree');
	await Promise.resolve();
	expect(requestedPaths()).toEqual(['/api/v3/participationInit']);

	finishLookup(answer({ ptpt: { pid: 7 } }));
	expect(await vote).toBe(true);
	expect(requestedPaths()).toEqual(['/api/v3/participationInit', '/api/v3/votes']);
	expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toMatchObject({ pid: 7 });
});

it('holds a statement until the lookup, which concurrent callers share', async () => {
	fetchMock.mockResolvedValueOnce(answer({ ptpt: { pid: 7 } }));
	fetchMock.mockResolvedValueOnce(answer({ tid: 3, currentPid: 7 }));
	const polis = newPolis();

	const [, submitted] = await Promise.all([polis.identify(), polis.submitStatement('Hello')]);

	expect(submitted).toEqual({ tid: 3, pid: 7 });
	expect(requestedPaths()).toEqual(['/api/v3/participationInit', '/api/v3/comments']);
});

it('still votes by xid when Polis would not answer the lookup', async () => {
	fetchMock.mockRejectedValueOnce(new DOMException('timed out', 'TimeoutError'));
	fetchMock.mockResolvedValueOnce(answer({ currentPid: 7 }));

	expect(await newPolis().voteOn(1, 'agree')).toBe(true);
	expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toMatchObject({
		xid: 'participant'
	});
});
