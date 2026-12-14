import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ url }) => {
	const token = url.searchParams.get('token');

	if (!token) {
		error(400, 'Invalid or missing token');
	}

	return {
		token
	};
};
