import type { ApiClient } from '@crownshy/api-client/api';

/** A statement Polis has just taken, and where it was written. */
export interface SubmittedStatement {
	/** The workflow step the statement belongs to, one per Polis poll. */
	workflowStepId: string;
	polisId: string;
	/** Polis's ids for the statement and its author in that poll. */
	tid: number;
	pid: number;
	text: string;
	/** The statement on screen when it was written, if any. */
	visibleTid?: number;
}

/**
 * File the statement in comhairle's `statement_aux` table, which is what admin
 * moderation lists; Polis alone does not put it there. Same call comhairle's
 * own embed makes. A failure only delays the row until admin's "Sync from
 * Polis", so it is logged and the participant carries on.
 *
 * With several polls on one Campaign the step id is what tells admin which
 * question a statement answers.
 */
export async function fileStatementAux(
	api: Pick<ApiClient, 'PolisCreateStatementAux'>,
	statement: SubmittedStatement
): Promise<void> {
	try {
		await api.PolisCreateStatementAux({
			workflow_step_id: statement.workflowStepId,
			zid: statement.pid,
			polis_conversation_id: statement.polisId,
			polis_statement_id: statement.tid,
			statement_text: statement.text,
			is_seed: false,
			themes: [],
			visible_statement_when_submitted: statement.visibleTid?.toString() ?? null
		});
	} catch (e) {
		console.error('[contribute] Failed to create statement aux:', e);
	}
}
