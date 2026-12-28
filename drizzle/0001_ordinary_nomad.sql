CREATE TABLE `topics` (
	`user_id` text NOT NULL,
	`key` text NOT NULL,
	`name` text NOT NULL,
	PRIMARY KEY(`user_id`, `key`)
);
