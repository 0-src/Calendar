import { showToast } from './toast.svelte';
import { deserialize } from '$app/forms';

export async function postAction(
	url: string,
	body: FormData,
	errorMessage = 'The change could not be saved'
): Promise<boolean> {
	try {
		const response = await fetch(url, { method: 'POST', body });
		if (!response.ok) {
			showToast(errorMessage);
			return false;
		}
		return true;
	} catch {
		showToast(errorMessage);
		return false;
	}
}

export async function postActionData<T>(
	url: string,
	body: FormData,
	errorMessage = 'The change could not be saved'
): Promise<T | null> {
	try {
		const response = await fetch(url, {
			method: 'POST',
			body,
			headers: { accept: 'application/json' }
		});
		const result = deserialize(await response.text());
		if (result.type !== 'success') {
			showToast(
				result.type === 'failure' && typeof result.data?.error === 'string'
					? result.data.error
					: errorMessage
			);
			return null;
		}
		return result.data as T;
	} catch {
		showToast(errorMessage);
		return null;
	}
}
