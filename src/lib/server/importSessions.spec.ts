import { describe, expect, it } from 'vitest';
import {
	createImportSession,
	deleteImportSession,
	getImportSession,
	updateImportSession
} from './importSessions';

describe('import sessions', () => {
	it('keeps parsed import data on the server and supports cleanup', () => {
		const session = createImportSession({
			filename: 'checking.csv',
			fileType: 'csv',
			accountId: 3,
			rawContent: 'date,description,amount'
		});

		expect(getImportSession(session.id)?.rawContent).toContain('description');

		updateImportSession(session.id, {
			rawContent: undefined,
			rows: [
				{
					date: '2026-07-01',
					amount: -12.5,
					description: 'Lunch',
					fingerprint: 'fingerprint'
				}
			]
		});

		expect(getImportSession(session.id)).toMatchObject({
			filename: 'checking.csv',
			accountId: 3,
			rawContent: undefined,
			rows: [{ description: 'Lunch' }]
		});

		deleteImportSession(session.id);
		expect(getImportSession(session.id)).toBeNull();
	});

	it('does not allow updates to replace the session identity', () => {
		const session = createImportSession({
			filename: 'bank.ofx',
			fileType: 'ofx',
			accountId: 1
		});

		const updated = updateImportSession(session.id, { id: 'replacement' });
		expect(updated?.id).toBe(session.id);
		deleteImportSession(session.id);
	});
});
