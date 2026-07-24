export interface Toast {
	id: number;
	message: string;
	actionLabel?: string;
	onAction?: () => void | Promise<void>;
}

let nextId = 1;

class ToastStore {
	toasts = $state<Toast[]>([]);

	show(message: string, opts?: { actionLabel?: string; onAction?: () => void | Promise<void> }) {
		const toast: Toast = { id: nextId++, message, ...opts };
		this.toasts.push(toast);
		// Toasts with an action (Undo) stay longer so the user can catch them.
		const ttl = opts?.onAction ? 8000 : 4000;
		setTimeout(() => this.dismiss(toast.id), ttl);
	}

	dismiss(id: number) {
		this.toasts = this.toasts.filter((t) => t.id !== id);
	}
}

export const toastStore = new ToastStore();

export function showToast(
	message: string,
	opts?: { actionLabel?: string; onAction?: () => void | Promise<void> }
) {
	toastStore.show(message, opts);
}
