CREATE TABLE IF NOT EXISTS fukatis_site_config_revisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  config_json TEXT NOT NULL,
  revision_note TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL DEFAULT 'admin',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_fukatis_site_config_revisions_created ON fukatis_site_config_revisions(created_at);

CREATE TABLE IF NOT EXISTS fukatis_license_codes (
  license_code TEXT PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','disabled')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS fukatis_contracts (
  tracking_code TEXT PRIMARY KEY,
  registration_id INTEGER NOT NULL REFERENCES fukatis_registrations(id),
  created_by TEXT NOT NULL DEFAULT 'admin',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS fukatis_notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  target_username TEXT,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  created_by TEXT NOT NULL DEFAULT 'admin',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_fukatis_notifications_target ON fukatis_notifications(target_username,created_at);
