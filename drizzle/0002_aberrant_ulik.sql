CREATE TABLE `dismissed_suggestions` (
	`normalized_description` text PRIMARY KEY NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL
);
