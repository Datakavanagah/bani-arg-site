ALTER TABLE readiness_sms_outbox ADD COLUMN delivery_status TEXT NOT NULL DEFAULT '';
ALTER TABLE readiness_sms_outbox ADD COLUMN delivery_code INTEGER;
ALTER TABLE readiness_sms_outbox ADD COLUMN delivery_checked_at TEXT;
ALTER TABLE document_sms_outbox ADD COLUMN delivery_status TEXT NOT NULL DEFAULT '';
ALTER TABLE document_sms_outbox ADD COLUMN delivery_code INTEGER;
ALTER TABLE document_sms_outbox ADD COLUMN delivery_checked_at TEXT;
