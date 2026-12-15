import { POLIS_VOTE_VALUES, type PolisVote } from './polis-api.svelte';
import { POLIS_LIST_TIMEOUT_MS, POLIS_READ_TIMEOUT_MS, polisFetch } from './polis-fetch';

/** One statement in a poll, as the question page lists it. */
export interface ListedStatement {
	tid: number;
	text: string;
	/** Written by the Host as a seed, not by a participant. */
	isSeed: boolean;
}

type Fetch = typeof fetch;

/**
 * Every statement in one Polis conversation that moderation has not rejected.
 *
 * Polis is third-party, so this is a raw fetch on purpose (see `polis-api`).
 * Resolves to null, not an empty list, when Polis would not answer, so the page
 * can tell "nobody has answered yet" apart from "could not load".
 */
export async function listStatements(
	fetchFn: Fetch,
	baseUrl: string,
	polisId: string
): Promise<ListedStatement[] | null> {
	try {
		const response = await polisFetch(
			`${baseUrl}/api/v3/comments?conversation_id=${encodeURIComponent(polisId)}&moderation=true&include_social=false`,
			{ timeoutMs: POLIS_LIST_TIMEOUT_MS },
			fetchFn
		);
		if (!response.ok) throw new Error(`comments failed: ${response.status}`);
		const rows: unknown = await response.json();
		if (!Array.isArray(rows)) return [];
		return rows.flatMap(toListedStatement);
	} catch (e) {
		console.error(`[Polis] Could not list statements for "${polisId}"`, e);
		return null;
	}
}

function toListedStatement(row: unknown): ListedStatement[] {
	if (typeof row !== 'object' || row === null) return [];
	const { tid, txt, is_seed: isSeed, mod } = row as Record<string, unknown>;
	if (typeof tid !== 'number' || typeof txt !== 'string') return [];
	// -1 is rejected. 0 (unmoderated) stays in, as it does in the Polis embed.
	if (mod === -1) return [];
	return [{ tid, text: txt, isSeed: isSeed === true }];
}

/**
 * The participant's votes in one poll, by statement. Empty when they have no
 * `pid` there yet, or when Polis would not say: either way nothing is marked.
 */
export async function readOwnVotes(
	baseUrl: string,
	polisId: string,
	pid: number | undefined
): Promise<Map<number, PolisVote>> {
	const votes = new Map<number, PolisVote>();
	if (pid === undefined) return votes;

	try {
		const response = await polisFetch(
			`${baseUrl}/api/v3/votes?conversation_id=${encodeURIComponent(polisId)}&pid=${pid}`,
			{ credentials: 'include', timeoutMs: POLIS_READ_TIMEOUT_MS }
		);
		if (!response.ok) throw new Error(`votes failed: ${response.status}`);
		const rows: unknown = await response.json();
		if (!Array.isArray(rows)) return votes;
		for (const row of rows) {
			const { tid, vote } = row as Record<string, unknown>;
			const named = voteNamed(vote);
			if (typeof tid === 'number' && named) votes.set(tid, named);
		}
	} catch (e) {
		console.error(`[Polis] Could not read own votes for "${polisId}"`, e);
	}
	return votes;
}

function voteNamed(value: unknown): PolisVote | undefined {
	const entry = Object.entries(POLIS_VOTE_VALUES).find(([, polisValue]) => polisValue === value);
	return entry?.[0] as PolisVote | undefined;
}
