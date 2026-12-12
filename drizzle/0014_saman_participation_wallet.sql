ALTER TABLE fukatis_registrations ADD COLUMN registration_flow TEXT NOT NULL DEFAULT 'legacy';
-- Compatibility row for the existing NOT NULL FK. Never used to reserve/allocate units.
INSERT INTO fukatis_property_inventory(code,label,area_m2,deposit_toman,capacity,reserved)
VALUES('PARTICIPATION','پیش‌ثبت‌نام مشارکت',0,0,200,0);
ALTER TABLE payment_invoices ADD COLUMN purpose TEXT NOT NULL DEFAULT '';
ALTER TABLE payment_invoices ADD COLUMN request_key TEXT NOT NULL DEFAULT '';
CREATE UNIQUE INDEX idx_invoice_request_key ON payment_invoices(registration_id,request_key) WHERE request_key<>'';
CREATE TABLE participation_declarations (
  registration_id INTEGER PRIMARY KEY REFERENCES fukatis_registrations(id),
  version TEXT NOT NULL,
  body TEXT NOT NULL,
  signature_object_key TEXT NOT NULL,
  accepted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TRIGGER declaration_immutable BEFORE UPDATE ON participation_declarations BEGIN SELECT RAISE(ABORT,'declaration_immutable'); END;
CREATE TABLE readiness_sms_outbox (
  registration_id INTEGER PRIMARY KEY REFERENCES participation_declarations(registration_id),
  state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','sending','sent','failed','unknown')),
  attempts INTEGER NOT NULL DEFAULT 0,
  lock_until INTEGER NOT NULL DEFAULT 0,
  lock_token TEXT NOT NULL DEFAULT '',
  error_code TEXT NOT NULL DEFAULT '',
  provider_reference TEXT NOT NULL DEFAULT '',
  sent_at TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE wallet_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  registration_id INTEGER NOT NULL REFERENCES fukatis_registrations(id),
  invoice_id TEXT NOT NULL UNIQUE REFERENCES payment_invoices(id),
  payment_transaction_id INTEGER NOT NULL UNIQUE REFERENCES payment_transactions(id),
  amount_rial INTEGER NOT NULL CHECK(amount_rial>0 AND amount_rial<=100000000000000),
  created_at_epoch INTEGER NOT NULL DEFAULT (unixepoch()),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_wallet_owner ON wallet_ledger(registration_id,created_at_epoch);
CREATE TRIGGER wallet_credit_verified BEFORE INSERT ON wallet_ledger
WHEN NOT EXISTS(SELECT 1 FROM payment_transactions t JOIN payment_invoices i ON i.id=t.invoice_id
  WHERE t.id=NEW.payment_transaction_id AND i.id=NEW.invoice_id AND i.purpose='wallet_topup'
  AND i.registration_id=NEW.registration_id AND t.registration_id=NEW.registration_id
  AND i.status='paid' AND i.paid_transaction_id=t.id AND t.status='paid' AND t.is_test=0
  AND t.provider='zibal' AND t.amount_rial=NEW.amount_rial AND i.amount_rial=NEW.amount_rial)
BEGIN SELECT RAISE(ABORT,'wallet_payment_not_verified'); END;
CREATE TRIGGER wallet_balance_limit BEFORE INSERT ON wallet_ledger
WHEN COALESCE((SELECT SUM(amount_rial) FROM wallet_ledger WHERE registration_id=NEW.registration_id),0)+NEW.amount_rial>100000000000000
BEGIN SELECT RAISE(ABORT,'wallet_balance_limit'); END;
CREATE TRIGGER wallet_immutable_update BEFORE UPDATE ON wallet_ledger BEGIN SELECT RAISE(ABORT,'wallet_immutable'); END;
CREATE TRIGGER wallet_immutable_delete BEFORE DELETE ON wallet_ledger BEGIN SELECT RAISE(ABORT,'wallet_immutable'); END;
