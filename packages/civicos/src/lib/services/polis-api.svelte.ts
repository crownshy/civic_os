import { config } from './api';
import { POLIS_READ_TIMEOUT_MS, POLIS_WRITE_TIMEOUT_MS, polisFetch } from './polis-fetch';

export type PolisVote = 'agree' | 'disagree' | 'pass';

/** Polis counts agreement as -1, which is the opposite of what reads naturally. */
export const POLIS_VOTE_VALUES: Record<PolisVote, number> = { agree: -1, disagree: 1, pass: 0 };

export type PolisStatement = {
	txt: string;
	tid: number;
	is_meta: boolean;
	is_seen: boolean;
	lang: string | undefined;
	remaining: number;
	total: number;
};

/**
 * Flow (will probably change when we fix the 500s):
 * 1. Fetch first statement via nextComment (no pid needed)
 * 2. Vote using xid — server auto-creates participant, returns currentPid
 * 3. Use currentPid for subsequent nextComment calls (not_voted_by_pid filter)
 *
 * Polis is a third-party service with its own API, so every call in here is a
 * raw fetch on purpose: the generated comhairle client does not cover it.
 */
export default class PolisApi {
	_currentStatement = $state<PolisStatement | undefined>();
	_loading = $state<boolean>(false);
	_error = $state<string | undefined>();
	_remaining = $state<number>(0);
	_total = $state<number>(0);
	_ready = $state<boolean>(false);

	polisId: string;
	userId: string;
	lang: string;
	baseUrl: string;
	pid = $state<number | undefined>(undefined);
	#lookup: Promise<void> | undefined;

	constructor(
		userId: string,
		polisId: string,
		lang: string = 'en',
		baseUrl: string = config.polisUrl,
		initialPid?: number
	) {
		this.polisId = polisId;
		this.userId = userId;
		this.lang = lang;
		this.baseUrl = baseUrl;
		if (initialPid !== undefined) this.pid = initialPid;
	}

	/**
	 * Resolve this participant's pid, then fetch the first statement. In that
	 * order so a returning participant with no stored pid (new device, cleared
	 * storage) is filtered by `not_voted_by_pid` from the first statement on.
	 * Browser only: the component that owns this calls it on mount.
	 */
	async start() {
		await this.identify();
		await this.fetchNextStatement();
	}

	/**
	 * Settle who this participant is in the poll. Votes and statements wait on
	 * it, so neither can reach Polis while it is still creating the participant.
	 * Looks up once and never rejects: if Polis would not say, the xid on the
	 * first vote identifies them instead.
	 */
	identify(): Promise<void> {
		if (this.pid !== undefined) return Promise.resolve();
		this.#lookup ??= this.#lookUpPid();
		return this.#lookup;
	}

	async #lookUpPid() {
		try {
			const r = await polisFetch(
				`${this.baseUrl}/api/v3/participationInit?conversation_id=${this.polisId}&xid=${this.userId}`,
				{ timeoutMs: POLIS_READ_TIMEOUT_MS }
			);
			if (!r.ok) throw new Error(`participationInit failed: ${r.status}`);
			const data = await r.json();
			if (typeof data.ptpt?.pid === 'number') {
				this.pid = data.ptpt.pid;
			}
		} catch (err) {
			// Not fatal: the first vote returns a pid anyway. Until then the next
			// statement is picked without the already-voted filter.
			console.error('[PolisApi] Failed to look up pid:', err);
		}
	}

	/** Resolves once the next statement, or the lack of one, is in. Never rejects. */
	fetchNextStatement(): Promise<void> {
		this._loading = true;
		this._error = undefined;

		// If we have a pid (from a previous vote), filter by it to skip voted statements.
		// Otherwise, fetch without filter to get the first available statement.
		const pidParam = this.pid !== undefined ? `&not_voted_by_pid=${this.pid}` : '';

		const url = `${this.baseUrl}/api/v3/nextComment?conversation_id=${this.polisId}${pidParam}`;

		return polisFetch(url, { credentials: 'include', timeoutMs: POLIS_READ_TIMEOUT_MS })
			.then((s) => {
				if (!s.ok) throw new Error(`nextComment failed: ${s.status}`);
				return s.json();
			})
			.then((comment) => {
				if (typeof comment.currentPid === 'number') {
					this.pid = comment.currentPid;
				}
				if (comment.txt) {
					this._currentStatement = comment;
					this._remaining = comment.remaining;
					this._total = comment.total;
					this._ready = true;
				} else {
					this._currentStatement = undefined;
					this._remaining = 0;
					this._ready = true;
				}
			})
			.catch((err) => {
				console.error('[PolisApi] Failed to fetch next statement:', err);
				this._error = err.message;
			})
			.finally(() => (this._loading = false));
	}

	/**
	 * Resolves to the new statement's `tid` and the author's `pid`, or null when
	 * Polis took it but did not report a `tid`. The caller needs both to create
	 * the `statement_aux` row admin moderation lists. Throws when Polis refused
	 * it, so a failure cannot pass for a statement that went in.
	 */
	async submitStatement(statement: string): Promise<{ tid: number; pid: number } | null> {
		this._loading = true;
		this._error = undefined;

		await this.identify();
		const authType = this.pid ? { pid: this.pid } : { xid: this.userId };

		try {
			const r = await polisFetch(`${this.baseUrl}/api/v3/comments`, {
				timeoutMs: POLIS_WRITE_TIMEOUT_MS,
				method: 'POST',
				credentials: 'include',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					agid: 1,
					conversation_id: this.polisId,
					txt: statement,
					vote: -1,
					is_seed: false,
					...authType
				})
			});
			if (!r.ok) throw new Error(`submitStatement failed: ${r.status}`);
			const data = await r.json();
			if (typeof data.currentPid === 'number') {
				this.pid = data.currentPid;
			}
			if (typeof data.tid !== 'number') return null;
			return { tid: data.tid, pid: this.pid ?? 0 };
		} catch (err) {
			console.error('[PolisApi] Error submitting statement:', err);
			throw err;
		} finally {
			this._loading = false;
		}
	}

	/**
	 * Resolves to whether Polis recorded the vote. On failure the current
	 * statement stays up, so the participant can vote on it again.
	 */
	async submitVote(vote: PolisVote): Promise<boolean> {
		if (!this.currentStatement) {
			console.error('[PolisApi] No current statement to vote on');
			return false;
		}
		if (!(await this.voteOn(this.currentStatement.tid, vote))) return false;

		this.fetchNextStatement();
		return true;
	}

	/**
	 * Vote on any statement in this poll, not only the one `nextComment` served,
	 * and leave the current statement where it is. Resolves to whether Polis
	 * recorded it.
	 */
	async voteOn(tid: number, vote: PolisVote): Promise<boolean> {
		this._loading = true;
		this._error = undefined;

		await this.identify();
		const authType = this.pid ? { pid: this.pid } : { xid: this.userId };

		try {
			const r = await polisFetch(`${this.baseUrl}/api/v3/votes`, {
				timeoutMs: POLIS_WRITE_TIMEOUT_MS,
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				credentials: 'include',
				body: JSON.stringify({
					agid: 1,
					conversation_id: this.polisId,
					tid,
					vote: POLIS_VOTE_VALUES[vote],
					high_priority: false,
					lang: this.lang,
					...authType
				})
			});
			if (!r.ok) throw new Error(`submitVote failed: ${r.status}`);
			const data = await r.json();
			if (typeof data.currentPid === 'number') {
				this.pid = data.currentPid;
			}
			return true;
		} catch (err) {
			console.error('[PolisApi] Failed to submit vote:', err);
			this._error = err instanceof Error ? err.message : String(err);
			return false;
		} finally {
			this._loading = false;
		}
	}

	get currentStatement() {
		return this._currentStatement;
	}

	get loading() {
		return this._loading;
	}

	get remaining() {
		return this._remaining;
	}

	get total() {
		return this._total;
	}

	get error() {
		return this._error;
	}

	get ready() {
		return this._ready;
	}

	get participantId() {
		return this.pid;
	}
}
