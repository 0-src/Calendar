import { sql } from 'drizzle-orm';
import { integer, real, sqliteTable, text, index, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const settings = sqliteTable('settings', {
	key: text('key').primaryKey(),
	value: text('value').notNull()
});

export const accounts = sqliteTable('accounts', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	name: text('name').notNull(),
	type: text('type', { enum: ['checking', 'savings', 'credit', 'cash', 'other'] })
		.notNull()
		.default('other'),
	institution: text('institution'),
	color: text('color'),
	isArchived: integer('is_archived', { mode: 'boolean' }).notNull().default(false),
	createdAt: text('created_at')
		.notNull()
		.default(sql`(datetime('now'))`)
});

export const categoryGroups = sqliteTable('category_groups', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	name: text('name').notNull(),
	icon: text('icon').notNull().default('Layers3'),
	color: text('color').notNull().default('#6b7280'),
	sortOrder: integer('sort_order').notNull().default(0)
});

export const categories = sqliteTable('categories', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	groupId: integer('group_id').references(() => categoryGroups.id, { onDelete: 'set null' }),
	name: text('name').notNull(),
	icon: text('icon').notNull(),
	color: text('color').notNull(),
	kind: text('kind', { enum: ['income', 'expense'] })
		.notNull()
		.default('expense'),
	sortOrder: integer('sort_order').notNull().default(0),
	isSystem: integer('is_system', { mode: 'boolean' }).notNull().default(false),
	isArchived: integer('is_archived', { mode: 'boolean' }).notNull().default(false)
});

export const budgets = sqliteTable(
	'budgets',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		name: text('name'),
		amount: real('amount').notNull(),
		cadence: text('cadence', { enum: ['weekly', 'biweekly', 'monthly'] }).notNull(),
		categoryId: integer('category_id').references(() => categories.id, { onDelete: 'cascade' }),
		groupId: integer('group_id').references(() => categoryGroups.id, { onDelete: 'cascade' }),
		isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
		createdAt: text('created_at')
			.notNull()
			.default(sql`(datetime('now'))`),
		updatedAt: text('updated_at')
			.notNull()
			.default(sql`(datetime('now'))`)
	},
	(t) => [index('idx_budgets_category').on(t.categoryId), index('idx_budgets_group').on(t.groupId)]
);

export const recurringSeries = sqliteTable('recurring_series', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	name: text('name').notNull(),
	displayIcon: text('display_icon'),
	displayColor: text('display_color'),
	amount: real('amount').notNull(),
	categoryId: integer('category_id').references(() => categories.id, { onDelete: 'set null' }),
	accountId: integer('account_id').references(() => accounts.id, { onDelete: 'set null' }),
	cadence: text('cadence', { enum: ['weekly', 'biweekly', 'monthly', 'custom_days'] }).notNull(),
	intervalDays: integer('interval_days'),
	dayOfMonth: integer('day_of_month'),
	startDate: text('start_date').notNull(),
	endDate: text('end_date'),
	isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
	notes: text('notes'),
	createdAt: text('created_at')
		.notNull()
		.default(sql`(datetime('now'))`),
	updatedAt: text('updated_at')
		.notNull()
		.default(sql`(datetime('now'))`)
});

export const recurringSkips = sqliteTable(
	'recurring_skips',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		recurringSeriesId: integer('recurring_series_id')
			.notNull()
			.references(() => recurringSeries.id, { onDelete: 'cascade' }),
		occurrenceDate: text('occurrence_date').notNull(),
		createdAt: text('created_at')
			.notNull()
			.default(sql`(datetime('now'))`)
	},
	(t) => [uniqueIndex('idx_recurring_skips_unique').on(t.recurringSeriesId, t.occurrenceDate)]
);

export const recurrenceCandidateFeedback = sqliteTable('recurrence_candidate_feedback', {
	candidateKey: text('candidate_key').primaryKey(),
	status: text('status', { enum: ['accepted', 'rejected'] }).notNull(),
	snapshotJson: text('snapshot_json').notNull(),
	updatedAt: text('updated_at')
		.notNull()
		.default(sql`(datetime('now'))`)
});

export const importBatches = sqliteTable('import_batches', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	filename: text('filename').notNull(),
	fileType: text('file_type', { enum: ['csv', 'ofx'] }).notNull(),
	accountId: integer('account_id').references(() => accounts.id, { onDelete: 'set null' }),
	importedAt: text('imported_at')
		.notNull()
		.default(sql`(datetime('now'))`),
	rowCount: integer('row_count').notNull(),
	columnMappingJson: text('column_mapping_json')
});

export const transactions = sqliteTable(
	'transactions',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		date: text('date').notNull(),
		amount: real('amount').notNull(),
		description: text('description').notNull(),
		originalDescription: text('original_description'),
		merchant: text('merchant'),
		categoryId: integer('category_id').references(() => categories.id, { onDelete: 'set null' }),
		accountId: integer('account_id').references(() => accounts.id, { onDelete: 'set null' }),
		notes: text('notes'),
		recurringSeriesId: integer('recurring_series_id').references(() => recurringSeries.id, {
			onDelete: 'set null'
		}),
		source: text('source', { enum: ['manual', 'import'] }).notNull(),
		importBatchId: integer('import_batch_id').references(() => importBatches.id, {
			onDelete: 'set null'
		}),
		dedupeFingerprint: text('dedupe_fingerprint'),
		createdAt: text('created_at')
			.notNull()
			.default(sql`(datetime('now'))`),
		updatedAt: text('updated_at')
			.notNull()
			.default(sql`(datetime('now'))`)
	},
	(t) => [
		index('idx_transactions_date').on(t.date),
		index('idx_transactions_category').on(t.categoryId),
		index('idx_transactions_account').on(t.accountId),
		index('idx_transactions_fingerprint').on(t.accountId, t.dedupeFingerprint),
		index('idx_transactions_series').on(t.recurringSeriesId)
	]
);
