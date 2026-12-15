import { error } from '@sveltejs/kit';
import { listStatements } from '$lib/services/polis-statements';
import { polisBaseUrl } from '$lib/services/open-polls';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ parent, params, fetch }) => {
	const { openPolls } = await parent();

	const poll = openPolls.find((candidate) => candidate.stepId === params.step);
	if (!poll) error(404, { message: 'This question is not part of the Campaign.' });

	return {
		poll,
		statements: await listStatements(fetch, polisBaseUrl(poll), poll.polisId)
	};
};
