const JSON_HEADERS = { "content-type": "application/json; charset=utf-8" };
const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const SESSION_COOKIE = "bani_arg_admin";
const SESSION_TTL_SECONDS = 60 * 60 * 12;
let seedReady;
const loginAttempts = new Map();

const PROJECT_SEEDS = [
  ["SAMAN", "مجتمع صنفی صنعتی سامان", "Physical Infrastructure", "هاب ساماندهی صنعتگران اراک؛ انتقال کارگاه‌های آلاینده، استانداردسازی فضای کار و کاهش بار زیست‌محیطی شهر.", "infra", "active", "در دست اجرا", 64, '["توسعه پایدار شهری","زیرساخت سبز"]', 1, 1],
  ["CRAFT-HUBS", "شبکه ملی زنجیره‌سازی مجتمع‌ها", "National Craft Hubs", "مدل یکپارچه تامین، توزیع و ارزش برای اتصال شهرک‌های صنفی منطقه‌ای به شبکه کشوری.", "infra", "study", "مطالعه ملی", 28, '["اقتصاد مقیاس","زنجیره تامین"]', 0, 2],
  ["BUILDFORCE", "ساماندهی کارگران ساختمانی", "BuildForce ID", "هویت مهارتی یکپارچه، رتبه‌بندی کیفی، مدیریت تقاضای شهری و پشتیبانی بیمه‌ای و رفاهی.", "digital", "pilot", "توسعه پایلوت", 42, '["عدالت اجتماعی","نیروی کار"]', 0, 3],
  ["AUTOPARK", "اکوسیستم جامع خدمات خودرویی", "Smart AutoPark", "خدمات تخصصی متمرکز، استانداردسازی مراکز خودرو و ایجاد شبکه یکپارچه تعمیرگاهی و امداد.", "digital", "pilot", "پایلوت عملیاتی", 51, '["اتوماسیون شهری","خدمات متمرکز"]', 0, 4],
  ["INSURTECH", "فین‌تک و بیمه مشاغل", "InsurTech Platform", "پوشش هوشمند ریسک، بیمه شناور کارگاهی، تضمین اعتباری و قراردادهای دیجیتال صنفی.", "deep", "study", "مدل‌سازی مالی", 31, '["اینشورتک","مدیریت ریسک"]', 0, 5],
  ["IOT-GEO", "پایش هوشمند شهری و لجستیک", "IoT & Geolocation", "ردیابی ناوگان و تجهیزات صنعتی، پایش مکانی و بهینه‌سازی مسیرهای حمل‌ونقل شهری.", "deep", "active", "در دست اجرا", 58, '["اینترنت اشیاء","لجستیک هوشمند"]', 0, 6],
  ["CIRCULAR-AI", "زیست‌بوم بازیافت هوشمند پسماند", "AI Circular Waste Hub", "ترکیب تفکیک مکانیزه، رباتیک و هوش مصنوعی برای ساخت یک چرخه اقتصادی جدید از مواد بازیافتی.", "deep", "concept", "فاز مفهومی", 18, '["اقتصاد چرخشی","رباتیک","هوش مصنوعی"]', 0, 7],
];

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), { status, headers: { ...JSON_HEADERS, ...extra } });
}

function cleanText(value, max = 500) {
  if (typeof value !== "string") return "";
  return value.trim().replace(/[\u0000-\u001f\u007f]/g, "").slice(0, max);
}

function cleanInteger(value, min = 0, max = 100) {
  const number = Number.parseInt(value, 10);
  if (!Number.isFinite(number)) return min;
  return Math.min(max, Math.max(min, number));
}

async function bodyJson(request) {
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 32_000) throw new Error("payload_too_large");
  return request.json();
}

function encodeBase64Url(value) {
  const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value;
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decodeBase64Url(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function hmac(value, secret) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
}

async function hashPassword(password, salt = crypto.getRandomValues(new Uint8Array(16))) {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 210_000 }, material, 256);
  return `pbkdf2$210000$${encodeBase64Url(salt)}$${encodeBase64Url(new Uint8Array(bits))}`;
}

async function verifyPassword(password, encoded) {
  const [algorithm, iterations, salt, expected] = String(encoded || "").split("$");
  if (algorithm !== "pbkdf2" || iterations !== "210000" || !salt || !expected) return false;
  const actual = await hashPassword(password, decodeBase64Url(salt));
  return timingSafeEqual(actual, encoded);
}

async function getAuthConfig(env) {
  const fallback = { username: env.ADMIN_USERNAME || "", passwordHash: "", password: env.ADMIN_PASSWORD || "", version: "env-1" };
  if (!env.DB) return fallback;
  try {
    const result = await env.DB.prepare("SELECT key,value FROM settings WHERE key IN ('admin_username','admin_password_hash','admin_auth_version')").all();
    const values = Object.fromEntries((result.results || []).map((row) => [row.key, row.value]));
    if (!values.admin_username || !values.admin_password_hash) return fallback;
    return { username: values.admin_username, passwordHash: values.admin_password_hash, password: "", version: values.admin_auth_version || "db-1" };
  } catch (error) {
    console.error("auth_settings_read_failed", error);
    return fallback;
  }
}

async function credentialsMatch(username, password, config) {
  if (!timingSafeEqual(username, config.username)) return false;
  return config.passwordHash ? verifyPassword(password, config.passwordHash) : timingSafeEqual(password, config.password);
}

function timingSafeEqual(left, right) {
  const a = new TextEncoder().encode(String(left));
  const b = new TextEncoder().encode(String(right));
  let mismatch = a.length ^ b.length;
  const length = Math.max(a.length, b.length);
  for (let index = 0; index < length; index += 1) mismatch |= (a[index % Math.max(a.length, 1)] || 0) ^ (b[index % Math.max(b.length, 1)] || 0);
  return mismatch === 0;
}

function cookieValue(request, name) {
  const cookies = request.headers.get("cookie") || "";
  for (const item of cookies.split(";")) {
    const [key, ...parts] = item.trim().split("=");
    if (key === name) return parts.join("=");
  }
  return "";
}

async function createSession(username, version, env) {
  const payload = encodeBase64Url(JSON.stringify({ sub: username, ver: version, exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS }));
  return `${payload}.${encodeBase64Url(await hmac(payload, env.ADMIN_SESSION_SECRET))}`;
}

async function isAuthenticated(request, env) {
  if (!env.ADMIN_SESSION_SECRET) return false;
  const [payload, signature] = cookieValue(request, SESSION_COOKIE).split(".");
  if (!payload || !signature) return false;
  try {
    const expected = encodeBase64Url(await hmac(payload, env.ADMIN_SESSION_SECRET));
    if (!timingSafeEqual(signature, expected)) return false;
    const data = JSON.parse(new TextDecoder().decode(decodeBase64Url(payload)));
    const config = await getAuthConfig(env);
    return timingSafeEqual(data.sub, config.username) && timingSafeEqual(data.ver || "env-1", config.version) && Number(data.exp) > Math.floor(Date.now() / 1000);
  } catch { return false; }
}

function sessionCookie(token, maxAge = SESSION_TTL_SECONDS) {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
}

async function handleAuth(request, env, url) {
  if (!sameOrigin(request)) return json({ ok: false, error: "invalid_origin" }, 403);
  if (url.pathname === "/api/auth/session" && request.method === "GET") {
    const authenticated = await isAuthenticated(request, env);
    const config = authenticated ? await getAuthConfig(env) : null;
    return json({ ok: true, authenticated, username: config?.username || null });
  }
  if (url.pathname === "/api/auth/logout" && request.method === "POST") return json({ ok: true }, 200, { "set-cookie": sessionCookie("", 0) });

  if (url.pathname === "/api/auth/credentials" && request.method === "POST") {
    if (!await isAuthenticated(request, env)) return json({ ok: false, error: "authentication_required" }, 401);
    if (!env.DB) return json({ ok: false, error: "database_unavailable" }, 503);
    const input = await bodyJson(request);
    const username = cleanText(input.username, 100);
    const currentPassword = typeof input.current_password === "string" ? input.current_password.slice(0, 300) : "";
    const newPassword = typeof input.new_password === "string" ? input.new_password.slice(0, 300) : "";
    if (username.length < 4 || newPassword.length < 8 || newPassword.length > 128) return json({ ok: false, error: "invalid_credentials_format" }, 422);
    const current = await getAuthConfig(env);
    if (!await credentialsMatch(current.username, currentPassword, current)) return json({ ok: false, error: "current_password_invalid" }, 403);
    const passwordHash = await hashPassword(newPassword);
    const version = encodeBase64Url(crypto.getRandomValues(new Uint8Array(18)));
    await env.DB.batch([
      env.DB.prepare("INSERT OR REPLACE INTO settings (key,value,updated_at) VALUES ('admin_username',?,CURRENT_TIMESTAMP)").bind(username),
      env.DB.prepare("INSERT OR REPLACE INTO settings (key,value,updated_at) VALUES ('admin_password_hash',?,CURRENT_TIMESTAMP)").bind(passwordHash),
      env.DB.prepare("INSERT OR REPLACE INTO settings (key,value,updated_at) VALUES ('admin_auth_version',?,CURRENT_TIMESTAMP)").bind(version),
    ]);
    const token = await createSession(username, version, env);
    return json({ ok: true, username }, 200, { "set-cookie": sessionCookie(token) });
  }

  if (url.pathname !== "/api/auth/login" || request.method !== "POST") return json({ ok: false, error: "not_found" }, 404);
  if (!env.ADMIN_SESSION_SECRET) return json({ ok: false, error: "auth_not_configured" }, 503);
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const attempt = loginAttempts.get(ip) || { count: 0, blockedUntil: 0 };
  if (attempt.blockedUntil > Date.now()) return json({ ok: false, error: "too_many_attempts" }, 429);
  const input = await bodyJson(request);
  const username = cleanText(input.username, 100);
  const password = typeof input.password === "string" ? input.password.slice(0, 300) : "";
  const config = await getAuthConfig(env);
  if (!config.username || !await credentialsMatch(username, password, config)) {
    const count = attempt.count + 1;
    loginAttempts.set(ip, count >= 5 ? { count: 0, blockedUntil: Date.now() + 10 * 60 * 1000 } : { count, blockedUntil: 0 });
    return json({ ok: false, error: "invalid_credentials" }, 401);
  }
  loginAttempts.delete(ip);
  const token = await createSession(config.username, config.version, env);
  return json({ ok: true }, 200, { "set-cookie": sessionCookie(token) });
}

function requiresAdminApi(request, url) {
  if (url.pathname === "/api/dashboard/stats" || url.pathname === "/api/messages") return true;
  if (url.pathname === "/api/posts" || /^\/api\/posts\//.test(url.pathname)) return true;
  if (url.pathname === "/api/leads" && request.method === "GET") return true;
  if (/^\/api\/leads\/\d+$/.test(url.pathname)) return true;
  if (url.pathname === "/api/projects" && request.method !== "GET") return true;
  return /^\/api\/projects\/\d+$/.test(url.pathname);
}

function sameOrigin(request) {
  if (!MUTATING.has(request.method)) return true;
  const origin = request.headers.get("origin");
  if (!origin) return true;
  return origin === new URL(request.url).origin;
}

function parseTags(value) {
  if (Array.isArray(value)) return value.map((tag) => cleanText(tag, 40)).filter(Boolean).slice(0, 6);
  if (typeof value === "string") {
    try { return parseTags(JSON.parse(value)); } catch { return value.split(",").map((tag) => cleanText(tag, 40)).filter(Boolean).slice(0, 6); }
  }
  return [];
}

function normalizeRows(result) {
  return (result?.results || []).map((row) => ({
    ...row,
    ...(Object.prototype.hasOwnProperty.call(row, "tags") ? { tags: parseTags(row.tags) } : {}),
    ...(Object.prototype.hasOwnProperty.call(row, "featured") ? { featured: Boolean(row.featured) } : {}),
  }));
}

async function ensureSeedData(env) {
  const existing = await env.DB.prepare("SELECT COUNT(*) AS total FROM projects").first();
  if (Number(existing?.total) > 0) return;
  const projectSql = "INSERT OR IGNORE INTO projects (code,title,title_en,summary,category,status,status_label,progress,tags,featured,sort_order) VALUES (?,?,?,?,?,?,?,?,?,?,?)";
  const statements = PROJECT_SEEDS.map((row) => env.DB.prepare(projectSql).bind(...row));
  statements.push(
    env.DB.prepare("INSERT OR IGNORE INTO posts (id,title,excerpt,category,status,published_at) VALUES (1,?,?,?,?,CURRENT_TIMESTAMP)").bind("چرا ساماندهی مشاغل یک پروژه صرفاً عمرانی نیست؟", "نگاهی به پیوند زیرساخت، محیط‌زیست، اشتغال و مدیریت شهری.", "زیرساخت شهری", "published"),
    env.DB.prepare("INSERT OR IGNORE INTO posts (id,title,excerpt,category,status,published_at) VALUES (2,?,?,?,?,CURRENT_TIMESTAMP)").bind("پسماند چگونه به یک زنجیره ارزش فناورانه تبدیل می‌شود؟", "از تفکیک هوشمند تا اقتصاد چرخشی و بازار مواد بازیافتی.", "اقتصاد چرخشی", "published"),
    env.DB.prepare("INSERT OR IGNORE INTO posts (id,title,excerpt,category,status,published_at) VALUES (3,?,?,?,?,NULL)").bind("ارزیابی فرصت‌های زیرساختی در مقیاس منطقه‌ای و ملی", "چارچوبی برای سنجش اثر، ریسک و ظرفیت توسعه پروژه‌های بزرگ.", "سرمایه‌گذاری", "draft"),
    env.DB.prepare("INSERT OR IGNORE INTO settings (key,value) VALUES (?,?)").bind("site_name", "بانی ارگ مشاغل")
  );
  await env.DB.batch(statements);
}

async function listProjects(env) {
  const result = await env.DB.prepare("SELECT * FROM projects ORDER BY sort_order ASC, id ASC").all();
  return normalizeRows(result);
}

async function dashboardStats(env) {
  const [projects, leads, posts, messages] = await Promise.all([
    env.DB.prepare("SELECT COUNT(*) total, SUM(CASE WHEN status IN ('active','pilot') THEN 1 ELSE 0 END) active, CAST(AVG(progress) AS INTEGER) avg_progress FROM projects").first(),
    env.DB.prepare("SELECT COUNT(*) total, SUM(CASE WHEN status = 'new' THEN 1 ELSE 0 END) new_count FROM investment_leads").first(),
    env.DB.prepare("SELECT COUNT(*) total, SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) published FROM posts").first(),
    env.DB.prepare("SELECT COUNT(*) total, SUM(CASE WHEN status = 'new' THEN 1 ELSE 0 END) new_count FROM contact_messages").first(),
  ]);
  return { projects, leads, posts, messages };
}

async function handleApi(request, env, url) {
  if (!env.DB) return json({ ok: false, error: "database_unavailable" }, 503);
  if (!sameOrigin(request)) return json({ ok: false, error: "invalid_origin" }, 403);
  seedReady ||= ensureSeedData(env).catch((error) => { seedReady = undefined; throw error; });
  await seedReady;

  if (url.pathname === "/api/health" && request.method === "GET") {
    const probe = await env.DB.prepare("SELECT 1 AS healthy").first();
    return json({ ok: probe?.healthy === 1, database: "connected", time: new Date().toISOString() });
  }

  if (url.pathname === "/api/dashboard/stats" && request.method === "GET") {
    return json({ ok: true, data: await dashboardStats(env) });
  }

  if (url.pathname === "/api/projects" && request.method === "GET") {
    return json({ ok: true, data: await listProjects(env) });
  }

  if (url.pathname === "/api/insights" && request.method === "GET") {
    const result = await env.DB.prepare("SELECT id,title,excerpt,category,published_at FROM posts WHERE status = 'published' ORDER BY published_at DESC, id DESC LIMIT 6").all();
    return json({ ok: true, data: result.results || [] });
  }

  if (url.pathname === "/api/projects" && request.method === "POST") {
    const input = await bodyJson(request);
    const code = cleanText(input.code, 40).toUpperCase().replace(/[^A-Z0-9-]/g, "-");
    const title = cleanText(input.title, 120);
    const summary = cleanText(input.summary, 700);
    const category = ["infra", "digital", "deep"].includes(input.category) ? input.category : "infra";
    const status = ["active", "pilot", "study", "concept", "completed", "paused"].includes(input.status) ? input.status : "study";
    if (!code || !title || !summary) return json({ ok: false, error: "required_fields" }, 422);
    const result = await env.DB.prepare("INSERT INTO projects (code,title,title_en,summary,category,status,status_label,progress,tags,featured,sort_order) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
      .bind(code, title, cleanText(input.title_en, 100), summary, category, status, cleanText(input.status_label, 60) || "در حال بررسی", cleanInteger(input.progress), JSON.stringify(parseTags(input.tags)), input.featured ? 1 : 0, cleanInteger(input.sort_order, 0, 999)).run();
    return json({ ok: true, id: result.meta?.last_row_id }, 201);
  }

  const projectMatch = url.pathname.match(/^\/api\/projects\/(\d+)$/);
  if (projectMatch && request.method === "PATCH") {
    const id = Number(projectMatch[1]);
    const input = await bodyJson(request);
    const existing = await env.DB.prepare("SELECT * FROM projects WHERE id = ?").bind(id).first();
    if (!existing) return json({ ok: false, error: "not_found" }, 404);
    const status = ["active", "pilot", "study", "concept", "completed", "paused"].includes(input.status) ? input.status : existing.status;
    const category = ["infra", "digital", "deep"].includes(input.category) ? input.category : existing.category;
    await env.DB.prepare("UPDATE projects SET title=?,title_en=?,summary=?,category=?,status=?,status_label=?,progress=?,tags=?,featured=?,sort_order=?,updated_at=CURRENT_TIMESTAMP WHERE id=?")
      .bind(cleanText(input.title ?? existing.title, 120), cleanText(input.title_en ?? existing.title_en, 100), cleanText(input.summary ?? existing.summary, 700), category, status, cleanText(input.status_label ?? existing.status_label, 60), cleanInteger(input.progress ?? existing.progress), JSON.stringify(parseTags(input.tags ?? existing.tags)), input.featured === undefined ? existing.featured : (input.featured ? 1 : 0), cleanInteger(input.sort_order ?? existing.sort_order, 0, 999), id).run();
    return json({ ok: true });
  }

  if (url.pathname === "/api/leads" && request.method === "GET") {
    const result = await env.DB.prepare("SELECT * FROM investment_leads ORDER BY created_at DESC, id DESC LIMIT 200").all();
    return json({ ok: true, data: result.results || [] });
  }

  if (url.pathname === "/api/leads" && request.method === "POST") {
    const input = await bodyJson(request);
    const name = cleanText(input.name, 100);
    const phone = cleanText(input.phone, 40);
    const interest = cleanText(input.interest, 80);
    const range = cleanText(input.investment_range || input.range, 100);
    if (!name || !phone || !interest || !range) return json({ ok: false, error: "required_fields" }, 422);
    const result = await env.DB.prepare("INSERT INTO investment_leads (name,company,phone,interest,investment_range) VALUES (?,?,?,?,?)")
      .bind(name, cleanText(input.company, 120), phone, interest, range).run();
    return json({ ok: true, id: result.meta?.last_row_id }, 201);
  }

  const leadMatch = url.pathname.match(/^\/api\/leads\/(\d+)$/);
  if (leadMatch && request.method === "PATCH") {
    const input = await bodyJson(request);
    const status = ["new", "reviewing", "contacted", "qualified", "closed"].includes(input.status) ? input.status : "reviewing";
    await env.DB.prepare("UPDATE investment_leads SET status=?,notes=?,updated_at=CURRENT_TIMESTAMP WHERE id=?")
      .bind(status, cleanText(input.notes, 1200), Number(leadMatch[1])).run();
    return json({ ok: true });
  }

  if (url.pathname === "/api/posts" && request.method === "GET") {
    const result = await env.DB.prepare("SELECT * FROM posts ORDER BY created_at DESC, id DESC LIMIT 100").all();
    return json({ ok: true, data: result.results || [] });
  }

  if (url.pathname === "/api/posts" && request.method === "POST") {
    const input = await bodyJson(request);
    const title = cleanText(input.title, 180);
    const excerpt = cleanText(input.excerpt, 700);
    if (!title || !excerpt) return json({ ok: false, error: "required_fields" }, 422);
    const status = input.status === "published" ? "published" : "draft";
    const result = await env.DB.prepare("INSERT INTO posts (title,excerpt,category,status,published_at) VALUES (?,?,?,?,CASE WHEN ?='published' THEN CURRENT_TIMESTAMP ELSE NULL END)")
      .bind(title, excerpt, cleanText(input.category, 80) || "دیدگاه", status, status).run();
    return json({ ok: true, id: result.meta?.last_row_id }, 201);
  }

  if (url.pathname === "/api/messages" && request.method === "GET") {
    const result = await env.DB.prepare("SELECT * FROM contact_messages ORDER BY created_at DESC, id DESC LIMIT 200").all();
    return json({ ok: true, data: result.results || [] });
  }

  return json({ ok: false, error: "not_found" }, 404);
}

async function staticResponse(request, env, url, authenticated) {
  if (!env.ASSETS) return new Response("Assets binding unavailable", { status: 503 });
  let assetRequest = request;
  if (url.pathname === "/admin" || url.pathname === "/admin/") {
    if (!authenticated) return Response.redirect(`${url.origin}/admin/login`, 302);
    const target = new URL(request.url);
    target.pathname = "/admin/index.html";
    assetRequest = new Request(target, request);
  } else if (url.pathname === "/admin/login" || url.pathname === "/admin/login/") {
    if (authenticated) return Response.redirect(`${url.origin}/admin`, 302);
    const target = new URL(request.url);
    target.pathname = "/admin/login.html";
    assetRequest = new Request(target, request);
  }
  const response = await env.ASSETS.fetch(assetRequest);
  const headers = new Headers(response.headers);
  headers.set("x-content-type-options", "nosniff");
  headers.set("referrer-policy", "strict-origin-when-cross-origin");
  headers.set("permissions-policy", "camera=(), microphone=(), geolocation=()");
  headers.set("content-security-policy", "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; script-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'");
  if (/\.(?:png|svg|css|js|woff2)$/.test(url.pathname)) headers.set("cache-control", "public, max-age=604800, immutable");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith("/api/auth/")) return await handleAuth(request, env, url);
      const authenticated = await isAuthenticated(request, env);
      if (url.pathname.startsWith("/api/")) {
        if (requiresAdminApi(request, url) && !authenticated) return json({ ok: false, error: "authentication_required" }, 401);
        return await handleApi(request, env, url);
      }
      return await staticResponse(request, env, url, authenticated);
    } catch (error) {
      const code = error?.message === "payload_too_large" ? 413 : 500;
      console.error("request_failed", url.pathname, error);
      return json({ ok: false, error: code === 413 ? "payload_too_large" : "internal_error" }, code);
    }
  },
};
