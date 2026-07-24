// Set once per render from the root layout's loaded settings, so every
// formatCurrency call site (pills, dialogs, tables) uses the configured
// currency without threading it through props. Single-user app: there is no
// cross-request state to leak.
let defaultCurrency = 'USD';

export function setDefaultCurrency(currency: string) {
	defaultCurrency = currency;
}

export function formatCurrency(amount: number, currency?: string): string {
	return new Intl.NumberFormat('en-US', {
		style: 'currency',
		currency: currency ?? defaultCurrency,
		signDisplay: 'exceptZero'
	}).format(amount);
}
