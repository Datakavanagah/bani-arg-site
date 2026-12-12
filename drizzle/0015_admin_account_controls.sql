ALTER TABLE fukatis_registrations ADD COLUMN archived_at TEXT;
ALTER TABLE fukatis_registrations ADD COLUMN archive_reason TEXT NOT NULL DEFAULT '';
ALTER TABLE fukatis_registrations ADD COLUMN archive_actor TEXT NOT NULL DEFAULT '';
CREATE TABLE account_admin_events (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 registration_id INTEGER NOT NULL REFERENCES fukatis_registrations(id),
 action TEXT NOT NULL,reason TEXT NOT NULL,actor TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TRIGGER account_events_immutable_update BEFORE UPDATE ON account_admin_events BEGIN SELECT RAISE(ABORT,'account_event_immutable'); END;
CREATE TRIGGER account_events_immutable_delete BEFORE DELETE ON account_admin_events BEGIN SELECT RAISE(ABORT,'account_event_immutable'); END;
CREATE TABLE wallet_adjustments (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 registration_id INTEGER NOT NULL REFERENCES fukatis_registrations(id),
 request_key TEXT NOT NULL UNIQUE,
 amount_rial INTEGER NOT NULL CHECK(amount_rial<0 AND amount_rial>=-100000000000000),
 expected_balance_rial INTEGER NOT NULL CHECK(expected_balance_rial>0),
 reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 8 AND 500),
 actor TEXT NOT NULL CHECK(length(actor)>0),
 created_at_epoch INTEGER NOT NULL DEFAULT (unixepoch()),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_adjustments_owner ON wallet_adjustments(registration_id,id);
CREATE VIEW wallet_entries AS
 SELECT id,registration_id,amount_rial,created_at_epoch,created_at,payment_transaction_id,'gateway' kind,'' reason FROM wallet_ledger
 UNION ALL
 SELECT id,registration_id,amount_rial,created_at_epoch,created_at,NULL payment_transaction_id,'adjustment' kind,reason FROM wallet_adjustments;
CREATE TRIGGER adjustment_valid BEFORE INSERT ON wallet_adjustments
WHEN NEW.expected_balance_rial<>COALESCE((SELECT SUM(amount_rial) FROM wallet_entries WHERE registration_id=NEW.registration_id),0)
 OR NEW.expected_balance_rial+NEW.amount_rial<0
 OR NOT EXISTS(SELECT 1 FROM fukatis_registrations WHERE id=NEW.registration_id AND archived_at IS NULL)
 OR EXISTS(SELECT 1 FROM payment_transactions WHERE registration_id=NEW.registration_id AND provider='zibal' AND status IN ('created','redirected'))
 OR EXISTS(SELECT 1 FROM payment_invoices WHERE registration_id=NEW.registration_id AND request_lock_until>unixepoch())
BEGIN SELECT RAISE(ABORT,'wallet_adjustment_conflict'); END;
CREATE TRIGGER adjustment_immutable_update BEFORE UPDATE ON wallet_adjustments BEGIN SELECT RAISE(ABORT,'adjustment_immutable'); END;
CREATE TRIGGER adjustment_immutable_delete BEFORE DELETE ON wallet_adjustments BEGIN SELECT RAISE(ABORT,'adjustment_immutable'); END;
CREATE TRIGGER adjustment_audit AFTER INSERT ON wallet_adjustments BEGIN
 INSERT INTO audit_events(actor_type,actor_id,action,target_type,target_id) VALUES('admin',NEW.actor,'wallet_adjustment','wallet_adjustment',CAST(NEW.id AS TEXT)); END;
DROP TRIGGER wallet_balance_limit;
CREATE TRIGGER wallet_balance_limit BEFORE INSERT ON wallet_ledger
WHEN COALESCE((SELECT SUM(amount_rial) FROM wallet_entries WHERE registration_id=NEW.registration_id),0)+NEW.amount_rial>100000000000000
BEGIN SELECT RAISE(ABORT,'wallet_balance_limit'); END;
CREATE TRIGGER account_archive_valid BEFORE UPDATE OF archived_at ON fukatis_registrations
WHEN OLD.archived_at IS NULL AND NEW.archived_at IS NOT NULL AND
 (COALESCE((SELECT SUM(amount_rial) FROM wallet_entries WHERE registration_id=NEW.id),0)<>0 OR EXISTS(SELECT 1 FROM payment_transactions WHERE registration_id=NEW.id AND provider='zibal' AND status IN ('created','redirected')) OR EXISTS(SELECT 1 FROM payment_invoices WHERE registration_id=NEW.id AND request_lock_until>unixepoch()))
BEGIN SELECT RAISE(ABORT,'account_has_balance_or_pending_payment'); END;
CREATE TRIGGER account_archive_audit AFTER UPDATE OF archived_at ON fukatis_registrations
WHEN OLD.archived_at IS NOT NEW.archived_at BEGIN
 INSERT INTO account_admin_events(registration_id,action,reason,actor) VALUES(NEW.id,CASE WHEN NEW.archived_at IS NULL THEN 'restore' ELSE 'archive' END,NEW.archive_reason,NEW.archive_actor);
 INSERT INTO audit_events(actor_type,actor_id,action,target_type,target_id) VALUES('admin',NEW.archive_actor,CASE WHEN NEW.archived_at IS NULL THEN 'account_restored' ELSE 'account_archived' END,'registration',CAST(NEW.id AS TEXT)); END;
