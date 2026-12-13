ALTER TABLE fukatis_registrations ADD COLUMN terms_version TEXT;
ALTER TABLE fukatis_registrations ADD COLUMN terms_accepted_at TEXT;
CREATE TABLE support_messages (
 id INTEGER PRIMARY KEY AUTOINCREMENT,registration_id INTEGER NOT NULL REFERENCES fukatis_registrations(id),
 sender TEXT NOT NULL CHECK(sender IN ('user','admin')),body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 2000),
 request_key TEXT NOT NULL UNIQUE,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_support_owner ON support_messages(registration_id,id);
