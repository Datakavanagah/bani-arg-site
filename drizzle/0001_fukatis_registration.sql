CREATE TABLE `fukatis_property_inventory` (
	`code` text PRIMARY KEY NOT NULL,
	`label` text NOT NULL,
	`area_m2` integer NOT NULL,
	`deposit_toman` integer NOT NULL,
	`capacity` integer DEFAULT 0 NOT NULL,
	`reserved` integer DEFAULT 0 NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
INSERT INTO `fukatis_property_inventory` (`code`,`label`,`area_m2`,`deposit_toman`,`capacity`,`reserved`) VALUES
	('A','نوع A | جدول ۱ | ۲۲۰ متر',220,600000000,9,0),
	('B','نوع B | جدول ۲ | ۳۰۰ متر',300,900000000,7,0),
	('C','نوع C | جدول ۳ | ۴۲۰ متر',420,1300000000,5,0),
	('D','نوع D | جدول ۴ | ۵۲۰ متر',520,1800000000,4,0);
--> statement-breakpoint
CREATE TABLE `fukatis_registrations` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`tracking_code` text NOT NULL,
	`full_name` text NOT NULL,
	`phone` text NOT NULL,
	`username` text NOT NULL,
	`password_hash` text NOT NULL,
	`national_id` text NOT NULL,
	`license_number` text NOT NULL,
	`property_type` text NOT NULL,
	`property_label` text NOT NULL,
	`bank_loan` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'pending_verification' NOT NULL,
	`identity_object_key` text DEFAULT '' NOT NULL,
	`license_object_key` text DEFAULT '' NOT NULL,
	`signature_object_key` text DEFAULT '' NOT NULL,
	`verified_at` text,
	`signed_at` text,
	`admin_notes` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`property_type`) REFERENCES `fukatis_property_inventory`(`code`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `fukatis_registrations_tracking_unique` ON `fukatis_registrations` (`tracking_code`);--> statement-breakpoint
CREATE UNIQUE INDEX `fukatis_registrations_username_unique` ON `fukatis_registrations` (`username`);--> statement-breakpoint
CREATE UNIQUE INDEX `fukatis_registrations_phone_unique` ON `fukatis_registrations` (`phone`);--> statement-breakpoint
CREATE UNIQUE INDEX `fukatis_registrations_national_id_unique` ON `fukatis_registrations` (`national_id`);--> statement-breakpoint
CREATE INDEX `idx_fukatis_registrations_status` ON `fukatis_registrations` (`status`,`created_at`);
