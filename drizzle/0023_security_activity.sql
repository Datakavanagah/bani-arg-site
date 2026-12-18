CREATE TABLE security_events (id INTEGER PRIMARY KEY AUTOINCREMENT, actor_kind TEXT NOT NULL, actor_id TEXT NOT NULL, action TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX security_events_owner ON security_events(actor_kind,actor_id,id);
CREATE TABLE notification_reads (username TEXT PRIMARY KEY, notification_id INTEGER NOT NULL DEFAULT 0, support_id INTEGER NOT NULL DEFAULT 0);

CREATE TRIGGER security_events_no_update BEFORE UPDATE ON security_events BEGIN SELECT RAISE(ABORT,'security_event_immutable'); END;
CREATE TRIGGER security_events_no_delete BEFORE DELETE ON security_events BEGIN SELECT RAISE(ABORT,'security_event_immutable'); END;
