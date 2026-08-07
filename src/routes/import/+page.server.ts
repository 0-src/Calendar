import { fail } from '@sveltejs/kit';
import {
	createAccount,
	deleteAccount,
	getAccounts,
	updateAccount,
	type AccountInput
} from '$lib/server/repo/accounts';
import {
	commitImport,
	getImportProfile,
	getSavedMapping,
	saveImportProfile
} from '$lib/server/repo/importBatches';
import { getExistingFingerprints } from '$lib/server/dedupe';
import {
	guessDateFormat,
	parseCsvPreview,
	parseCsvRows,
	parseOfxRows,
	type CsvColumnMapping,
	type ParsedImportRow
} from '$lib/server/importParsing';
import type { Actions, PageServerLoad } from './$types';
import {
	createImportSession,
	deleteImportSession,
	getImportSession,
	updateImportSession
} from '$lib/server/importSessions';

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ACCOUNT_TYPES = ['checking', 'savings', 'credit', 'cash', 'other'] as const;

function parseAccountForm(form: FormData): { error: string } | { value: AccountInput } {
	const name = String(form.get('name') ?? '').trim();
	const type = String(form.get('type') ?? '');
	const institution = String(form.get('institution') ?? '').trim();
	const color = String(form.get('color') ?? '').trim();
	if (!name) return { error: 'Account name is required' };
	if (!ACCOUNT_TYPES.includes(type as (typeof ACCOUNT_TYPES)[number])) {
		return { error: 'Choose a valid account type' };
	}
	return {
		value: {
			name,
			type: type as AccountInput['type'],
			institution: institution || null,
			color: color || null
		}
	};
}

function parseColumnMapping(form: FormData): CsvColumnMapping {
	const amountMode = String(form.get('amountMode') ?? 'single');
	return {
		dateColumn: Number(form.get('dateColumn')),
		descriptionColumn: Number(form.get('descriptionColumn')),
		dateFormat: String(form.get('dateFormat') ?? 'yyyy-MM-dd'),
		amountMode: amountMode === 'debit_credit' ? 'debit_credit' : 'single',
		amountColumn: form.get('amountColumn') ? Number(form.get('amountColumn')) : undefined,
		flipSign: form.get('flipSign') != null,
		debitColumn: form.get('debitColumn') ? Number(form.get('debitColumn')) : undefined,
		creditColumn: form.get('creditColumn') ? Number(form.get('creditColumn')) : undefined,
		debitSign: form.get('debitSign') === 'positive' ? 'positive' : 'negative',
		creditSign: form.get('creditSign') === 'negative' ? 'negative' : 'positive'
	};
}

function validateColumnMapping(mapping: CsvColumnMapping, columnCount: number): string | null {
	if (!Number.isInteger(mapping.dateColumn) || !Number.isInteger(mapping.descriptionColumn)) {
		return 'Select a date and description column';
	}
	const selectedColumns = [
		mapping.dateColumn,
		mapping.descriptionColumn,
		mapping.amountColumn,
		mapping.debitColumn,
		mapping.creditColumn
	].filter((column): column is number => column != null);
	if (selectedColumns.some((column) => column < 0 || column >= columnCount)) {
		return 'A selected column is no longer valid';
	}
	if (mapping.amountMode === 'single' && mapping.amountColumn == null) {
		return 'Select an amount column';
	}
	if (
		mapping.amountMode === 'debit_credit' &&
		mapping.debitColumn == null &&
		mapping.creditColumn == null
	) {
		return 'Select a debit and/or credit column';
	}
	return null;
}

export const load: PageServerLoad = async () => {
	const accounts = await getAccounts();
	const importProfiles = await Promise.all(
		accounts.map(async (account) => ({
			accountId: account.id,
			profile: await getImportProfile(account.id)
		}))
	);
	return { accounts, importProfiles };
};

export interface RowPreview extends ParsedImportRow {
	isDuplicate: boolean;
}

async function withDuplicateFlags(rows: ParsedImportRow[]): Promise<RowPreview[]> {
	const existing = await getExistingFingerprints();
	return rows.map((r) => ({ ...r, isDuplicate: existing.has(r.fingerprint) }));
}

export const actions: Actions = {
	createAccount: async ({ request }) => {
		const parsed = parseAccountForm(await request.formData());
		if ('error' in parsed) return fail(400, { error: parsed.error });
		await createAccount(parsed.value);
		return { success: true };
	},
	updateAccount: async ({ request }) => {
		const form = await request.formData();
		const id = Number(form.get('id'));
		if (!Number.isInteger(id)) return fail(400, { error: 'Invalid account' });
		const parsed = parseAccountForm(form);
		if ('error' in parsed) return fail(400, { error: parsed.error });
		await updateAccount(id, parsed.value);
		return { success: true };
	},
	deleteAccount: async ({ request }) => {
		const id = Number((await request.formData()).get('id'));
		if (!Number.isInteger(id)) return fail(400, { error: 'Invalid account' });
		await deleteAccount(id);
		return { success: true };
	},
	saveImportSettings: async ({ request }) => {
		const form = await request.formData();
		const accountId = Number(form.get('accountId'));
		const accounts = await getAccounts();
		if (!Number.isInteger(accountId) || !accounts.some((account) => account.id === accountId)) {
			return fail(400, { error: 'Choose a valid account' });
		}
		const current = await getImportProfile(accountId);
		const headers = current?.headers.length
			? current.headers
			: Array.from({ length: 10 }, (_, index) => `Column ${index + 1}`);
		const mapping = parseColumnMapping(form);
		const mappingError = validateColumnMapping(mapping, headers.length);
		if (mappingError) return fail(400, { error: mappingError });
		await saveImportProfile(accountId, mapping, headers);
		return { success: true };
	},
	upload: async ({ request }) => {
		const form = await request.formData();
		const accountId = Number(form.get('accountId'));
		const file = form.get('file');

		if (!Number.isInteger(accountId)) return fail(400, { error: 'Choose an account' });
		if (!(file instanceof File) || file.size === 0) {
			return fail(400, { error: 'Choose a file to upload' });
		}
		const accounts = await getAccounts();
		if (!accounts.some((account) => account.id === accountId)) {
			return fail(400, { error: 'Choose a valid account' });
		}
		if (file.size > MAX_FILE_SIZE) {
			return fail(400, { error: 'Files must be smaller than 10 MB' });
		}

		const filename = file.name;
		const isOfx = /\.(ofx|qfx)$/i.test(filename);
		const content = await file.text();

		if (isOfx) {
			let rows: ParsedImportRow[];
			try {
				rows = parseOfxRows(content, accountId);
			} catch {
				return fail(400, { error: 'Could not parse this OFX/QFX file' });
			}
			if (rows.length === 0) {
				return fail(400, { error: 'No transactions found in this file' });
			}
			const session = createImportSession({
				filename,
				fileType: 'ofx',
				accountId,
				rows
			});
			return {
				step: 'preview' as const,
				sessionId: session.id,
				fileType: 'ofx' as const,
				filename,
				accountId,
				rows: await withDuplicateFlags(rows)
			};
		}

		const { headers, sampleRows } = parseCsvPreview(content);
		if (headers.length === 0) {
			return fail(400, { error: 'Could not read any columns from this CSV file' });
		}
		const guessedFormat = sampleRows[0]?.[0] ? guessDateFormat(sampleRows[0][0]) : 'yyyy-MM-dd';
		const savedMapping = await getSavedMapping(accountId);
		const session = createImportSession({
			filename,
			fileType: 'csv',
			accountId,
			rawContent: content
		});

		return {
			step: 'mapping' as const,
			sessionId: session.id,
			fileType: 'csv' as const,
			filename,
			accountId,
			headers,
			sampleRows,
			guessedFormat,
			savedMapping
		};
	},

	mapColumns: async ({ request }) => {
		const form = await request.formData();
		const sessionId = String(form.get('sessionId') ?? '');
		const session = getImportSession(sessionId);

		if (!session || session.fileType !== 'csv' || !session.rawContent) {
			return fail(400, { error: 'This import expired — please re-upload the file' });
		}
		const { accountId, filename, rawContent } = session;
		const { headers } = parseCsvPreview(rawContent);

		const mapping = parseColumnMapping(form);
		const mappingError = validateColumnMapping(mapping, headers.length);
		if (mappingError) return fail(400, { error: mappingError });

		const rows = parseCsvRows(rawContent, mapping, accountId);
		if (rows.length === 0) {
			return fail(400, {
				error: 'No valid rows parsed — check your column mapping and date format'
			});
		}
		await saveImportProfile(accountId, mapping, headers);

		updateImportSession(sessionId, {
			rows,
			rawContent: undefined,
			columnMappingJson: JSON.stringify(mapping)
		});
		return {
			step: 'preview' as const,
			sessionId,
			fileType: 'csv' as const,
			filename,
			accountId,
			rows: await withDuplicateFlags(rows)
		};
	},

	commit: async ({ request }) => {
		const form = await request.formData();
		const sessionId = String(form.get('sessionId') ?? '');
		const session = getImportSession(sessionId);
		if (!session?.rows) {
			return fail(400, { error: 'This import expired — please start over' });
		}

		const included = session.rows.filter((_, i) => form.get(`include_${i}`) != null);
		if (included.length === 0) {
			return fail(400, { error: 'No rows selected to import' });
		}

		const result = commitImport({
			filename: session.filename,
			fileType: session.fileType,
			accountId: session.accountId,
			rows: included,
			columnMappingJson: session.columnMappingJson ?? null
		});
		deleteImportSession(sessionId);
		return { step: 'done' as const, importedCount: result.count };
	}
};
