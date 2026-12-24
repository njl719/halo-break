CREATE TABLE `rooms` (
	`code` text PRIMARY KEY NOT NULL,
	`mode` text NOT NULL,
	`turn` integer DEFAULT 0 NOT NULL,
	`began` integer DEFAULT 0 NOT NULL,
	`ends` integer DEFAULT 0 NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `room_created` ON `rooms` (`created`);--> statement-breakpoint
CREATE TABLE `seats` (
	`pid` text PRIMARY KEY NOT NULL,
	`secret` text NOT NULL,
	`room` text NOT NULL,
	`link` text NOT NULL,
	`nick` text NOT NULL,
	`team` integer NOT NULL,
	`suit` integer NOT NULL,
	`direct` integer NOT NULL,
	`joined` integer NOT NULL,
	`seen` integer NOT NULL,
	`turn` integer NOT NULL,
	`ready` integer DEFAULT 0 NOT NULL,
	`seq` integer DEFAULT 0 NOT NULL,
	`pose` text,
	`ts` integer DEFAULT 0 NOT NULL,
	`hp` integer DEFAULT 100 NOT NULL,
	`born` integer DEFAULT 0 NOT NULL,
	`shield` integer DEFAULT 0 NOT NULL,
	`kills` integer DEFAULT 0 NOT NULL,
	`deaths` integer DEFAULT 0 NOT NULL,
	`damage` integer DEFAULT 0 NOT NULL,
	`lastShot` integer DEFAULT 0 NOT NULL,
	`bullet` integer DEFAULT 0 NOT NULL,
	`source` text,
	`wound` integer DEFAULT 0 NOT NULL,
	`weapon` integer,
	`head` integer,
	FOREIGN KEY (`room`) REFERENCES `rooms`(`code`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `seats_secret_unique` ON `seats` (`secret`);--> statement-breakpoint
CREATE INDEX `seat_room` ON `seats` (`room`,`seen`);--> statement-breakpoint
CREATE TABLE `wires` (
	`pair` text PRIMARY KEY NOT NULL,
	`sender` text NOT NULL,
	`recipient` text NOT NULL,
	`offer` text NOT NULL,
	`stamp` integer NOT NULL,
	FOREIGN KEY (`sender`) REFERENCES `seats`(`pid`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`recipient`) REFERENCES `seats`(`pid`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `mailbox` ON `wires` (`recipient`,`stamp`);