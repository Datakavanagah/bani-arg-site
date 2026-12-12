ALTER TABLE fukatis_registrations ADD COLUMN document_version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE fukatis_registrations ADD COLUMN document_rejection_reason TEXT NOT NULL DEFAULT '';
CREATE TABLE document_review_events (
 id TEXT PRIMARY KEY,registration_id INTEGER NOT NULL REFERENCES fukatis_registrations(id),
 document_version INTEGER NOT NULL,decision TEXT NOT NULL CHECK(decision IN ('approved','rejected')),
 reason TEXT NOT NULL,actor TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK(decision<>'rejected' OR length(trim(reason)) BETWEEN 8 AND 500)
);
CREATE TRIGGER document_review_valid BEFORE INSERT ON document_review_events
WHEN NOT EXISTS(SELECT 1 FROM fukatis_registrations WHERE id=NEW.registration_id AND archived_at IS NULL AND signed_at IS NOT NULL AND document_review_status='pending' AND document_version=NEW.document_version)
BEGIN SELECT RAISE(ABORT,'document_review_conflict'); END;
CREATE TRIGGER document_review_apply AFTER INSERT ON document_review_events BEGIN
 UPDATE fukatis_registrations SET document_review_status=NEW.decision,document_rejection_reason=CASE WHEN NEW.decision='rejected' THEN NEW.reason ELSE '' END,updated_at=CURRENT_TIMESTAMP WHERE id=NEW.registration_id;
 INSERT INTO fukatis_notifications(target_username,title,body) SELECT username,CASE WHEN NEW.decision='rejected' THEN 'مدارک شما نیاز به اصلاح دارد' ELSE 'مدارک شما تأیید شد' END,CASE WHEN NEW.decision='rejected' THEN 'دلیل رد مدارک: '||NEW.reason||char(10)||'از بخش اصلاح مدارک در پنل، فایل صحیح را دوباره بارگذاری کنید.' ELSE 'مدارک ارسالی شما توسط مدیریت تأیید شد.' END FROM fukatis_registrations WHERE id=NEW.registration_id;
 INSERT INTO audit_events(actor_type,actor_id,action,target_type,target_id) VALUES('admin',NEW.actor,'document_'||NEW.decision,'registration',CAST(NEW.registration_id AS TEXT)); END;
CREATE TABLE document_upload_revisions (
 id TEXT PRIMARY KEY,registration_id INTEGER NOT NULL REFERENCES fukatis_registrations(id),previous_version INTEGER NOT NULL,
 old_identity_key TEXT NOT NULL,old_license_key TEXT NOT NULL,new_identity_key TEXT NOT NULL,new_license_key TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(registration_id,previous_version)
);
CREATE TRIGGER document_revision_valid BEFORE INSERT ON document_upload_revisions
WHEN NOT EXISTS(SELECT 1 FROM fukatis_registrations WHERE id=NEW.registration_id AND archived_at IS NULL AND document_review_status='rejected' AND document_version=NEW.previous_version AND identity_object_key=NEW.old_identity_key AND license_object_key=NEW.old_license_key)
BEGIN SELECT RAISE(ABORT,'document_upload_conflict'); END;
CREATE TRIGGER document_revision_apply AFTER INSERT ON document_upload_revisions BEGIN
 UPDATE fukatis_registrations SET identity_object_key=NEW.new_identity_key,license_object_key=NEW.new_license_key,document_review_status='pending',document_rejection_reason='',document_version=document_version+1,updated_at=CURRENT_TIMESTAMP WHERE id=NEW.registration_id;
 INSERT INTO fukatis_notifications(target_username,title,body) SELECT username,'مدارک اصلاح‌شده دریافت شد','مدارک شما برای بررسی مجدد به مدیریت ارسال شد.' FROM fukatis_registrations WHERE id=NEW.registration_id;
 INSERT INTO audit_events(actor_type,action,target_type,target_id) VALUES('user','documents_resubmitted','registration',CAST(NEW.registration_id AS TEXT)); END;
CREATE TRIGGER document_reviews_immutable_update BEFORE UPDATE ON document_review_events BEGIN SELECT RAISE(ABORT,'document_history_immutable'); END;
CREATE TRIGGER document_reviews_immutable_delete BEFORE DELETE ON document_review_events BEGIN SELECT RAISE(ABORT,'document_history_immutable'); END;
CREATE TRIGGER document_revisions_immutable_update BEFORE UPDATE ON document_upload_revisions BEGIN SELECT RAISE(ABORT,'document_history_immutable'); END;
CREATE TRIGGER document_revisions_immutable_delete BEFORE DELETE ON document_upload_revisions BEGIN SELECT RAISE(ABORT,'document_history_immutable'); END;
