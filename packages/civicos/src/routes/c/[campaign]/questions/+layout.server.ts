import { redirect } from '@sveltejs/kit';
import { serverApi } from '@civicos/shared/api';
import { campaignPath } from '@civicos/shared/data/place';
import { readOpenPolls } from '$lib/services/open-polls';
import type { LayoutServerLoad } from './$types';

/**
 * Every question on the Campaign, one per Polis step, read once for the list,
 * each question's page and the mixed voting feed under it.
 *
 * Server side because comhairle lists a workflow's steps only to a participant
 * registered on it, and the `auth-token` cookie is who they are. Someone who
 * has not joined is sent to the landing page, as the poll does.
 */
export const load: LayoutServerLoad = async ({ parent, params, url, cookies, depends }) => {
	depends('civicos:open-polls');

	const { campaign, participant, participantResolved } = await parent();
	if (participantResolved && !participant) {
		redirect(307, campaignPath(params.campaign));
	}

	const api = serverApi(url, cookies.get('auth-token'));
	return await readOpenPolls(api, campaign.id);
};
