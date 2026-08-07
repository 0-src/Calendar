import { describe, expect, it, vi } from 'vitest';

vi.mock('./dedupe', () => ({
	fingerprintFromFields: (accountId: number, date: string, amount: number, description: string) =>
		`${accountId}:${date}:${amount}:${description}`,
	fingerprintFromFitid: (accountId: number, fitid: string) => `${accountId}:${fitid}`
}));

import { parseCsvPreview, parseCsvRows, type CsvColumnMapping } from './importParsing';

const raw = `Date,Description,Debit,Credit
2026-08-01,Coffee,12.50,
2026-08-02,Paycheck,,1000.00`;

const baseMapping: CsvColumnMapping = {
	dateColumn: 0,
	descriptionColumn: 1,
	dateFormat: 'yyyy-MM-dd',
	amountMode: 'debit_credit',
	debitColumn: 2,
	creditColumn: 3
};

describe('separate debit and credit CSV columns', () => {
	it('imports debits as negative and credits as positive by default', () => {
		const rows = parseCsvRows(raw, baseMapping, 1);
		expect(rows.map((row) => row.amount)).toEqual([-12.5, 1000]);
	});

	it('normalizes banks that store both columns as negative values', () => {
		const negativeRaw = raw.replace('12.50', '-12.50').replace('1000.00', '-1000.00');
		const rows = parseCsvRows(negativeRaw, baseMapping, 1);
		expect(rows.map((row) => row.amount)).toEqual([-12.5, 1000]);
	});

	it('lets each column be assigned the opposite sign independently', () => {
		const rows = parseCsvRows(
			raw,
			{ ...baseMapping, debitSign: 'positive', creditSign: 'negative' },
			1
		);
		expect(rows.map((row) => row.amount)).toEqual([12.5, -1000]);
	});
});

describe('CSV reader', () => {
	it('handles quoted commas, escaped quotes, multiline fields, CRLF, and blank rows', () => {
		const csv =
			'\uFEFFDate,Description,Amount\r\n2026-08-01,"Coffee, ""large""",-12.50\r\n2026-08-02,"Two\nlines",10\r\n\r\n';
		const preview = parseCsvPreview(csv);
		const rows = parseCsvRows(
			csv,
			{
				dateColumn: 0,
				descriptionColumn: 1,
				dateFormat: 'yyyy-MM-dd',
				amountMode: 'single',
				amountColumn: 2
			},
			1
		);

		expect(preview.headers).toEqual(['Date', 'Description', 'Amount']);
		expect(rows.map(({ description, amount }) => ({ description, amount }))).toEqual([
			{ description: 'Coffee, "large"', amount: -12.5 },
			{ description: 'Two\nlines', amount: 10 }
		]);
	});

	it('detects semicolon-delimited bank exports', () => {
		const csv = 'Date;Description;Amount\n2026-08-01;Coffee;-12.50';
		const preview = parseCsvPreview(csv);
		expect(preview.headers).toEqual(['Date', 'Description', 'Amount']);
		expect(preview.sampleRows).toEqual([['2026-08-01', 'Coffee', '-12.50']]);
	});
});
