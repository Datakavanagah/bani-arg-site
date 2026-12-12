import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const projectRoot = new URL("../", import.meta.url);

async function availablePort() {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

function runtimeEnvironment(port, dataDirectory) {
  return {
    ...process.env,
    NODE_ENV: "production",
    PAYMENT_UI_PREVIEW: "true",
    PORT: String(port),
    HOST: "127.0.0.1",
    DATA_DIR: dataDirectory,
    PERSISTENT_VOLUME_MOUNTED: "true",
    PAAS_SINGLE_REPLICA: "true",
    ADMIN_USERNAME: "persistence-admin",
    ADMIN_PASSWORD: "PersistencePass1234",
    ADMIN_SESSION_SECRET: "a".repeat(48),
    FUKATIS_SESSION_SECRET: "b".repeat(48),
    OTP_SECRET: "c".repeat(48),
    RATE_LIMIT_SECRET: "d".repeat(48),
    INTEGRATIONS_ENCRYPTION_KEY: "e".repeat(48),
  };
}

function startRuntime(port, dataDirectory) {
  const child = spawn(process.execPath, ["runtime/node-server.mjs"], {
    cwd: new URL(".", projectRoot),
    stdio: ["ignore", "pipe", "pipe"],
    env: runtimeEnvironment(port, dataDirectory),
  });
  let output = "";
  child.stdout.on("data", (chunk) => output += chunk);
  child.stderr.on("data", (chunk) => output += chunk);
  return { child, output: () => output };
}

async function waitForReady(baseUrl, processState) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (processState.child.exitCode !== null) throw new Error(`runtime exited early: ${processState.output()}`);
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) {
        const preview=await fetch(`${baseUrl}/__preview/payment-result?state=success`);
        assert.ok(!(await preview.text()).includes('پیش‌نمایش طراحی'),'production must never serve mock payment success');
        return response.json();
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 75));
  }
  throw new Error(`runtime did not become ready: ${processState.output()}`);
}

async function stopRuntime(child) {
  if (child.exitCode !== null) return;
  child.kill("SIGTERM");
  await Promise.race([
    once(child, "exit"),
    new Promise((_, reject) => setTimeout(() => reject(new Error("runtime did not stop")), 5_000)),
  ]);
}

function pngFile(name) {
  const bytes = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");
  return new File([bytes], name, { type: "image/png" });
}

test("production refuses to start without an explicit persistent DATA_DIR", { timeout: 10_000 }, async () => {
  const port = await availablePort();
  const environment = { ...process.env, NODE_ENV: "production",
    PAYMENT_UI_PREVIEW: "true", PORT: String(port), HOST: "127.0.0.1" };
  for (const name of ["DATA_DIR", "SQLITE_PATH", "OBJECT_STORAGE_DIR", "ALLOW_EPHEMERAL_STORAGE"]) delete environment[name];
  const child = spawn(process.execPath, ["runtime/node-server.mjs"], {
    cwd: new URL(".", projectRoot),
    stdio: ["ignore", "pipe", "pipe"],
    env: environment,
  });
  let output = "";
  child.stdout.on("data", (chunk) => output += chunk);
  child.stderr.on("data", (chunk) => output += chunk);
  const [exitCode] = await once(child, "exit");
  assert.notEqual(exitCode, 0);
  assert.match(output, /Persistent storage is required in production/);
});

test("production refuses a DATA_DIR that was not confirmed as a mounted volume", { timeout: 10_000 }, async () => {
  const port = await availablePort();
  const dataDirectory = await mkdtemp(join(tmpdir(), "bani-arg-unconfirmed-"));
  const environment = runtimeEnvironment(port, dataDirectory);
  delete environment.PERSISTENT_VOLUME_MOUNTED;
  const child = spawn(process.execPath, ["runtime/node-server.mjs"], {
    cwd: new URL(".", projectRoot),
    stdio: ["ignore", "pipe", "pipe"],
    env: environment,
  });
  let output = "";
  child.stdout.on("data", (chunk) => output += chunk);
  child.stderr.on("data", (chunk) => output += chunk);
  try {
    const [exitCode] = await once(child, "exit");
    assert.notEqual(exitCode, 0);
    assert.match(output, /Persistent volume confirmation is missing/);
  } finally {
    if (child.exitCode === null) child.kill("SIGTERM");
    await rm(dataDirectory, { recursive: true, force: true });
  }
});

test("database records and uploaded files survive a runtime restart", { timeout: 30_000 }, async () => {
  const dataDirectory = await mkdtemp(join(tmpdir(), "bani-arg-persistent-"));
  let first;
  let second;
  try {
    const firstPort = await availablePort();
    first = startRuntime(firstPort, dataDirectory);
    const firstBase = `http://127.0.0.1:${firstPort}`;
    const firstHealth = await waitForReady(firstBase, first);
    assert.equal(firstHealth.storage, "configured-data-dir");
    assert.equal(firstHealth.durable_storage, true);
    assert.equal(firstHealth.production_ready, true);

    const login = await fetch(`${firstBase}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: firstBase },
      body: JSON.stringify({ username: "persistence-admin", password: "PersistencePass1234" }),
    });
    assert.equal(login.status, 200);
    const cookie = login.headers.get("set-cookie")?.split(";")[0];
    assert.ok(cookie);

    const created = await fetch(`${firstBase}/api/posts`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie, origin: firstBase },
      body: JSON.stringify({ title: "رکورد ماندگار", excerpt: "آزمون ماندگاری", body: "این داده پس از راه‌اندازی مجدد باید باقی بماند.", content_type: "news", category: "آزمون", status: "published" }),
    });
    assert.equal(created.status, 201);
    const postId = (await created.json()).id;

    const imagePayload = new FormData();
    imagePayload.set("image", pngFile("persistent-cover.png"));
    const uploaded = await fetch(`${firstBase}/api/admin/posts/${postId}/image`, {
      method: "POST",
      headers: { cookie, origin: firstBase },
      body: imagePayload,
    });
    assert.equal(uploaded.status, 201);
    await stopRuntime(first.child);

    const secondPort = await availablePort();
    second = startRuntime(secondPort, dataDirectory);
    const secondBase = `http://127.0.0.1:${secondPort}`;
    await waitForReady(secondBase, second);

    const secondLogin = await fetch(`${secondBase}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: secondBase },
      body: JSON.stringify({ username: "persistence-admin", password: "PersistencePass1234" }),
    });
    assert.equal(secondLogin.status, 200);
    const secondCookie = secondLogin.headers.get("set-cookie")?.split(";")[0];
    const posts = await fetch(`${secondBase}/api/posts`, { headers: { cookie: secondCookie, origin: secondBase } });
    assert.equal(posts.status, 200);
    assert.ok((await posts.json()).data.some((post) => post.id === postId && post.title === "رکورد ماندگار"));

    const image = await fetch(`${secondBase}/media/content/${postId}`);
    assert.equal(image.status, 200);
    assert.equal(image.headers.get("content-type"), "image/png");
  } finally {
    if (first) await stopRuntime(first.child).catch(() => {});
    if (second) await stopRuntime(second.child).catch(() => {});
    await rm(dataDirectory, { recursive: true, force: true });
  }
});
