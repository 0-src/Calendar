CREATE TABLE `recurring_skips` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`recurring_series_id` integer NOT NULL,
	`occurrence_date` text NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`recurring_series_id`) REFERENCES `recurring_series`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_recurring_skips_unique` ON `recurring_skips` (`recurring_series_id`,`occurrence_date`);