export function detachedRecurringSeriesId(
	currentDescription: string,
	nextDescription: string,
	currentSeriesId: number | null,
	nextSeriesId: number | null
): number | null {
	if (currentSeriesId == null) return null;
	return currentDescription !== nextDescription || nextSeriesId == null ? currentSeriesId : null;
}
