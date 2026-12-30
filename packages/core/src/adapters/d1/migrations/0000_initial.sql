CREATE TABLE `login_links` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`requested_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`used_at` integer
);
--> statement-breakpoint
CREATE TABLE `reports` (
	`id` text PRIMARY KEY NOT NULL,
	`store_id` text NOT NULL,
	`kind` text NOT NULL,
	`status` text NOT NULL,
	`created_at` integer NOT NULL,
	`version` integer NOT NULL,
	FOREIGN KEY (`store_id`) REFERENCES `stores`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `reports_store` ON `reports` (`store_id`);--> statement-breakpoint
CREATE TABLE `saves` (
	`user_id` text NOT NULL,
	`store_id` text NOT NULL,
	`saved_at` integer NOT NULL,
	`visits` text NOT NULL,
	`memo` text,
	PRIMARY KEY(`user_id`, `store_id`),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`store_id`) REFERENCES `stores`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `saves_store` ON `saves` (`store_id`);--> statement-breakpoint
CREATE TABLE `store_links` (
	`key` text PRIMARY KEY NOT NULL,
	`store_id` text NOT NULL,
	FOREIGN KEY (`store_id`) REFERENCES `stores`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `store_links_store` ON `store_links` (`store_id`);--> statement-breakpoint
CREATE TABLE `stores` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`status` text,
	`review` text,
	`was_closed` integer,
	`name` text,
	`address` text,
	`lat` real,
	`lng` real,
	`category` text,
	`links` text,
	`icon_key` text,
	`bio` text,
	`place_ref` text,
	`favored` integer,
	`owner_provider` text,
	`owner_account_id` text,
	`owner_link_key` text,
	`photo_key` text,
	`created_at` integer,
	`merged_into` text,
	`version` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `stores_owner` ON `stores` (`owner_provider`,`owner_account_id`);--> statement-breakpoint
CREATE TABLE `surveys` (
	`id` text PRIMARY KEY NOT NULL,
	`center_lat` real NOT NULL,
	`center_lng` real NOT NULL,
	`radius_meters` integer NOT NULL,
	`started_at` integer NOT NULL,
	`status` text NOT NULL,
	`page_token` text,
	`version` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `_uow_guard` (
	`holds` integer NOT NULL,
	`keeps` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text,
	`role` text,
	`created_at` integer NOT NULL,
	CONSTRAINT "users_role" CHECK(("users"."email" IS NULL AND "users"."role" IS NULL) OR ("users"."email" IS NOT NULL AND "users"."role" IS NOT NULL AND "users"."role" IN ('member', 'admin')))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);