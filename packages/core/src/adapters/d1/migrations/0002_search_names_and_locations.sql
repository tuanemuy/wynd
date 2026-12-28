CREATE TABLE `locations` (
	`id` integer PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`label` text NOT NULL,
	`search_label` text NOT NULL,
	`search_reading` text NOT NULL,
	`lat` real NOT NULL,
	`lng` real NOT NULL
);
--> statement-breakpoint
ALTER TABLE `stores` ADD `search_name` text;