CREATE TRIGGER registration_reopen_document_review AFTER UPDATE OF status ON fukatis_registrations
WHEN NEW.status='reviewing' AND NEW.archived_at IS NULL AND NEW.signed_at IS NOT NULL AND OLD.document_review_status<>'pending' BEGIN
 UPDATE fukatis_registrations SET document_review_status='pending',document_rejection_reason='',document_version=document_version+1,updated_at=CURRENT_TIMESTAMP WHERE id=NEW.id;
 INSERT INTO fukatis_notifications(target_username,title,body) VALUES(NEW.username,'پرونده برای بررسی مجدد باز شد','مدیریت پروندهٔ شما را به صف بررسی مدارک بازگرداند. نتیجهٔ جدید از پنل اطلاع‌رسانی می‌شود.');
 INSERT INTO audit_events(actor_type,action,target_type,target_id) VALUES('admin','documents_requeued','registration',CAST(NEW.id AS TEXT));
END;
