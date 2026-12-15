import { listStatements } from '$lib/services/polis-statements';
import { polisBaseUrl } from '$lib/services/open-polls';
import type { PageLoad } from './$types';

/**
 * Each question's statements, for its count and a preview on the card. Polis
 * answers this anonymously, so it rides SvelteKit's `fetch` rather than the
 * participant's session.
 */
export const load: PageLoad = async ({ parent, fetch }) => {
	const { openPolls } = await parent();

	const questions = await Promise.all(
		openPolls.map(async (poll) => ({
			poll,
			statements: await listStatements(fetch, polisBaseUrl(poll), poll.polisId)
		}))
	);
	return { questions };
};
