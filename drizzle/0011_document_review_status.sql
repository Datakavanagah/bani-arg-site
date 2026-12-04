ALTER TABLE `fukatis_registrations` ADD COLUMN `document_review_status` text DEFAULT 'pending' NOT NULL;
--> statement-breakpoint
CREATE INDEX `idx_fukatis_registrations_document_review` ON `fukatis_registrations` (`document_review_status`,`created_at`);
