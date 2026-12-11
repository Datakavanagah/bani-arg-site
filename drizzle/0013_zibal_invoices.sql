ALTER TABLE fukatis_registrations ADD COLUMN consultation_required INTEGER NOT NULL DEFAULT 0;
CREATE TABLE payment_invoices (
  id TEXT PRIMARY KEY,
  registration_id INTEGER NOT NULL REFERENCES fukatis_registrations(id),
  kind TEXT NOT NULL DEFAULT 'installment' CHECK(kind IN ('installment','registration_prepayment','consultation')),
  title TEXT NOT NULL,
  amount_rial INTEGER NOT NULL CHECK(amount_rial > 1000),
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','paid','cancelled')),
  paid_transaction_id INTEGER UNIQUE,
  request_lock_token TEXT NOT NULL DEFAULT '',
  request_lock_until INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_invoice_user ON payment_invoices(registration_id,created_at);
CREATE UNIQUE INDEX idx_registration_prepayment ON payment_invoices(registration_id) WHERE kind='registration_prepayment';
CREATE UNIQUE INDEX idx_consultation_invoice ON payment_invoices(registration_id) WHERE kind='consultation';
ALTER TABLE payment_transactions ADD COLUMN invoice_id TEXT REFERENCES payment_invoices(id);
ALTER TABLE payment_transactions ADD COLUMN order_id TEXT NOT NULL DEFAULT '';
ALTER TABLE payment_transactions ADD COLUMN is_test INTEGER NOT NULL DEFAULT 0;
ALTER TABLE payment_transactions ADD COLUMN merchant_fingerprint TEXT NOT NULL DEFAULT '';
ALTER TABLE payment_transactions ADD COLUMN error_code TEXT NOT NULL DEFAULT '';
ALTER TABLE payment_transactions ADD COLUMN verification_lock_token TEXT NOT NULL DEFAULT '';
ALTER TABLE payment_transactions ADD COLUMN verification_lock_until INTEGER NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX idx_payment_order ON payment_transactions(order_id) WHERE order_id<>'';
CREATE INDEX idx_payment_invoice ON payment_transactions(invoice_id,status);
