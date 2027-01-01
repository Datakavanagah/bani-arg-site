CREATE TABLE IF NOT EXISTS shahrak_human_checks (
 id TEXT PRIMARY KEY, action TEXT NOT NULL, answer TEXT NOT NULL, expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS shahrak_checks_expiry ON shahrak_human_checks(expires);
