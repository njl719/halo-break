CREATE TABLE `pilots` (
	`id` text PRIMARY KEY NOT NULL,
	`nick` text NOT NULL,
	`best` integer DEFAULT -1 NOT NULL,
	`kills` integer DEFAULT 0 NOT NULL,
	`accuracy` integer DEFAULT 0 NOT NULL,
	`reached` integer DEFAULT 0 NOT NULL,
	`ticket` text,
	`started` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `ranking` ON `pilots` (`best`,`reached`);