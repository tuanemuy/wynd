CREATE TABLE `addresses` (
	`id` integer PRIMARY KEY NOT NULL,
	`address` text NOT NULL,
	`address_key` text NOT NULL,
	`lat` real NOT NULL,
	`lng` real NOT NULL
);
--> statement-breakpoint
CREATE INDEX `addresses_key` ON `addresses` (`address_key`);--> statement-breakpoint
CREATE INDEX `reports_status` ON `reports` (`status`,`created_at`,`id`);--> statement-breakpoint
CREATE INDEX `stores_review` ON `stores` (`review`);--> statement-breakpoint
CREATE INDEX `stores_merged_into` ON `stores` (`merged_into`);