import Papa from 'papaparse';
import { format, isValid, parse as parseDate } from 'date-fns';
import { parseStrict } from 'ofx-js';
import { fingerprintFromFields, fingerprintFromFitid } from './dedupe';

export interface ParsedImportRow {
	date: string; // 'yyyy-MM-dd'
	amount: number;
	description: string;
	fingerprint: string;
}

export const CSV_DATE_FORMATS = ['yyyy-MM-dd', 'MM/dd/yyyy', 'M/d/yyyy', 'dd/MM/yyyy'] as const;

export function guessDateFormat(sample: string): string {
	for (const fmt of CSV_DATE_FORMATS) {
		if (isValid(parseDate(sample, fmt, new Date()))) return fmt;
	}
	return CSV_DATE_FORMATS[0];
}

export function parseCsvPreview(rawContent: string): { headers: string[]; sampleRows: string[][] } {
	const result = Papa.parse<string[]>(rawContent.trim(), { skipEmptyLines: true });
	const rows = result.data;
	return {
		headers: rows[0] ?? [],
		sampleRows: rows.slice(1, 6)
	};
}

export interface CsvColumnMapping {
	dateColumn: number;
	descriptionColumn: number;
	dateFormat: string;
	amountMode: 'single' | 'debit_credit';
	amountColumn?: number;
	flipSign?: boolean;
	debitColumn?: number;
	creditColumn?: number;
}

function parseAmountCell(raw: string | undefined): number | null {
	if (!raw) return null;
	const cleaned = raw.replace(/[^0-9.-]/g, '');
	if (!cleaned) return null;
	const n = Number(cleaned);
	return Number.isFinite(n) ? n : null;
}

export function parseCsvRows(
	rawContent: string,
	mapping: CsvColumnMapping,
	accountId: number
): ParsedImportRow[] {
	const result = Papa.parse<string[]>(rawContent.trim(), { skipEmptyLines: true });
	const dataRows = result.data.slice(1);
	const rows: ParsedImportRow[] = [];

	for (const row of dataRows) {
		const rawDateCell = row[mapping.dateColumn]?.trim();
		const description = row[mapping.descriptionColumn]?.trim();
		if (!rawDateCell || !description) continue;

		const parsedDate = parseDate(rawDateCell, mapping.dateFormat, new Date());
		if (!isValid(parsedDate)) continue;
		const date = format(parsedDate, 'yyyy-MM-dd');

		let amount: number;
		if (mapping.amountMode === 'single') {
			const raw = parseAmountCell(row[mapping.amountColumn ?? -1]);
			if (raw == null) continue;
			amount = mapping.flipSign ? -raw : raw;
		} else {
			const debit = parseAmountCell(row[mapping.debitColumn ?? -1]);
			const credit = parseAmountCell(row[mapping.creditColumn ?? -1]);
			if (debit == null && credit == null) continue;
			amount = (credit ?? 0) - Math.abs(debit ?? 0);
		}

		rows.push({
			date,
			amount,
			description,
			fingerprint: fingerprintFromFields(accountId, date, amount, description)
		});
	}

	return rows;
}

function toArray<T>(value: T | T[] | undefined): T[] {
	if (value == null) return [];
	return Array.isArray(value) ? value : [value];
}

function parseOfxDate(ofxDate: string): string {
	// OFX dates are 'YYYYMMDD[HHMMSS[.XXX]][gmt offset]' — the date is always the first 8 digits.
	const digits = ofxDate.slice(0, 8);
	return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;
}

export function parseOfxRows(rawContent: string, accountId: number): ParsedImportRow[] {
	const ofx = parseStrict(rawContent);

	const bankTransactionLists = toArray(ofx.OFX.BANKMSGSRSV1?.STMTTRNRS).map(
		(r) => r.STMTRS?.BANKTRANLIST
	);
	const ccTransactionLists = toArray(ofx.OFX.CREDITCARDMSGSRSV1?.CCSTMTTRNRS).map(
		(r) => r.CCSTMTRS?.BANKTRANLIST
	);

	const rawTransactions = [...bankTransactionLists, ...ccTransactionLists]
		.filter((list) => list != null)
		.flatMap((list) => toArray(list!.STMTTRN));

	const rows: ParsedImportRow[] = [];
	for (const t of rawTransactions) {
		const amount = Number(t.TRNAMT);
		if (!Number.isFinite(amount)) continue;
		const date = parseOfxDate(t.DTPOSTED);
		const description = (t.NAME ?? t.MEMO ?? t.PAYEE?.NAME ?? 'Unknown').trim();
		const fingerprint = t.FITID
			? fingerprintFromFitid(accountId, t.FITID)
			: fingerprintFromFields(accountId, date, amount, description);

		rows.push({ date, amount, description, fingerprint });
	}

	return rows;
}
