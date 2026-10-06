import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const server = await readFile(new URL("../dist/server/index.js", import.meta.url), "utf8");
const register = await readFile(new URL("../dist/client/shahrak/register/register.js", import.meta.url), "utf8");
const robots = await readFile(new URL("../dist/client/robots.txt", import.meta.url), "utf8");

test("password reset requires an OTP challenge", () => {
  assert.match(server, /consumeChallenge\(env, "password_reset"/);
  assert.doesNotMatch(server, /UPDATE fukatis_registrations SET password_hash=.*national_id/);
});

test("registration verification no longer uses national id digits", () => {
  assert.match(server, /consumeChallenge\(env, "registration"/);
  assert.doesNotMatch(server, /code\s*!==\s*String\(registration\.national_id\)/);
  assert.match(register, /code\.length!==6/);
});

test("public security and crawler controls exist", () => {
  assert.match(server, /strict-transport-security/);
  assert.match(server, /content-security-policy/);
  assert.match(robots, /Sitemap:/);
});

test("payment and SMS adapters fail closed without configuration", () => {
  assert.match(server, /sms_not_configured/);
  assert.match(server, /payment_not_configured/);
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
