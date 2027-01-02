ALTER TABLE `locations` ADD `area` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `locations` ADD `radius_meters` integer DEFAULT 1000 NOT NULL;--> statement-breakpoint
ALTER TABLE `locations` ADD `search_area` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `locations` ADD `search_address` text DEFAULT '' NOT NULL;--> statement-breakpoint
UPDATE `locations` SET `search_label` = replace(`search_label`, 'ゖ', 'け'), `search_reading` = replace(`search_reading`, 'ゖ', 'け') WHERE instr(`search_label` || `search_reading`, 'ゖ') > 0;
