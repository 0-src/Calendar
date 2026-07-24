export interface ConfirmRequest {
	title: string;
	message: string;
	confirmLabel?: string;
	danger?: boolean;
	resolve: (confirmed: boolean) => void;
}

class ConfirmStore {
	current = $state<ConfirmRequest | null>(null);

	request(opts: Omit<ConfirmRequest, 'resolve'>): Promise<boolean> {
		return new Promise((resolve) => {
			this.current = { ...opts, resolve };
		});
	}

	settle(confirmed: boolean) {
		this.current?.resolve(confirmed);
		this.current = null;
	}
}

export const confirmStore = new ConfirmStore();

/**
 * In-app replacement for window.confirm(): resolves true when the user
 * confirms, false when they cancel or dismiss. Renders through the
 * ConfirmDialog instance mounted in the root layout.
 */
export function confirmAction(opts: {
	title: string;
	message: string;
	confirmLabel?: string;
	danger?: boolean;
}): Promise<boolean> {
	return confirmStore.request(opts);
}
