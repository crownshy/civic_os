import { afterEach, expect, it, vi } from 'vitest';
import { MixedFeed } from './mixed-feed.svelte';

afterEach(() => vi.unstubAllGlobals());

const poll = (polisId: string) => ({
	stepId: polisId,
	polisId,
	polisUrl: 'https://polis.test',
	question: polisId,
	description: ''
});

it('creates the participant through one poll before asking the others', async () => {
	const requested: string[] = [];
	let finishFirstLookup!: () => void;
	const firstLookup = new Promise<void>((resolve) => (finishFirstLookup = resolve));
	vi.stubGlobal('fetch', async (input: string) => {
		const url = new URL(input);
		const polisId = url.searchParams.get('conversation_id');
		requested.push(`${polisId} ${url.pathname.split('/').at(-1)}`);
		if (!url.pathname.endsWith('participationInit')) {
			return new Response(JSON.stringify({ txt: 'A statement', tid: 1, remaining: 1, total: 1 }));
		}
		if (polisId === 'first') await firstLookup;
		return new Response(JSON.stringify({ ptpt: { pid: 1 } }));
	});

	const feed = new MixedFeed([poll('first'), poll('second'), poll('third')], 'participant');
	const started = feed.start();
	await Promise.resolve();
	expect(requested).toEqual(['first participationInit']);

	finishFirstLookup();
	await started;
	expect(requested.filter((request) => request === 'first participationInit')).toHaveLength(1);
	expect(requested).toContain('second participationInit');
	expect(requested).toContain('third participationInit');
	expect(feed.current?.statement.txt).toBe('A statement');
});
