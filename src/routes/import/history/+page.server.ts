import { fail } from '@sveltejs/kit';
import { deleteImportBatch, getImportBatches } from '$lib/server/repo/importBatches';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const batches = await getImportBatches();
	return { batches };
};

export const actions: Actions = {
	undo: async ({ request }) => {
		const form = await request.formData();
		const id = Number(form.get('id'));
		if (!Number.isInteger(id)) return fail(400, { error: 'Invalid import batch' });
		await deleteImportBatch(id);
		return { success: true };
	}
};
