CREATE TABLE profile_phone_challenges (
 id INTEGER PRIMARY KEY AUTOINCREMENT,purpose TEXT NOT NULL CHECK(purpose='admin_profile_phone'),subject_id TEXT NOT NULL,destination TEXT NOT NULL,code_hash TEXT NOT NULL,attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts>=0),expires_at INTEGER NOT NULL,consumed_at TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_profile_phone_challenge ON profile_phone_challenges(subject_id,id);
ALTER TABLE fukatis_registrations ADD COLUMN profile_version INTEGER NOT NULL DEFAULT 1;
CREATE TABLE account_profile_events (
 id TEXT PRIMARY KEY,registration_id INTEGER NOT NULL REFERENCES fukatis_registrations(id),
 previous_version INTEGER NOT NULL,old_data TEXT NOT NULL CHECK(json_valid(old_data)),new_data TEXT NOT NULL CHECK(json_valid(new_data)),
 reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 8 AND 500),actor TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(registration_id,previous_version)
);
CREATE TRIGGER profile_edit_valid BEFORE INSERT ON account_profile_events
WHEN NOT EXISTS(SELECT 1 FROM fukatis_registrations WHERE id=NEW.registration_id AND archived_at IS NULL AND profile_version=NEW.previous_version)
 OR EXISTS(SELECT 1 FROM payment_transactions WHERE registration_id=NEW.registration_id AND provider='zibal' AND status IN ('created','redirected'))
 OR EXISTS(SELECT 1 FROM payment_invoices WHERE registration_id=NEW.registration_id AND request_lock_until>unixepoch())
BEGIN SELECT RAISE(ABORT,'profile_edit_conflict'); END;
CREATE TRIGGER profile_edit_apply AFTER INSERT ON account_profile_events BEGIN
 UPDATE fukatis_registrations SET
 full_name=json_extract(NEW.new_data,'$.full_name'),phone=json_extract(NEW.new_data,'$.phone'),national_id=json_extract(NEW.new_data,'$.national_id'),
 license_number=json_extract(NEW.new_data,'$.license_number'),bank_loan=json_extract(NEW.new_data,'$.bank_loan'),
 document_review_status=CASE WHEN json_extract(NEW.old_data,'$.full_name')<>json_extract(NEW.new_data,'$.full_name') OR json_extract(NEW.old_data,'$.national_id')<>json_extract(NEW.new_data,'$.national_id') OR json_extract(NEW.old_data,'$.license_number')<>json_extract(NEW.new_data,'$.license_number') THEN CASE WHEN signed_at IS NOT NULL THEN 'rejected' ELSE 'pending' END ELSE document_review_status END,
 document_rejection_reason=CASE WHEN json_extract(NEW.old_data,'$.full_name')<>json_extract(NEW.new_data,'$.full_name') OR json_extract(NEW.old_data,'$.national_id')<>json_extract(NEW.new_data,'$.national_id') OR json_extract(NEW.old_data,'$.license_number')<>json_extract(NEW.new_data,'$.license_number') THEN 'اطلاعات هویتی یا جواز توسط مدیریت اصلاح شد؛ مدارک منطبق با اطلاعات جدید را برای بازبینی ارسال کنید.' ELSE document_rejection_reason END,
 document_version=document_version+CASE WHEN json_extract(NEW.old_data,'$.full_name')<>json_extract(NEW.new_data,'$.full_name') OR json_extract(NEW.old_data,'$.national_id')<>json_extract(NEW.new_data,'$.national_id') OR json_extract(NEW.old_data,'$.license_number')<>json_extract(NEW.new_data,'$.license_number') THEN 1 ELSE 0 END,
 status=CASE WHEN status='approved' AND (json_extract(NEW.old_data,'$.full_name')<>json_extract(NEW.new_data,'$.full_name') OR json_extract(NEW.old_data,'$.national_id')<>json_extract(NEW.new_data,'$.national_id') OR json_extract(NEW.old_data,'$.license_number')<>json_extract(NEW.new_data,'$.license_number')) THEN 'reviewing' ELSE status END,
 profile_version=profile_version+1,session_version=session_version+1,updated_at=CURRENT_TIMESTAMP WHERE id=NEW.registration_id;
 UPDATE verification_challenges SET consumed_at=CURRENT_TIMESTAMP WHERE consumed_at IS NULL AND (subject_id=CAST(NEW.registration_id AS TEXT) OR subject_id LIKE CAST(NEW.registration_id AS TEXT)||':%');
 UPDATE profile_phone_challenges SET consumed_at=CURRENT_TIMESTAMP WHERE consumed_at IS NULL AND subject_id LIKE CAST(NEW.registration_id AS TEXT)||':%';
 INSERT INTO fukatis_notifications(target_username,title,body) SELECT username,'اطلاعات حساب شما اصلاح شد','مدیریت اطلاعات پرونده را با دلیل زیر اصلاح کرد: '||NEW.reason||char(10)||'اطلاعات جدید را بررسی کنید؛ اگر مدارک نیاز به اصلاح داشته باشند، از بخش بررسی و اصلاح مدارک اقدام کنید. فرم امضاشدهٔ قبلی و سوابق مالی بازنویسی نشده‌اند.' FROM fukatis_registrations WHERE id=NEW.registration_id;
 INSERT INTO audit_events(actor_type,actor_id,action,target_type,target_id) VALUES('admin',NEW.actor,'account_profile_updated','registration',CAST(NEW.registration_id AS TEXT));
END;
CREATE TRIGGER profile_events_immutable_update BEFORE UPDATE ON account_profile_events BEGIN SELECT RAISE(ABORT,'profile_history_immutable'); END;
CREATE TRIGGER profile_events_immutable_delete BEFORE DELETE ON account_profile_events BEGIN SELECT RAISE(ABORT,'profile_history_immutable'); END;
