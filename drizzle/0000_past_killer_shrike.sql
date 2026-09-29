CREATE TABLE `feed_cache` (
	`url` text PRIMARY KEY NOT NULL,
	`articles` text NOT NULL,
	`fetched_at` integer NOT NULL,
	`error` text
);
--> statement-breakpoint
CREATE TABLE `feeds` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`url` text NOT NULL,
	`name` text NOT NULL,
	`category` text NOT NULL,
	`kind` text DEFAULT 'Custom source' NOT NULL,
	`enabled` integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `feeds_user_url` ON `feeds` (`user_id`,`url`);--> statement-breakpoint
CREATE TABLE `interactions` (
	`user_id` text NOT NULL,
	`url` text NOT NULL,
	`article` text NOT NULL,
	`opened_at` integer DEFAULT 0 NOT NULL,
	`liked` integer DEFAULT 0 NOT NULL,
	`saved` integer DEFAULT 0 NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `url`)
);
--> statement-breakpoint
CREATE TABLE `preferences` (
	`user_id` text PRIMARY KEY NOT NULL,
	`learning` integer DEFAULT 1 NOT NULL,
	`initialized` integer DEFAULT 0 NOT NULL
);
