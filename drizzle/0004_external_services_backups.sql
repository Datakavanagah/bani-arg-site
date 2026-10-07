CREATE TABLE IF NOT EXISTS external_service_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  payment_name TEXT NOT NULL DEFAULT '',
  payment_api_url TEXT NOT NULL DEFAULT '',
  payment_api_key_encrypted TEXT NOT NULL DEFAULT '',
  sms_name TEXT NOT NULL DEFAULT '',
  sms_api_url TEXT NOT NULL DEFAULT '',
  sms_sender TEXT NOT NULL DEFAULT '',
  sms_api_key_encrypted TEXT NOT NULL DEFAULT '',
  backup_email TEXT NOT NULL DEFAULT '',
  backup_daily_enabled INTEGER NOT NULL DEFAULT 0 CHECK (backup_daily_enabled IN (0,1)),
  resend_api_key_encrypted TEXT NOT NULL DEFAULT '',
  resend_from_email TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
INSERT OR IGNORE INTO external_service_settings (id) VALUES (1);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS backup_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  trigger_type TEXT NOT NULL CHECK (trigger_type IN ('cron','test','manual-download')),
  status TEXT NOT NULL CHECK (status IN ('running','success','failed','skipped')),
  file_size INTEGER NOT NULL DEFAULT 0,
  email_sent INTEGER NOT NULL DEFAULT 0 CHECK (email_sent IN (0,1)),
  error_message TEXT NOT NULL DEFAULT '',
  started_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  finished_at TEXT
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_backup_runs_started ON backup_runs(started_at);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS backup_locks (
  lock_name TEXT PRIMARY KEY,
  owner_token TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
