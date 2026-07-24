export function normalizeDescription(description: string): string {
	return description.trim().toLowerCase().replace(/\s+/g, ' ');
}
