ALTER TABLE account_profile_events ADD COLUMN phone_verification TEXT NOT NULL DEFAULT 'legacy' CHECK(phone_verification IN ('legacy','unchanged','otp','admin_override'));
CREATE TRIGGER profile_phone_override_notice AFTER INSERT ON account_profile_events
WHEN NEW.phone_verification='admin_override' BEGIN
 INSERT INTO fukatis_notifications(target_username,title,body) SELECT username,'شماره همراه توسط مدیر تغییر کرد','مدیریت شماره همراه حساب شما را بدون تأیید پیامکی تغییر داده است. اگر این تغییر را درخواست نکرده‌اید، با پشتیبانی تماس بگیرید.' FROM fukatis_registrations WHERE id=NEW.registration_id;
END;
