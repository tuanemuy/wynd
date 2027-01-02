ALTER TABLE `locations` ADD `area` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `locations` ADD `radius_meters` integer DEFAULT 1000 NOT NULL;--> statement-breakpoint
ALTER TABLE `locations` ADD `search_area` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `locations` ADD `search_address` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `locations` ADD `search_area_reading` text DEFAULT '' NOT NULL;