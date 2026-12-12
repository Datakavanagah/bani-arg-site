import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const server = await readFile(new URL("../dist/server/index.js", import.meta.url), "utf8");
const payments = await readFile(new URL('../dist/server/zibal-payments.js',import.meta.url),'utf8');
const register = await readFile(new URL("../dist/client/shahrak/register/register.js", import.meta.url), "utf8");
const robots = await readFile(new URL("../dist/client/robots.txt", import.meta.url), "utf8");
const wrangler = await readFile(new URL("../wrangler.toml", import.meta.url), "utf8");
const externalServicesMigration = await readFile(new URL("../drizzle/0004_external_services_backups.sql", import.meta.url), "utf8");
const capacityMigration = await readFile(new URL("../drizzle/0005_atomic_capacity_reservations.sql", import.meta.url), "utf8");
const analytics = await readFile(new URL("../dist/client/assets/google-analytics.js", import.meta.url), "utf8");
const publicHome = await readFile(new URL("../dist/client/index.html", import.meta.url), "utf8");
const adminHome = await readFile(new URL("../dist/client/admin/index.html", import.meta.url), "utf8");
const nodeRuntime = await readFile(new URL("../runtime/node-server.mjs", import.meta.url), "utf8");
const supportClient = await readFile(new URL("../dist/client/assets/support-chat.js", import.meta.url), "utf8");

test("password reset requires an OTP challenge", () => {
  assert.match(server, /consumeChallenge\(env, "password_reset"/);
  assert.doesNotMatch(server, /UPDATE fukatis_registrations SET password_hash=.*national_id/);
});

test("registration verification no longer uses national id digits", () => {
  assert.match(server, /consumeChallenge\(env, "registration"/);
  assert.doesNotMatch(server, /code\s*!==\s*String\(registration\.national_id\)/);
  assert.match(register, /code\.length!==6/);
});

test("registration form explains every expected document and license failure", () => {
  assert.match(register, /invalid_license_code:'شماره جواز/);
  assert.match(register, /invalid_document_content:'محتوای یکی از مدارک/);
  assert.match(register, /internal_error:'در پردازش ثبت‌نام/);
});

test("public security and crawler controls exist", () => {
  assert.match(server, /strict-transport-security/);
  assert.match(server, /content-security-policy/);
  assert.match(server, /cross-origin-opener-policy/);
  assert.match(server, /cross-origin-resource-policy/);
  assert.match(robots, /Sitemap:/);
  assert.match(robots, /sitemap-videos\.xml/);
  assert.match(server, /BreadcrumbList/);
  assert.match(server, /sitemap-videos\.xml/);
  assert.match(publicHome, /name="msvalidate\.01" content="FAAF05565B22A22287E0C11C0272659B"/);
  assert.match(publicHome, /referrerpolicy="origin" target="_blank" rel="noopener" href="https:\/\/trustseal\.enamad\.ir\/\?id=9208864&amp;Code=/);
  assert.doesNotMatch(publicHome, /noopener noreferrer[^>]+trustseal\.enamad\.ir/);
});

test("Node hosting compresses eligible responses without compressing ranges", () => {
  assert.match(nodeRuntime, /brotliCompressSync/);
  assert.match(nodeRuntime, /gzipSync/);
  assert.match(nodeRuntime, /!webResponse\.headers\.has\("content-range"\)/);
  assert.match(nodeRuntime, /Accept-Encoding/);
});

test("Google Tag Manager is limited to public pages and allowed by CSP", () => {
  assert.match(analytics, /GTM-MWQS345M/);
  assert.match(analytics, /www\.googletagmanager\.com\/gtm\.js/);
  assert.match(publicHome, /\/assets\/google-analytics\.js/);
  assert.doesNotMatch(adminHome, /google-analytics\.js/);
  assert.match(server, /script-src 'self' https:\/\/www\.googletagmanager\.com/);
  assert.match(server, /https:\/\/\*\.google-analytics\.com/);
});

test("project videos use same-origin URLs and byte-range responses", () => {
  assert.match(publicHome, /src="\/assets\/saman-bank-maskan-visit-1405-09-18\.mp4"/);
  assert.doesNotMatch(publicHome, /workers\.dev\/assets\/project-news/);
  assert.match(server, /createRangedAssetResponse/);
  assert.match(server, /content-range/);
  assert.match(server, /accept-ranges/);
  assert.match(server, /class="news-article-videos"/);
  assert.match(server, /class="news-article-video-card"/);
});

test("payment and SMS adapters fail closed without configuration", () => {
  assert.match(server, /sms_not_configured/);
  assert.match(payments, /payment_not_configured/);
  assert.match(server, /"x-api-key":config\.apiKey/);
  assert.match(server, /templateId:Number\(config\.sender\)/);
  assert.match(server, /Number\(payload\.status\)===1/);
});

test("MeliPayamak OTP uses the provider-issued code", () => {
  assert.match(server, /melipayamak/);
  assert.match(server, /JSON\.stringify\(\{to:destination\}\)/);
  assert.match(server, /payload\?\.code/);
  assert.match(server, /delivery\.verificationCode/);
  assert.match(server, /const hash = await sha256\(`\$\{purpose\}:\$\{subjectId\}:\$\{code\}/);
});

test("city administration and customizer use an isolated signed session", () => {
  assert.match(server, /FUKATIS_ADMIN_SESSION_COOKIE = "saman_admin"/);
  assert.match(server, /saman-admin:\$\{payload\}/);
  assert.match(server, /\/shahrak\/customizer/);
  assert.match(server, /requiresFukatisAdminApi/);
});

test("site customization is allowlisted and revisioned", () => {
  assert.match(server, /sanitizeFukatisSiteConfig/);
  assert.match(server, /fukatis_site_config_revisions/);
  assert.match(server, /invalid_logo_content/);
});

test("new investor passwords require length, letters and digits", () => {
  assert.match(server, /password\.length < 10/);
  assert.match(register, /signup\.password\.length < 10/);
});

test("external API keys are encrypted and never returned by the settings serializer", () => {
  assert.match(server, /AES-GCM/);
  assert.match(server, /INTEGRATIONS_ENCRYPTION_KEY/);
  assert.match(server, /api_key_configured:Boolean/);
  assert.doesNotMatch(server, /safeExternalServices[\s\S]{0,1200}payment_api_key_encrypted\s*:/);
  assert.match(externalServicesMigration, /payment_api_key_encrypted/);
  assert.match(externalServicesMigration, /resend_api_key_encrypted/);
});

test("daily backup uses a Cron Trigger, encrypted envelope and a database lock", () => {
  assert.match(wrangler, /crons\s*=\s*\["30 0 \* \* \*"\]/);
  assert.match(server, /async scheduled\(/);
  assert.match(server, /performScheduledBackup/);
  assert.match(nodeRuntime, /scheduleDailyBackup/);
  assert.match(nodeRuntime, /startup-catch-up/);
  assert.match(server, /bani-arg-encrypted-backup/);
  assert.match(server, /INSERT OR IGNORE INTO backup_locks/);
});

test("legacy reservation history is preserved while new registrations do not reserve units", () => {
  assert.doesNotMatch(server, /INSERT OR IGNORE INTO fukatis_capacity_reservations/);
  assert.match(capacityMigration, /registration_id INTEGER PRIMARY KEY/);
  assert.match(capacityMigration, /WHERE registration_id = NEW\.registration_id/);
  assert.match(capacityMigration, /RAISE\(ABORT, 'property_unavailable'\)/);
  assert.match(capacityMigration, /reserved = reserved \+ 1/);
});

test("OTP consumption and backup lock release are concurrency safe", () => {
  assert.match(server, /consumed\.meta\?\.changes \|\| 0\) === 1/);
  assert.match(server, /attempts=attempts\+1 WHERE id=\? AND consumed_at IS NULL AND attempts<5/);
  assert.match(server, /owner_token,expires_at/);
  assert.match(server, /lock_name='daily-backup' AND owner_token=\?/);
  assert.match(externalServicesMigration, /owner_token TEXT NOT NULL/);
});

test("support assistant is server-side, scoped and rate limited", () => {
  assert.match(server, /CLOUDFLARE_AI_API_TOKEN/);
  assert.match(server, /env\.AI\?\.run/);
  assert.match(server, /api\.cloudflare\.com\/client\/v4\/accounts/);
  assert.match(server, /@cf\/meta\/llama-4-scout-17b-16e-instruct/);
  assert.match(server, /RETIRED_SUPPORT_MODELS/);
  assert.match(server, /max_tokens:520/);
  assert.match(server, /mode:"grounded"/);
  assert.match(server, /choices\?\.\[0\]\?\.message\?\.content/);
  assert.match(server, /support-chat",12,600/);
  assert.match(server, /SUPPORT_CHAT_ORIGINS/);
  assert.match(server, /access-control-allow-origin/);
  assert.match(server, /تنها منبع حقیقت شما/);
  assert.match(server, /buildSupportSiteContext/);
  assert.match(server, /WHERE status='published' AND body<>''/);
  assert.match(server, /پنج معاونت فنی، حقوقی، فناوری، بازرگانی و اداری–مالی/);
  assert.match(server, /نام اشخاص و اعضای هر واحد هنوز به‌صورت عمومی منتشر نشده است/);
  assert.match(supportClient, /const endpoint="\/api\/support-chat"/);
  assert.doesNotMatch(supportClient, /workers\.dev\/api\/support-chat/);
  assert.doesNotMatch(server, /CLOUDFLARE_AI_API_TOKEN\s*:/);
});
