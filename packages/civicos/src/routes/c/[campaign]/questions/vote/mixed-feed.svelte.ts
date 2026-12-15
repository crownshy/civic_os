import PolisApi, { type PolisVote } from '$lib/services/polis-api.svelte';
import type { OpenPoll } from '$lib/config/open-polls';
import { polisBaseUrl } from '$lib/services/open-polls';
import { pickPoll } from '$lib/utils/pick-poll';

/** One question in the feed, with the Polis client that serves its statements. */
export interface FeedSource {
	poll: OpenPoll;
	polis: PolisApi;
}

/**
 * One voting feed drawn from every question on the Campaign.
 *
 * Each poll keeps its own Polis client, so Polis still routes within a poll
 * (`nextComment` skips what this participant voted on). Which poll the next
 * statement comes from is `pickPoll`'s weighted draw. The participant is the
 * same xid everywhere, with a pid per poll that `start` looks up.
 */
export class MixedFeed {
	readonly sources: FeedSource[];
	#currentIndex = $state(-1);
	#started = $state(false);

	constructor(polls: OpenPoll[], userId: string) {
		this.sources = polls.map((poll) => ({
			poll,
			polis: new PolisApi(userId, poll.polisId, 'en', polisBaseUrl(poll))
		}));
	}

	/** The question and statement on screen, or undefined between draws. */
	get current() {
		const source = this.sources[this.#currentIndex];
		const statement = source?.polis.currentStatement;
		return source && statement ? { ...source, statement } : undefined;
	}

	/** No poll has a statement left, or could give one. */
	get finished(): boolean {
		return (
			this.#started &&
			this.#currentIndex === -1 &&
			this.sources.every(({ polis }) => !!polis.error || (polis.ready && !polis.currentStatement))
		);
	}

	/** Finished only because Polis did not answer for any poll. */
	get unreachable(): boolean {
		return this.finished && this.sources.every(({ polis }) => !!polis.error);
	}

	/** Statements left across every poll, for the progress label. */
	get remaining(): number {
		return this.sources.reduce(
			(sum, { polis }) => sum + (polis.currentStatement ? Math.max(1, polis.remaining) : 0),
			0
		);
	}

	/**
	 * Browser only. Draws the first statement as soon as any poll has one.
	 *
	 * The first poll's lookup goes ahead alone. Every poll shares one xid, and a
	 * new participant looked up in all of them at once can be created in Polis
	 * several times over.
	 */
	async start() {
		await this.sources[0]?.polis.identify();
		await Promise.all(
			this.sources.map(async (source) => {
				await source.polis.start();
				if (this.#currentIndex === -1) this.#draw();
			})
		);
		this.#started = true;
		if (this.#currentIndex === -1) this.#draw();
	}

	/**
	 * Vote on the statement on screen. The poll it came from fetches its next
	 * statement in the background while the draw moves on, so the next card is
	 * usually from whichever poll is ready rather than a wait on this one.
	 */
	async vote(vote: PolisVote): Promise<boolean> {
		const current = this.current;
		if (!current) return false;
		if (!(await current.polis.voteOn(current.statement.tid, vote))) return false;
		await this.#advanceFrom(current.polis);
		return true;
	}

	async #advanceFrom(polis: PolisApi) {
		const refetch = polis.fetchNextStatement();
		this.#currentIndex = -1;
		this.#draw(polis);
		if (this.#currentIndex !== -1) return;
		await refetch;
		this.#draw();
	}

	#draw(exclude?: PolisApi) {
		this.#currentIndex = pickPoll(
			this.sources.map(({ polis }) => ({
				hasStatement: polis !== exclude && !polis.loading && !!polis.currentStatement,
				remaining: polis.remaining
			}))
		);
	}
}
