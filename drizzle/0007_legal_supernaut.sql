ALTER TABLE `transactions` ADD `original_description` text;
--> statement-breakpoint
UPDATE `transactions`
SET `original_description` = `description`
WHERE `source` = 'import';
