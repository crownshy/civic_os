import { describe, expect, it } from 'vitest';
import type { LocalizedWorkflowStepDto } from '@crownshy/api-client/api';
import { openPollsFrom } from './open-polls';

function polisStep(
	id: string,
	stepOrder: number,
	config: Partial<{
		poll_id: string;
		server_url: string;
		topic: string | null;
		description: string | null;
		is_active: boolean | null;
	}> = {}
): LocalizedWorkflowStepDto {
	return {
		id,
		stepOrder,
		name: `Step ${id}`,
		description: `About ${id}`,
		workflowId: 'workflow-1',
		toolConfig: {
			type: 'polis',
			admin_user: '',
			admin_password: '',
			poll_id: `poll-${id}`,
			server_url: 'polis.comhairle.scot',
			topic: `Question ${id}?`,
			description: null,
			is_active: null,
			...config
		}
	} as LocalizedWorkflowStepDto;
}

describe('openPollsFrom', () => {
	it('reads each Polis step as a question, in step order', () => {
		const polls = openPollsFrom([polisStep('b', 2), polisStep('a', 1)]);

		expect(polls).toEqual([
			{
				stepId: 'a',
				polisId: 'poll-a',
				polisUrl: 'https://polis.comhairle.scot',
				question: 'Question a?',
				description: 'About a'
			},
			{
				stepId: 'b',
				polisId: 'poll-b',
				polisUrl: 'https://polis.comhairle.scot',
				question: 'Question b?',
				description: 'About b'
			}
		]);
	});

	it('leaves out steps that are not Polis', () => {
		const learn = {
			...polisStep('learn', 1),
			toolConfig: { type: 'learn', pages: [] }
		} as LocalizedWorkflowStepDto;

		expect(openPollsFrom([learn, polisStep('a', 2)]).map((poll) => poll.stepId)).toEqual(['a']);
	});

	it('leaves out a step the Host switched off', () => {
		const polls = openPollsFrom([polisStep('a', 1, { is_active: false }), polisStep('b', 2)]);

		expect(polls.map((poll) => poll.stepId)).toEqual(['b']);
	});

	it('falls back to the step name when the topic is blank', () => {
		const [poll] = openPollsFrom([polisStep('a', 1, { topic: '  ' })]);

		expect(poll.question).toBe('Step a');
	});

	it('keeps a server URL that already has a scheme, and drops an empty one', () => {
		const [withScheme, empty] = openPollsFrom([
			polisStep('a', 1, { server_url: 'http://localhost:5000/' }),
			polisStep('b', 2, { server_url: '' })
		]);

		expect(withScheme.polisUrl).toBe('http://localhost:5000');
		expect(empty).not.toHaveProperty('polisUrl');
	});
});
