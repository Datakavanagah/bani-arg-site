CREATE TABLE document_sms_outbox (
 review_event_id TEXT PRIMARY KEY REFERENCES document_review_events(id),registration_id INTEGER NOT NULL REFERENCES fukatis_registrations(id),document_version INTEGER NOT NULL,decision TEXT NOT NULL CHECK(decision IN ('approved','rejected')),
 state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','sending','sent','failed','unknown','cancelled')),attempts INTEGER NOT NULL DEFAULT 0,lock_token TEXT NOT NULL DEFAULT '',lock_until INTEGER NOT NULL DEFAULT 0,error_code TEXT NOT NULL DEFAULT '',provider_reference TEXT NOT NULL DEFAULT '',sent_at TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_document_sms_owner ON document_sms_outbox(registration_id,created_at);
CREATE TRIGGER document_review_queue_sms AFTER INSERT ON document_review_events BEGIN
 INSERT INTO document_sms_outbox(review_event_id,registration_id,document_version,decision) VALUES(NEW.id,NEW.registration_id,NEW.document_version,NEW.decision);
END;
