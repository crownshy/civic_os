import type { ApiClient, LocalizedWorkflowStepDto } from '@crownshy/api-client/api';
import { openPollsFrom, type OpenPoll } from '$lib/config/open-polls';
import { config } from './api';

type OpenPollsApi = Pick<ApiClient, 'ListConversationWorkflows' | 'ListConversationWorkflowSteps'>;

/** The Campaign's open polls, or `unavailable` when comhairle would not say. */
export type OpenPollsResult = { openPolls: OpenPoll[]; unavailable: boolean };

/**
 * Read every Polis step on the Campaign's workflow.
 *
 * Needs the participant's own session: comhairle lists a workflow's steps only
 * to someone registered on it, which joining does (`join.ts`). Picks the
 * workflow the same way joining does, so it reads the one they are on.
 */
export async function readOpenPolls(
	api: OpenPollsApi,
	conversationId: string
): Promise<OpenPollsResult> {
	try {
		const workflows = await api.ListConversationWorkflows({
			params: { conversation_id: conversationId }
		});
		const workflow = workflows.find((w) => w.isActive) ?? workflows[0];
		if (!workflow) return { openPolls: [], unavailable: false };

		// Without `withTranslations` or `withUserProgress` comhairle answers the
		// localized shape, with admin credentials blanked out.
		const steps = (await api.ListConversationWorkflowSteps({
			params: { conversation_id: conversationId, workflow_id: workflow.id }
		})) as LocalizedWorkflowStepDto[];
		return { openPolls: openPollsFrom(steps), unavailable: false };
	} catch (e) {
		console.error(`[Open polls] Could not read "${conversationId}"'s polls`, e);
		return { openPolls: [], unavailable: true };
	}
}

/** The Polis server a poll runs on: its own, or the deployment's. */
export function polisBaseUrl(poll: OpenPoll): string {
	return poll.polisUrl ?? config.polisUrl;
}
