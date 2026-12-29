CREATE TABLE `places` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`name_key` text NOT NULL,
	`address` text NOT NULL,
	`address_key` text NOT NULL,
	`lat` real NOT NULL,
	`lng` real NOT NULL,
	`type` text,
	`links` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `places_name` ON `places` (`name_key`);--> statement-breakpoint
CREATE INDEX `places_address` ON `places` (`address_key`);--> statement-breakpoint
CREATE INDEX `stores_place_ref` ON `stores` (`place_ref`);