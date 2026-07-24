CREATE TABLE `recurrence_candidate_feedback` (
	`candidate_key` text PRIMARY KEY NOT NULL,
	`status` text NOT NULL,
	`snapshot_json` text NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL
);
