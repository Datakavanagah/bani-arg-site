CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  title_en TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('infra', 'digital', 'deep')),
  status TEXT NOT NULL CHECK (status IN ('active', 'pilot', 'study', 'concept', 'completed', 'paused')),
  status_label TEXT NOT NULL,
  progress INTEGER NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  tags TEXT NOT NULL DEFAULT '[]',
  featured INTEGER NOT NULL DEFAULT 0 CHECK (featured IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS investment_leads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  company TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL,
  interest TEXT NOT NULL,
  investment_range TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewing', 'contacted', 'qualified', 'closed')),
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  excerpt TEXT NOT NULL,
  category TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  published_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS contact_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'read', 'replied', 'archived')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_projects_category ON projects(category, sort_order);
CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status);
CREATE INDEX IF NOT EXISTS idx_leads_status ON investment_leads(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_status ON posts(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_status ON contact_messages(status, created_at DESC);

INSERT OR IGNORE INTO projects (code, title, title_en, summary, category, status, status_label, progress, tags, featured, sort_order) VALUES
('SAMAN', 'مجتمع صنفی صنعتی سامان', 'Physical Infrastructure', 'هاب ساماندهی صنعتگران اراک؛ انتقال کارگاه‌های آلاینده، استانداردسازی فضای کار و کاهش بار زیست‌محیطی شهر.', 'infra', 'active', 'در دست اجرا', 64, '["توسعه پایدار شهری","زیرساخت سبز"]', 1, 1),
('CRAFT-HUBS', 'شبکه ملی زنجیره‌سازی مجتمع‌ها', 'National Craft Hubs', 'مدل یکپارچه تامین، توزیع و ارزش برای اتصال شهرک‌های صنفی منطقه‌ای به شبکه کشوری.', 'infra', 'study', 'مطالعه ملی', 28, '["اقتصاد مقیاس","زنجیره تامین"]', 0, 2),
('BUILDFORCE', 'ساماندهی کارگران ساختمانی', 'BuildForce ID', 'هویت مهارتی یکپارچه، رتبه‌بندی کیفی، مدیریت تقاضای شهری و پشتیبانی بیمه‌ای و رفاهی.', 'digital', 'pilot', 'توسعه پایلوت', 42, '["عدالت اجتماعی","نیروی کار"]', 0, 3),
('AUTOPARK', 'اکوسیستم جامع خدمات خودرویی', 'Smart AutoPark', 'خدمات تخصصی متمرکز، استانداردسازی مراکز خودرو و ایجاد شبکه یکپارچه تعمیرگاهی و امداد.', 'digital', 'pilot', 'پایلوت عملیاتی', 51, '["اتوماسیون شهری","خدمات متمرکز"]', 0, 4),
('INSURTECH', 'فین‌تک و بیمه مشاغل', 'InsurTech Platform', 'پوشش هوشمند ریسک، بیمه شناور کارگاهی، تضمین اعتباری و قراردادهای دیجیتال صنفی.', 'deep', 'study', 'مدل‌سازی مالی', 31, '["اینشورتک","مدیریت ریسک"]', 0, 5),
('IOT-GEO', 'پایش هوشمند شهری و لجستیک', 'IoT & Geolocation', 'ردیابی ناوگان و تجهیزات صنعتی، پایش مکانی و بهینه‌سازی مسیرهای حمل‌ونقل شهری.', 'deep', 'active', 'در دست اجرا', 58, '["اینترنت اشیاء","لجستیک هوشمند"]', 0, 6),
('CIRCULAR-AI', 'زیست‌بوم بازیافت هوشمند پسماند', 'AI Circular Waste Hub', 'ترکیب تفکیک مکانیزه، رباتیک و هوش مصنوعی برای ساخت یک چرخه اقتصادی جدید از مواد بازیافتی.', 'deep', 'concept', 'فاز مفهومی', 18, '["اقتصاد چرخشی","رباتیک","هوش مصنوعی"]', 0, 7);

INSERT OR IGNORE INTO posts (id, title, excerpt, category, status, published_at) VALUES
(1, 'چرا ساماندهی مشاغل یک پروژه صرفاً عمرانی نیست؟', 'نگاهی به پیوند زیرساخت، محیط‌زیست، اشتغال و مدیریت شهری.', 'زیرساخت شهری', 'published', CURRENT_TIMESTAMP),
(2, 'پسماند چگونه به یک زنجیره ارزش فناورانه تبدیل می‌شود؟', 'از تفکیک هوشمند تا اقتصاد چرخشی و بازار مواد بازیافتی.', 'اقتصاد چرخشی', 'published', CURRENT_TIMESTAMP),
(3, 'ارزیابی فرصت‌های زیرساختی در مقیاس منطقه‌ای و ملی', 'چارچوبی برای سنجش اثر، ریسک و ظرفیت توسعه پروژه‌های بزرگ.', 'سرمایه‌گذاری', 'draft', NULL);

INSERT OR IGNORE INTO settings (key, value) VALUES
('site_name', 'بانی ارگ مشاغل'),
('contact_email', ''),
('contact_phone', ''),
('office_address', '');
