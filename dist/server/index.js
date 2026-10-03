const JSON_HEADERS = { "content-type": "application/json; charset=utf-8" };
const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const SESSION_COOKIE = "bani_arg_admin";
const FUKATIS_SESSION_COOKIE = "fukatis_user";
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
  if (url.pathname === "/api/fukatis/registrations" || url.pathname.startsWith("/api/fukatis/documents/")) return true;
  if (/^\/api\/fukatis\/registrations\/\d+$/.test(url.pathname)) return true;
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

function normalizeDigits(value) {
  return String(value || "").replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))).replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

function randomToken(length = 12) {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return encodeBase64Url(bytes).slice(0, length * 2);
}

async function createFukatisToken(registration, env) {
  const payload = encodeBase64Url(JSON.stringify({ id: registration.id, track: registration.tracking_code, exp: Math.floor(Date.now() / 1000) + 7200 }));
  return `${payload}.${encodeBase64Url(await hmac(`fukatis:${payload}`, env.ADMIN_SESSION_SECRET))}`;
}

async function registrationFromToken(token, env) {
  if (!env.ADMIN_SESSION_SECRET || !token) return null;
  const [payload, signature] = String(token).split(".");
  if (!payload || !signature) return null;
  const expected = encodeBase64Url(await hmac(`fukatis:${payload}`, env.ADMIN_SESSION_SECRET));
  if (!timingSafeEqual(signature, expected)) return null;
  try {
    const data = JSON.parse(new TextDecoder().decode(decodeBase64Url(payload)));
    if (!data.id || !data.track || Number(data.exp) <= Math.floor(Date.now() / 1000)) return null;
    const row = await env.DB.prepare("SELECT * FROM fukatis_registrations WHERE id=? AND tracking_code=? LIMIT 1").bind(Number(data.id), String(data.track)).first();
    return row || null;
  } catch { return null; }
}

async function createFukatisUserSession(registration, env) {
  const payload = encodeBase64Url(JSON.stringify({ id: registration.id, username: registration.username, exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS }));
  return `${payload}.${encodeBase64Url(await hmac(`fukatis-user:${payload}`, env.ADMIN_SESSION_SECRET))}`;
}

async function currentFukatisUser(request, env) {
  const token = cookieValue(request, FUKATIS_SESSION_COOKIE);
  const [payload, signature] = String(token || "").split(".");
  if (!payload || !signature || !env.ADMIN_SESSION_SECRET) return null;
  const expected = encodeBase64Url(await hmac(`fukatis-user:${payload}`, env.ADMIN_SESSION_SECRET));
  if (!timingSafeEqual(signature, expected)) return null;
  try {
    const data = JSON.parse(new TextDecoder().decode(decodeBase64Url(payload)));
    if (!data.id || Number(data.exp) <= Math.floor(Date.now() / 1000)) return null;
    return await env.DB.prepare("SELECT * FROM fukatis_registrations WHERE id=? AND username=? LIMIT 1").bind(Number(data.id), String(data.username)).first() || null;
  } catch { return null; }
}

function fukatisUserCookie(token, maxAge = SESSION_TTL_SECONDS) {
  return `${FUKATIS_SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
}

function safeFukatisUser(row) {
  return { id: row.id, tracking_code: row.tracking_code, full_name: row.full_name, phone: row.phone, username: row.username, property_type: row.property_type, property_label: row.property_label, bank_loan: Boolean(row.bank_loan), status: row.status, verified_at: row.verified_at, signed_at: row.signed_at, created_at: row.created_at };
}

function safeExtension(file) {
  const types = { "image/jpeg": "jpg", "image/png": "png", "application/pdf": "pdf" };
  return types[file?.type] || "";
}

async function putPrivateDocument(env, prefix, kind, file, maxSize = 5_000_000) {
  if (!env.FUKATIS_DOCUMENTS) throw new Error("storage_unavailable");
  if (!(file instanceof File) || file.size < 1 || file.size > maxSize) throw new Error("invalid_document");
  const extension = safeExtension(file);
  if (!extension) throw new Error("invalid_document_type");
  const key = `registrations/${prefix}/${kind}.${extension}`;
  await env.FUKATIS_DOCUMENTS.put(key, await file.arrayBuffer(), { metadata: { contentType: file.type, kind } });
  return key;
}

async function handleFukatisApi(request, env, url) {
  if (url.pathname === "/api/fukatis/properties" && request.method === "GET") {
    const result = await env.DB.prepare("SELECT code,label,area_m2,deposit_toman,capacity,reserved,(capacity-reserved) available FROM fukatis_property_inventory ORDER BY code").all();
    return json({ ok: true, data: result.results || [] });
  }

  if (url.pathname === "/api/fukatis/login" && request.method === "POST") {
    const input = await bodyJson(request);
    const username = cleanText(input.username, 60);
    const password = String(input.password || "").slice(0, 128);
    const registration = await env.DB.prepare("SELECT * FROM fukatis_registrations WHERE username=? LIMIT 1").bind(username).first();
    if (!registration || !await verifyPassword(password, registration.password_hash)) return json({ ok: false, error: "invalid_credentials" }, 401);
    const session = await createFukatisUserSession(registration, env);
    return json({ ok: true, user: safeFukatisUser(registration) }, 200, { "set-cookie": fukatisUserCookie(session) });
  }

  if (url.pathname === "/api/fukatis/session" && request.method === "GET") {
    const user = await currentFukatisUser(request, env);
    return json({ ok: true, authenticated: Boolean(user), user: user ? safeFukatisUser(user) : null });
  }

  if (url.pathname === "/api/fukatis/logout" && request.method === "POST") return json({ ok: true }, 200, { "set-cookie": fukatisUserCookie("", 0) });

  if (url.pathname === "/api/fukatis/profile" && request.method === "GET") {
    const user = await currentFukatisUser(request, env);
    if (!user) return json({ ok: false, error: "authentication_required" }, 401);
    return json({ ok: true, user: safeFukatisUser(user) });
  }

  if (url.pathname === "/api/fukatis/reset-password" && request.method === "POST") {
    const input = await bodyJson(request);
    const username = cleanText(input.username, 60);
    const phone = normalizeDigits(input.phone).replace(/\D/g, "");
    const nationalId = normalizeDigits(input.national_id).replace(/\D/g, "");
    const password = String(input.password || "").slice(0, 128);
    if (password.length < 8) return json({ ok: false, error: "invalid_password" }, 422);
    const row = await env.DB.prepare("SELECT id FROM fukatis_registrations WHERE username=? AND phone=? AND national_id=? LIMIT 1").bind(username, phone, nationalId).first();
    if (!row) return json({ ok: false, error: "identity_mismatch" }, 403);
    await env.DB.prepare("UPDATE fukatis_registrations SET password_hash=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(await hashPassword(password), row.id).run();
    return json({ ok: true });
  }

  if (url.pathname === "/api/fukatis/register" && request.method === "POST") {
    const size = Number(request.headers.get("content-length") || 0);
    if (size > 11_000_000) return json({ ok: false, error: "payload_too_large" }, 413);
    const form = await request.formData();
    const fullName = cleanText(form.get("full_name"), 100);
    const phone = normalizeDigits(form.get("phone")).replace(/\D/g, "");
    const username = cleanText(form.get("username"), 60);
    const password = String(form.get("password") || "").slice(0, 128);
    const nationalId = normalizeDigits(form.get("national_id")).replace(/\D/g, "");
    const licenseNumber = cleanText(normalizeDigits(form.get("license_number")), 64);
    const propertyType = cleanText(form.get("property_type"), 2).toUpperCase();
    const bankLoan = form.get("bank_loan") === "1" ? 1 : 0;
    if (fullName.length < 3 || !/^09\d{9}$/.test(phone) || !/^[A-Za-z0-9@._-]{4,60}$/.test(username) || password.length < 8 || !/^\d{10}$/.test(nationalId) || !licenseNumber) {
      return json({ ok: false, error: "invalid_registration_fields" }, 422);
    }
    const property = await env.DB.prepare("SELECT *,capacity-reserved available FROM fukatis_property_inventory WHERE code=?").bind(propertyType).first();
    if (!property || Number(property.available) < 1) return json({ ok: false, error: "property_unavailable" }, 409);
    const duplicate = await env.DB.prepare("SELECT username,phone,national_id FROM fukatis_registrations WHERE username=? OR phone=? OR national_id=? LIMIT 1").bind(username, phone, nationalId).first();
    if (duplicate) return json({ ok: false, error: "registration_exists" }, 409);
    const identityFile = form.get("identity_file");
    const licenseFile = form.get("license_file");
    const objectPrefix = crypto.randomUUID();
    let identityKey = "", licenseKey = "";
    try {
      identityKey = await putPrivateDocument(env, objectPrefix, "identity", identityFile);
      licenseKey = await putPrivateDocument(env, objectPrefix, "license", licenseFile);
      const tracking = `FUK-${new Date().getUTCFullYear()}-${randomToken(5).toUpperCase()}`;
      const passwordHash = await hashPassword(password);
      const result = await env.DB.prepare("INSERT INTO fukatis_registrations (tracking_code,full_name,phone,username,password_hash,national_id,license_number,property_type,property_label,bank_loan,identity_object_key,license_object_key) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")
        .bind(tracking, fullName, phone, username, passwordHash, nationalId, licenseNumber, propertyType, property.label, bankLoan, identityKey, licenseKey).run();
      const registration = { id: result.meta?.last_row_id, tracking_code: tracking };
      return json({ ok: true, token: await createFukatisToken(registration, env), phone: `${phone.slice(0, 4)}***${phone.slice(-4)}` }, 201);
    } catch (error) {
      if (identityKey) await env.FUKATIS_DOCUMENTS?.delete(identityKey);
      if (licenseKey) await env.FUKATIS_DOCUMENTS?.delete(licenseKey);
      if (["storage_unavailable", "invalid_document", "invalid_document_type"].includes(error?.message)) return json({ ok: false, error: error.message }, 422);
      throw error;
    }
  }

  if (url.pathname === "/api/fukatis/verify" && request.method === "POST") {
    const input = await bodyJson(request);
    const registration = await registrationFromToken(input.token, env);
    if (!registration) return json({ ok: false, error: "invalid_registration_token" }, 401);
    if (!["pending_verification", "verified"].includes(registration.status)) return json({ ok: false, error: "invalid_registration_state" }, 409);
    const code = normalizeDigits(input.code).replace(/\D/g, "");
    if (code !== String(registration.national_id).slice(-4)) return json({ ok: false, error: "verification_failed" }, 422);
    await env.DB.prepare("UPDATE fukatis_registrations SET status='verified',verified_at=COALESCE(verified_at,CURRENT_TIMESTAMP),updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(registration.id).run();
    return json({ ok: true, tracking_code: registration.tracking_code, property_label: registration.property_label });
  }

  if (url.pathname === "/api/fukatis/finalize" && request.method === "POST") {
    const size = Number(request.headers.get("content-length") || 0);
    if (size > 3_000_000) return json({ ok: false, error: "payload_too_large" }, 413);
    const form = await request.formData();
    const registration = await registrationFromToken(form.get("token"), env);
    if (!registration) return json({ ok: false, error: "invalid_registration_token" }, 401);
    if (registration.status === "completed") return json({ ok: true, tracking_code: registration.tracking_code, username: registration.username, phone: registration.phone, property_label: registration.property_label });
    if (registration.status !== "verified" || form.get("accept_contract") !== "1" || form.get("confirm_identity") !== "1") return json({ ok: false, error: "registration_not_verified" }, 409);
    let signatureKey = "";
    try {
      signatureKey = await putPrivateDocument(env, crypto.randomUUID(), "signature", form.get("signature_file"), 2_000_000);
      const reserve = await env.DB.prepare("UPDATE fukatis_property_inventory SET reserved=reserved+1,updated_at=CURRENT_TIMESTAMP WHERE code=? AND reserved < capacity").bind(registration.property_type).run();
      if (!Number(reserve.meta?.changes)) {
        await env.FUKATIS_DOCUMENTS.delete(signatureKey);
        return json({ ok: false, error: "property_unavailable" }, 409);
      }
      try {
        await env.DB.prepare("UPDATE fukatis_registrations SET status='completed',signature_object_key=?,signed_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='verified'").bind(signatureKey, registration.id).run();
      } catch (error) {
        await env.DB.prepare("UPDATE fukatis_property_inventory SET reserved=MAX(0,reserved-1),updated_at=CURRENT_TIMESTAMP WHERE code=?").bind(registration.property_type).run();
        await env.FUKATIS_DOCUMENTS.delete(signatureKey);
        throw error;
      }
      return json({ ok: true, tracking_code: registration.tracking_code, username: registration.username, phone: registration.phone, property_label: registration.property_label });
    } catch (error) {
      if (["storage_unavailable", "invalid_document", "invalid_document_type"].includes(error?.message)) return json({ ok: false, error: error.message }, 422);
      throw error;
    }
  }

  if (url.pathname === "/api/fukatis/registrations" && request.method === "GET") {
    const result = await env.DB.prepare("SELECT id,tracking_code,full_name,phone,username,national_id,license_number,property_type,property_label,bank_loan,status,verified_at,signed_at,admin_notes,created_at FROM fukatis_registrations ORDER BY id DESC LIMIT 300").all();
    return json({ ok: true, data: result.results || [] });
  }

  const registrationMatch = url.pathname.match(/^\/api\/fukatis\/registrations\/(\d+)$/);
  if (registrationMatch && request.method === "PATCH") {
    const input = await bodyJson(request);
    const status = ["pending_verification", "verified", "completed", "reviewing", "approved", "rejected"].includes(input.status) ? input.status : "reviewing";
    await env.DB.prepare("UPDATE fukatis_registrations SET status=?,admin_notes=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(status, cleanText(input.admin_notes, 1200), Number(registrationMatch[1])).run();
    return json({ ok: true });
  }

  const documentMatch = url.pathname.match(/^\/api\/fukatis\/documents\/(\d+)\/(identity|license|signature)$/);
  if (documentMatch && request.method === "GET") {
    const columns = { identity: "identity_object_key", license: "license_object_key", signature: "signature_object_key" };
    const column = columns[documentMatch[2]];
    const row = await env.DB.prepare(`SELECT ${column} object_key FROM fukatis_registrations WHERE id=?`).bind(Number(documentMatch[1])).first();
    if (!row?.object_key) return json({ ok: false, error: "not_found" }, 404);
    const object = await env.FUKATIS_DOCUMENTS?.getWithMetadata(row.object_key, "arrayBuffer");
    if (!object?.value) return json({ ok: false, error: "not_found" }, 404);
    const headers = new Headers({ "content-type": object.metadata?.contentType || "application/octet-stream" });
    headers.set("cache-control", "private, no-store");
    headers.set("content-disposition", "inline");
    headers.set("x-content-type-options", "nosniff");
    return new Response(object.value, { headers });
  }

  return json({ ok: false, error: "not_found" }, 404);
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
  const [projects, leads, posts, messages, fukatis] = await Promise.all([
    env.DB.prepare("SELECT COUNT(*) total, SUM(CASE WHEN status IN ('active','pilot') THEN 1 ELSE 0 END) active, CAST(AVG(progress) AS INTEGER) avg_progress FROM projects").first(),
    env.DB.prepare("SELECT COUNT(*) total, SUM(CASE WHEN status = 'new' THEN 1 ELSE 0 END) new_count FROM investment_leads").first(),
    env.DB.prepare("SELECT COUNT(*) total, SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) published FROM posts").first(),
    env.DB.prepare("SELECT COUNT(*) total, SUM(CASE WHEN status = 'new' THEN 1 ELSE 0 END) new_count FROM contact_messages").first(),
    env.DB.prepare("SELECT COUNT(*) total, SUM(CASE WHEN status IN ('pending_verification','verified','reviewing') THEN 1 ELSE 0 END) pending FROM fukatis_registrations").first(),
  ]);
  return { projects, leads, posts, messages, fukatis };
}

async function handleApi(request, env, url) {
  if (!env.DB) return json({ ok: false, error: "database_unavailable" }, 503);
  if (!sameOrigin(request)) return json({ ok: false, error: "invalid_origin" }, 403);
  seedReady ||= ensureSeedData(env).catch((error) => { seedReady = undefined; throw error; });
  await seedReady;

  if (url.pathname.startsWith("/api/fukatis/")) return handleFukatisApi(request, env, url);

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
  if (url.pathname === "/admin" || url.pathname === "/admin/") {
    if (!authenticated) return Response.redirect(`${url.origin}/admin/login`, 302);
  } else if (url.pathname === "/admin/login" || url.pathname === "/admin/login/") {
    if (authenticated) return Response.redirect(`${url.origin}/admin`, 302);
  }
  // Keep the original extensionless URL. Cloudflare Assets resolves
  // /admin/ to index.html and /admin/login to login.html without a redirect.
  const response = await env.ASSETS.fetch(request);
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
