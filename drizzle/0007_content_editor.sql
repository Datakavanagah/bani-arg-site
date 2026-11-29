ALTER TABLE posts ADD COLUMN body TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE posts ADD COLUMN content_type TEXT NOT NULL DEFAULT 'article';
--> statement-breakpoint
ALTER TABLE posts ADD COLUMN image_key TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE posts ADD COLUMN source_key TEXT;
--> statement-breakpoint
CREATE INDEX idx_posts_public_content ON posts(status, content_type, published_at);
--> statement-breakpoint
CREATE UNIQUE INDEX idx_posts_source_key ON posts(source_key);
--> statement-breakpoint
INSERT INTO posts (id,title,excerpt,category,status,published_at,body,content_type,image_key,source_key)
VALUES ((SELECT MAX(COALESCE(MAX(id),0),3)+1 FROM posts),'بانک کارآفرین، بازوی مالی و مدیریت نقدینگی مجتمع صنفی سامان اراک شد','بانی ارگ مشاغل و بانک کارآفرین برای همکاری مالی و مدیریت نقدینگی مجتمع صنفی سامان اراک تفاهم‌نامه امضا کردند.','همکاری مالی','published',CURRENT_TIMESTAMP,'شرکت بانی ارگ مشاغل در راستای سرعت‌بخشیدن به روند توسعه و تکمیل پروژه‌های زیرساختی خود، تفاهم‌نامه همکاری با بانک کارآفرین منعقد کرد.

بر اساس این تفاهم‌نامه، بانک کارآفرین به عنوان بانک عامل در پروژه مجتمع صنفی سامان اراک، واقع در کیلومتر ۷ جاده اراک–فراهان، حضور خواهد داشت و در تأمین مالی، تسهیل فرایندها و مدیریت نقدینگی پروژه نقش خواهد داشت.

مجتمع صنفی سامان در فاز نخست وسعتی حدود ۳۰ هکتار دارد و با هدف ساماندهی و انتقال برخی واحدهای صنفی از سطح شهر اراک به محیطی ایمن در دست اجرا است. این همکاری در جهت تأمین منابع مالی، پیشبرد ساخت‌وساز و حمایت از متقاضیان و صاحبان اصناف پیش‌بینی شده است.

همکاری مشترک بانی ارگ مشاغل و بانک کارآفرین می‌تواند به توسعه اقتصادی استان مرکزی، بهبود مدیریت شهری و فراهم‌شدن فضای مناسب برای فعالیت حرفه‌ای اصناف کمک کند. جزئیات تسهیلات و شرایط اجرایی مطابق توافق‌های مربوط اعلام خواهد شد.','news','/assets/saman-karafarin-agreement.png','saman-karafarin-agreement');
--> statement-breakpoint
INSERT INTO posts (id,title,excerpt,category,status,published_at,body,content_type,source_key)
VALUES ((SELECT MAX(COALESCE(MAX(id),0),3)+1 FROM posts),'احداث راه دسترسی مجتمع صنفی سامان','با موافقت اداره کل راهداری استان مرکزی، شرایط‌نامه احداث راه دسترسی مجتمع صنفی سامان ابلاغ شد.','اخبار پروژه','published',CURRENT_TIMESTAMP,'با موافقت رسمی اداره کل راهداری و حمل‌ونقل جاده‌ای استان مرکزی، شرایط‌نامه احداث راه دسترسی مجتمع صنفی سامان ابلاغ شد.

بر اساس ابلاغیه و تفاهم صورت‌گرفته، شرکت بانی ارگ مشاغل به عنوان مجری پروژه، احداث راه دسترسی، کندرو و مسیر اختصاصی برای این مجموعه را بر عهده خواهد داشت.

ایجاد مسیر اختصاصی با هدف بهبود ایمنی تردد فعالان صنفی و مراجعان و تقویت زیرساخت دسترسی مجتمع سامان برنامه‌ریزی شده است.','news','saman-access-road');
--> statement-breakpoint
INSERT INTO posts (id,title,excerpt,category,status,published_at,body,content_type,source_key)
VALUES ((SELECT MAX(COALESCE(MAX(id),0),3)+1 FROM posts),'معرفی طرح سامان سرویس در پارک علم و فناوری استان مرکزی','در ۷ مهر ۱۴۰۵، طرح سامانه جامع خدمات خودرویی سامان سرویس در پارک علم و فناوری استان مرکزی معرفی شد.','فناوری و نوآوری','published',CURRENT_TIMESTAMP,'در نشست تخصصی ۷ مهر ۱۴۰۵، پروژه سامانه جامع خدمات خودرویی سامان سرویس به عنوان یکی از طرح‌های شرکت بانی ارگ مشاغل در پارک علم و فناوری استان مرکزی معرفی شد.

هدف از ارائه این سامانه، توسعه خدمات نوین خودرویی، تسهیل دسترسی شهروندان و ساماندهی این حوزه با بهره‌گیری از فناوری اعلام شد.

مدیران و کارشناسان حاضر همچنین درباره ابعاد اجرایی، زیرساخت‌های فنی و ظرفیت‌های همکاری مشترک با پارک علم و فناوری گفت‌وگو کردند.','news','saman-service-technology-park');
