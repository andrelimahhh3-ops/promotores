CREATE TABLE `oc_answers` (
	`id` int AUTO_INCREMENT NOT NULL,
	`run_id` int NOT NULL,
	`item_id` varchar(80) NOT NULL,
	`label` varchar(240) NOT NULL,
	`answer_type` varchar(32) NOT NULL,
	`state` enum('conform','nonconform','not_applicable','no_answer') NOT NULL DEFAULT 'no_answer',
	`value` text,
	`observation` text,
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `oc_answers_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `oc_checklists` (
	`id` int AUTO_INCREMENT NOT NULL,
	`title` varchar(160) NOT NULL,
	`description` text,
	`sector_id` int,
	`items_json` text NOT NULL,
	`active` boolean NOT NULL DEFAULT true,
	`created_by` int NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `oc_checklists_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `oc_evidence` (
	`id` int AUTO_INCREMENT NOT NULL,
	`owner_id` int NOT NULL,
	`target_kind` enum('finding','answer') NOT NULL,
	`target_id` int NOT NULL,
	`storage_key` varchar(500) NOT NULL,
	`file_name` varchar(180) NOT NULL,
	`mime_type` varchar(80) NOT NULL,
	`caption` varchar(500),
	`mark_json` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `oc_evidence_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `oc_findings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`kind` enum('inspection','nonconformity') NOT NULL,
	`user_id` int NOT NULL,
	`sector_id` int,
	`title` varchar(180) NOT NULL,
	`description` text NOT NULL,
	`location` varchar(180),
	`severity` enum('low','medium','high','critical') NOT NULL DEFAULT 'medium',
	`status` enum('open','in_progress','resolved') NOT NULL DEFAULT 'open',
	`observation` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `oc_findings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `oc_quality_ratings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`run_id` int NOT NULL,
	`evaluator_id` int NOT NULL,
	`rating` int NOT NULL,
	`comment` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `oc_quality_ratings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `oc_runs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`checklist_id` int NOT NULL,
	`user_id` int NOT NULL,
	`sector_id` int,
	`run_type` enum('opening','closing','ad_hoc') NOT NULL,
	`status` enum('in_progress','completed') NOT NULL DEFAULT 'in_progress',
	`snapshot_json` text NOT NULL,
	`started_at` timestamp NOT NULL DEFAULT (now()),
	`completed_at` timestamp,
	CONSTRAINT `oc_runs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `oc_sectors` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(100) NOT NULL,
	`active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `oc_sectors_id` PRIMARY KEY(`id`),
	CONSTRAINT `oc_sectors_name_unique` UNIQUE(`name`)
);
--> statement-breakpoint
CREATE TABLE `oc_sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`user_id` int NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`expires_at` timestamp NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `oc_sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `oc_sessions_token_hash_unique` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `oc_settings` (
	`key` varchar(80) NOT NULL,
	`value` text NOT NULL,
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `oc_settings_key` PRIMARY KEY(`key`)
);
--> statement-breakpoint
CREATE TABLE `oc_task_comments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`task_id` int NOT NULL,
	`user_id` int NOT NULL,
	`content` text NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `oc_task_comments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `oc_tasks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`title` varchar(180) NOT NULL,
	`description` text,
	`creator_id` int NOT NULL,
	`assigned_to_id` int NOT NULL,
	`sector_id` int,
	`due_date` timestamp,
	`priority` enum('low','normal','high','urgent') NOT NULL DEFAULT 'normal',
	`status` enum('pending','done','inconclusive') NOT NULL DEFAULT 'pending',
	`score` int NOT NULL DEFAULT 0,
	`completed_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `oc_tasks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `oc_users` (
	`id` int AUTO_INCREMENT NOT NULL,
	`username` varchar(48) NOT NULL,
	`display_name` varchar(120) NOT NULL,
	`password_hash` varchar(255) NOT NULL,
	`role` enum('administrator','supervisor','operational') NOT NULL,
	`active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`last_signed_in` timestamp,
	CONSTRAINT `oc_users_id` PRIMARY KEY(`id`),
	CONSTRAINT `oc_users_username_unique` UNIQUE(`username`)
);
