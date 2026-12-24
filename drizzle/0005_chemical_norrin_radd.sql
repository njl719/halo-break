CREATE TABLE `pulse` (
	`bucket` text PRIMARY KEY NOT NULL,
	`day` integer NOT NULL,
	`topic` integer NOT NULL,
	`votes` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE INDEX `pulse_day` ON `pulse` (`day`);--> statement-breakpoint
ALTER TABLE `rooms` ADD `seconds` integer DEFAULT 120 NOT NULL;--> statement-breakpoint
ALTER TABLE `rooms` ADD `pool` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `rooms` ADD `supply` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `rooms` ADD `curve` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `rooms` ADD `wave` integer DEFAULT -1 NOT NULL;--> statement-breakpoint
ALTER TABLE `rooms` ADD `collector` text;--> statement-breakpoint
ALTER TABLE `rooms` ADD `collected` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `rooms` ADD `pickKey` text;--> statement-breakpoint
ALTER TABLE `rooms` ADD `lastRule` text;--> statement-breakpoint
ALTER TABLE `seats` ADD `noted` integer DEFAULT 0 NOT NULL;