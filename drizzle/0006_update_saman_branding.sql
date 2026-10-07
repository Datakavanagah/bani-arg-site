UPDATE projects
SET summary = 'مرکز ساماندهی صنعتگران اراک؛ انتقال واحدهای صنفی و صنعتی، بهینه‌سازی فضای کار و توسعه زیرساخت حرفه‌ای شهر.',
    tags = '["توسعه پایدار شهری","زیرساخت حرفه‌ای"]',
    updated_at = CURRENT_TIMESTAMP
WHERE code = 'SAMAN';
--> statement-breakpoint
UPDATE projects
SET summary = 'خدمات تخصصی متمرکز، ساماندهی مراکز خودرو و ایجاد شبکه یکپارچه تعمیرگاهی و امداد.',
    updated_at = CURRENT_TIMESTAMP
WHERE code = 'AUTOPARK';
