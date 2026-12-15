import type { LocalizedWorkflowStepDto } from '@crownshy/api-client/api';

/**
 * One Polis workflow step of a Campaign, read as a question participants can
 * answer. A Campaign set up in comhairle with several Polis steps has several
 * of these, each with its own Polis conversation and its own Key Question.
 */
export interface OpenPoll {
	/** The workflow step id, which `statement_aux` rows are filed under. */
	stepId: string;
	polisId: string;
	/** Polis server, when the step names one; the deployment default otherwise. */
	polisUrl?: string;
	question: string;
	description: string;
}

type PolisToolConfig = Extract<
	NonNullable<LocalizedWorkflowStepDto['toolConfig']>,
	{ type: 'polis' }
>;

function polisConfigOf(step: LocalizedWorkflowStepDto): PolisToolConfig | null {
	const toolConfig = step.toolConfig;
	if (!toolConfig || toolConfig.type !== 'polis') return null;
	return toolConfig;
}

/**
 * Comhairle reports `server_url` as a bare host, and `PolisApi` builds request
 * URLs by concatenation, so a scheme-less value would read as a relative path.
 * Admin's `polis-step.ts` does the same when it mirrors the single poll.
 */
function absoluteOrigin(value: string | null | undefined): string | undefined {
	const host = value?.trim().replace(/\/+$/, '');
	if (!host) return undefined;
	return /^https?:\/\//.test(host) ? host : `https://${host}`;
}

/**
 * The Campaign's open polls, in the order the Host set its steps.
 *
 * The question is the Polis `topic` the Host typed when adding the step, and
 * the step name stands in when that is blank. A step the Host switched off
 * (`is_active: false`) is left out; unset reads as on, which is how comhairle
 * creates them.
 */
export function openPollsFrom(steps: LocalizedWorkflowStepDto[]): OpenPoll[] {
	return [...steps]
		.sort((a, b) => a.stepOrder - b.stepOrder)
		.flatMap((step) => {
			const polis = polisConfigOf(step);
			if (!polis || !polis.poll_id.trim() || polis.is_active === false) return [];
			const polisUrl = absoluteOrigin(polis.server_url);
			return [
				{
					stepId: step.id,
					polisId: polis.poll_id.trim(),
					...(polisUrl ? { polisUrl } : {}),
					question: polis.topic?.trim() || step.name,
					description: polis.description?.trim() || step.description
				}
			];
		});
}
