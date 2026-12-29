CREATE TABLE `owner_sessions` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`provider` text NOT NULL,
	`account_id` text NOT NULL,
	`handle` text NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL
);
