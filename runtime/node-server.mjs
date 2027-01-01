import {createSamanyarMount} from './samanyar-mount.mjs';
import { createServer } from "node:http";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, open, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { isIP } from "node:net";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { brotliCompressSync, constants as zlibConstants, gzipSync } from "node:zlib";

import worker from "../dist/server/index.js";
import { resultPage } from "../dist/server/zibal-payments.js";

const runtimeRoot = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(runtimeRoot, "..");
const clientRoot = join(projectRoot, "dist", "client");
const configuredDataRoot = String(process.env.DATA_DIR || "").trim();
const allowEphemeralStorage = process.env.ALLOW_EPHEMERAL_STORAGE === "true";
const productionRuntime = process.env.NODE_ENV === "production";
const persistentVolumeConfirmed = process.env.PERSISTENT_VOLUME_MOUNTED === "true";

if (productionRuntime && !configuredDataRoot && !allowEphemeralStorage) {
  throw new Error("Persistent storage is required in production. Mount a persistent volume and set DATA_DIR to its absolute mount path (for example /data).");
}
if (productionRuntime && configuredDataRoot && !persistentVolumeConfirmed && !allowEphemeralStorage) {
  throw new Error("Persistent volume confirmation is missing. Mount the volume at DATA_DIR, then set PERSISTENT_VOLUME_MOUNTED=true.");
}

const dataRoot = resolve(configuredDataRoot || join(projectRoot, "data"));
const databasePath = resolve(process.env.SQLITE_PATH || join(dataRoot, "bani-arg.sqlite"));
const objectRoot = resolve(process.env.OBJECT_STORAGE_DIR || join(dataRoot, "objects"));
const port = parsePort(process.env.PORT || "3000");
const host = process.env.HOST || "0.0.0.0";

if (productionRuntime && !allowEphemeralStorage) {
  assertStoragePath("SQLITE_PATH", databasePath, dataRoot);
  assertStoragePath("OBJECT_STORAGE_DIR", objectRoot, dataRoot);
}

await mkdir(dirname(databasePath), { recursive: true });
await mkdir(objectRoot, { recursive: true });

const sqlite = new DatabaseSync(databasePath, { enableForeignKeyConstraints: true });
// Persist each committed WAL transaction before reporting financial success.
sqlite.exec("PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000;");
await applyMigrations(sqlite);
const integrityResult = sqlite.prepare("PRAGMA quick_check(1)").get();
if (Object.values(integrityResult || {})[0] !== "ok") throw new Error("SQLite integrity check failed; the service will not accept writes until the persistent database is restored.");
sqlite.exec("PRAGMA wal_checkpoint(PASSIVE);");

const env = {
  ...process.env,
  RUNTIME_STORAGE_MODE: configuredDataRoot && persistentVolumeConfirmed ? "configured-data-dir" : allowEphemeralStorage ? "ephemeral-override" : "development-data-dir",
  RUNTIME_PERSISTENT_VOLUME: persistentVolumeConfirmed ? "confirmed" : "unconfirmed",
  RUNTIME_SINGLE_REPLICA: process.env.PAAS_SINGLE_REPLICA === "true" ? "confirmed" : "unconfirmed",
  DB: createD1Compatibility(sqlite),
  FUKATIS_DOCUMENTS: createLocalObjectStore(objectRoot),
  ASSETS: createStaticAssetsBinding(clientRoot),
};

const samanyarMount=await createSamanyarMount(process.env);
const server = createServer(async (request, response) => {
  try {
    if(samanyarMount.handle(request,response))return;
    const webRequest = await toWebRequest(request);
    const previewURL = new URL(webRequest.url);
    const localPreview = process.env.NODE_ENV === 'development' && process.env.PAYMENT_UI_PREVIEW === 'true' && host === '127.0.0.1' && ['127.0.0.1','localhost'].includes(previewURL.hostname) && previewURL.pathname === '/__preview/payment-result' && request.method === 'GET';
    const state = previewURL.searchParams.get('state');
    const previewTx = {success:{status:'paid'},pending:{status:'created'},failed:{status:'failed'},test:{status:'paid',is_test:true}}[state] || null;
    const webResponse = localPreview ? resultPage(previewTx,{preview:true}) : await worker.fetch(webRequest, env);
    await sendWebResponse(response, webResponse, request.method === "HEAD", request.headers["accept-encoding"] || "");
  } catch (error) {
    console.error("node_request_failed", safeRequestPath(request.url), safeError(error));
    if (!response.headersSent) {
      response.writeHead(500, {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
      });
    }
    response.end(JSON.stringify({ ok: false, error: "internal_error" }));
  }
});

let dailyBackupTimer;

server.requestTimeout = 30_000;
server.headersTimeout = 35_000;
server.keepAliveTimeout = 5_000;
server.listen(port, host, () => {
  console.log(`bani-arg-site listening on http://${host}:${port}`);
  console.log(`persistent storage: ${configuredDataRoot && persistentVolumeConfirmed ? "confirmed" : "not confirmed"}; data directory: ${dataRoot}`);
  scheduleDailyBackup();
  const catchUpTimer=setTimeout(() => triggerDailyBackup("startup-catch-up"),15_000);
  catchUpTimer.unref();
});

for (const signal of ["SIGTERM", "SIGINT"]) {
  process.once(signal, () => {
    if (dailyBackupTimer) clearTimeout(dailyBackupTimer);
    void samanyarMount.close();
    server.close(() => {
      try { sqlite.exec("PRAGMA wal_checkpoint(TRUNCATE); PRAGMA optimize;"); }
      catch (error) { console.error("sqlite_shutdown_checkpoint_failed", safeError(error)); }
      sqlite.close();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  });
}

function millisecondsUntilNextBackup(now = new Date()) {
  const next = new Date(now);
  next.setUTCHours(0, 30, 0, 0);
  if (next <= now) next.setUTCDate(next.getUTCDate() + 1);
  return next.getTime() - now.getTime();
}

function scheduleDailyBackup() {
  dailyBackupTimer=setTimeout(async()=>{
    await triggerDailyBackup("daily-schedule");
    scheduleDailyBackup();
  },millisecondsUntilNextBackup());
  dailyBackupTimer.unref();
}

async function triggerDailyBackup(source) {
  const pending=[];
  try {
    await worker.scheduled(
      { scheduledTime:Date.now(),cron:"node-daily-backup",source },
      env,
      { waitUntil(task){ pending.push(Promise.resolve(task)); } },
    );
    await Promise.all(pending);
  } catch (error) {
    console.error("node_daily_backup_failed",source,safeError(error));
  }
}

function parsePort(value) {
  const parsed = Number.parseInt(String(value), 10);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65_535) throw new Error("PORT must be an integer between 1 and 65535");
  return parsed;
}

function assertStoragePath(name, targetPath, rootPath) {
  const pathFromRoot = relative(rootPath, targetPath);
  if (pathFromRoot === "" || (!pathFromRoot.startsWith(`..${sep}`) && pathFromRoot !== ".." && !isAbsolute(pathFromRoot))) return;
  throw new Error(`${name} must be located inside DATA_DIR in production so deployments cannot split persistent data across ephemeral paths.`);
}

async function toWebRequest(request) {
  const headers = new Headers();
  for (const [name, value] of Object.entries(request.headers)) {
    if (Array.isArray(value)) for (const item of value) headers.append(name, item);
    else if (value !== undefined) headers.set(name, value);
  }
  headers.set("cf-connecting-ip", trustedClientIp(request));
  const proto = headers.get("x-forwarded-proto") || "http";
  const authority = headers.get("x-forwarded-host") || headers.get("host") || `localhost:${port}`;
  const url = `${proto}://${authority}${request.url || "/"}`;
  const method = request.method || "GET";
  const body = method === "GET" || method === "HEAD" ? undefined : await readRequestBody(request, 12 * 1024 * 1024);
  return new Request(url, { method, headers, body, redirect: "manual" });
}

function trustedClientIp(request) {
  const headerName=String(process.env.TRUST_PROXY_IP_HEADER||"").trim().toLowerCase();
  if(headerName){
    const raw=request.headers[headerName];
    const value=Array.isArray(raw)?raw[0]:raw;
    if(value){
      const entries=String(value).split(",").map((item)=>item.trim()).filter(Boolean);
      const hops=Math.max(1,Math.min(10,Number.parseInt(process.env.TRUST_PROXY_HOPS||"1",10)||1));
      const candidate=entries[Math.max(0,entries.length-hops)]?.replace(/^\[|\]$/g,"");
      if(candidate&&isIP(candidate))return candidate;
    }
  }
  const socketIp=String(request.socket.remoteAddress||"").replace(/^::ffff:/,"").replace(/^\[|\]$/g,"");
  return isIP(socketIp)?socketIp:"unknown";
}

async function readRequestBody(request, maximumBytes) {
  const declared = Number.parseInt(request.headers["content-length"] || "0", 10);
  if (Number.isFinite(declared) && declared > maximumBytes) throw new Error("request_body_too_large");
  const chunks = [];
  let total = 0;
  for await (const chunk of request) {
    total += chunk.length;
    if (total > maximumBytes) throw new Error("request_body_too_large");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function sendWebResponse(response, webResponse, omitBody, acceptedEncodings) {
  response.statusCode = webResponse.status;
  response.statusMessage = webResponse.statusText || response.statusMessage;
  let body = omitBody || !webResponse.body ? null : Buffer.from(await webResponse.arrayBuffer());
  const contentType=webResponse.headers.get("content-type") || "";
  const compressible=/^(?:text\/|application\/(?:javascript|json|ld\+json|xml)|image\/svg\+xml)/i.test(contentType);
  let contentEncoding="";
  if(body && body.length>=1024 && compressible && !webResponse.headers.has("content-encoding") && !webResponse.headers.has("content-range") && ![204,206,304].includes(webResponse.status)) {
    const accepted=String(acceptedEncodings).toLowerCase();
    if(/(?:^|,)\s*br\b/.test(accepted)) {body=brotliCompressSync(body,{params:{[zlibConstants.BROTLI_PARAM_QUALITY]:5}});contentEncoding="br";}
    else if(/(?:^|,)\s*gzip\b/.test(accepted)) {body=gzipSync(body,{level:6});contentEncoding="gzip";}
  }
  const setCookies = typeof webResponse.headers.getSetCookie === "function" ? webResponse.headers.getSetCookie() : [];
  for (const [name, value] of webResponse.headers) {
    const lower=name.toLowerCase();
    if (lower !== "set-cookie" && (lower !== "content-length" || omitBody)) response.setHeader(name, value);
  }
  if(contentEncoding){response.setHeader("content-encoding",contentEncoding);response.setHeader("vary",mergeVaryHeader(webResponse.headers.get("vary"),"Accept-Encoding"));}
  if(body) response.setHeader("content-length",String(body.length));
  if (setCookies.length) response.setHeader("set-cookie", setCookies);
  else if (webResponse.headers.has("set-cookie")) response.setHeader("set-cookie", webResponse.headers.get("set-cookie"));
  if (!body) return response.end();
  response.end(body);
}

function mergeVaryHeader(current, value) {
  const values=new Set(String(current || "").split(",").map(item=>item.trim()).filter(Boolean));
  values.add(value);
  return [...values].join(", ");
}

function createD1Compatibility(database) {
  class BoundStatement {
    constructor(sql, parameters = []) {
      this.sql = sql;
      this.parameters = parameters.map(normalizeSqlValue);
    }
    bind(...parameters) { return new BoundStatement(this.sql, parameters); }
    first(column) {
      const row = database.prepare(this.sql).get(...this.parameters);
      if (!row) return null;
      return column ? row[column] ?? null : row;
    }
    all() { return { success: true, results: database.prepare(this.sql).all(...this.parameters) }; }
    run() { return runStatement(database, this.sql, this.parameters); }
    raw() { return database.prepare(this.sql).all(...this.parameters).map((row) => Object.values(row)); }
  }

  return {
    prepare(sql) { return new BoundStatement(sql); },
    batch(statements) {
      database.exec("BEGIN IMMEDIATE");
      try {
        const results = statements.map((statement) => /^\s*(?:SELECT|WITH|PRAGMA)\b/i.test(statement.sql)
          ? { success:true,results:database.prepare(statement.sql).all(...statement.parameters),meta:{changes:0} }
          : runStatement(database, statement.sql, statement.parameters));
        database.exec("COMMIT");
        return results;
      } catch (error) {
        database.exec("ROLLBACK");
        throw error;
      }
    },
    exec(sql) {
      database.exec(sql);
      return { count: 1, duration: 0 };
    },
  };
}

function runStatement(database, sql, parameters) {
  const result = database.prepare(sql).run(...parameters);
  const lastRowId = typeof result.lastInsertRowid === "bigint" ? Number(result.lastInsertRowid) : result.lastInsertRowid;
  return { success: true, meta: { changes: result.changes, last_row_id: lastRowId || undefined }, results: [] };
}

function normalizeSqlValue(value) {
  if (value === undefined) return null;
  if (typeof value === "boolean") return value ? 1 : 0;
  return value;
}

async function applyMigrations(database) {
  database.exec("CREATE TABLE IF NOT EXISTS _node_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
  const migrationDirectory = join(projectRoot, "drizzle");
  const migrations = ["0000_lush_korath.sql", "0001_fukatis_registration.sql", "0002_security_integrations.sql", "0003_saman_customizer.sql", "0004_external_services_backups.sql", "0005_atomic_capacity_reservations.sql", "0006_update_saman_branding.sql", "0007_content_editor.sql", "0008_saman_groundbreaking_news.sql"];
  migrations.push("0009_news_images.sql");
  migrations.push("0010_saman_construction_videos.sql");
  migrations.push("0011_document_review_status.sql");
  migrations.push("0012_saman_bank_maskan_visit.sql");
  migrations.push("0013_zibal_invoices.sql");
  migrations.push("0014_saman_participation_wallet.sql");
  migrations.push("0015_admin_account_controls.sql");
  migrations.push("0016_document_resubmission.sql");
  migrations.push("0017_support_and_terms.sql");
  migrations.push("0018_admin_profile_edits.sql");
  migrations.push("0019_admin_phone_override.sql");
  migrations.push("0020_document_review_sms.sql");
  migrations.push("0021_reopen_document_review.sql");
  migrations.push("0022_sms_delivery_status.sql");
  migrations.push("0023_security_activity.sql");
  migrations.push("0024_payment_access.sql");
  migrations.push("0025_arak_wastewater_news.sql");
  migrations.push("0026_shahrak_checks.sql");
  let schemaBackupCreated=false;
  for (const name of migrations) {
    if (database.prepare("SELECT 1 FROM _node_migrations WHERE name=?").get(name)) continue;
    const sql = await readFile(join(migrationDirectory, name), "utf8");
    if(!schemaBackupCreated && ['0023_security_activity.sql','0024_payment_access.sql'].includes(name)){
      const directory=join(dataRoot,'migration-backups');
      await mkdir(directory,{recursive:true});
      database.prepare('VACUUM INTO ?').run(join(directory,'before-'+name.replace('.sql','')+'-'+Date.now()+'-'+randomUUID()+'.sqlite'));
      schemaBackupCreated=true;
      console.info('migration_backup_created',name);
    }
    database.exec("BEGIN IMMEDIATE");
    try {
      for (const statement of sql.split("--> statement-breakpoint").map((item) => item.trim()).filter(Boolean)) database.exec(statement);
      database.prepare("INSERT INTO _node_migrations(name) VALUES(?)").run(name);
      database.exec("COMMIT");
    } catch (error) {
      database.exec("ROLLBACK");
      throw new Error(`Migration ${name} failed: ${safeError(error)}`);
    }
  }
}

function createLocalObjectStore(root) {
  const location = (key) => {
    const digest = createHash("sha256").update(String(key)).digest("hex");
    return { data: join(root, `${digest}.bin`), metadata: join(root, `${digest}.json`) };
  };
  return {
    async put(key, value, options = {}) {
      const paths = location(key);
      const bytes = await toBuffer(value);
      const suffix = `${process.pid}-${randomUUID()}`;
      const temporaryData = `${paths.data}.${suffix}.tmp`;
      const temporaryMetadata = `${paths.metadata}.${suffix}.tmp`;
      await writeFile(temporaryData, bytes, { mode: 0o600 });
      await writeFile(temporaryMetadata, JSON.stringify({ key: String(key), metadata: options.metadata || {} }), { mode: 0o600 });
      await rename(temporaryData, paths.data);
      await rename(temporaryMetadata, paths.metadata);
    },
    async getWithMetadata(key, type = "text") {
      const paths = location(key);
      try {
        const [value, record] = await Promise.all([readFile(paths.data), readFile(paths.metadata, "utf8")]);
        const parsed = JSON.parse(record);
        return { value: type === "arrayBuffer" ? value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength) : value.toString("utf8"), metadata: parsed.metadata || {} };
      } catch (error) {
        if (error?.code === "ENOENT") return null;
        throw error;
      }
    },
    async delete(key) {
      const paths = location(key);
      await Promise.all([unlink(paths.data).catch(ignoreMissing), unlink(paths.metadata).catch(ignoreMissing)]);
    },
  };
}

async function toBuffer(value) {
  if (Buffer.isBuffer(value)) return value;
  if (value instanceof Uint8Array) return Buffer.from(value);
  if (value instanceof ArrayBuffer) return Buffer.from(value);
  if (value && typeof value.arrayBuffer === "function") return Buffer.from(await value.arrayBuffer());
  return Buffer.from(String(value));
}

function ignoreMissing(error) {
  if (error?.code !== "ENOENT") throw error;
}

function createStaticAssetsBinding(root) {
  const mimeTypes = new Map([
    [".html", "text/html; charset=utf-8"], [".css", "text/css; charset=utf-8"], [".js", "text/javascript; charset=utf-8"],
    [".json", "application/json; charset=utf-8"], [".svg", "image/svg+xml"], [".png", "image/png"], [".jpg", "image/jpeg"],
    [".jpeg", "image/jpeg"], [".webp", "image/webp"], [".mp4", "video/mp4"], [".ico", "image/x-icon"], [".woff", "font/woff"],
    [".woff2", "font/woff2"], [".ttf", "font/ttf"], [".xml", "application/xml; charset=utf-8"], [".txt", "text/plain; charset=utf-8"],
  ]);
  return {
    async fetch(request) {
      let pathname;
      try { pathname = decodeURIComponent(new URL(request.url).pathname); }
      catch { return new Response("Bad request", { status: 400 }); }
      const relative = pathname.replaceAll("\\", "/").replace(/^\/+/, "");
      const candidates = relative === "" ? ["index.html"] : relative.endsWith("/") ? [`${relative}index.html`] : [relative, `${relative}.html`, `${relative}/index.html`];
      for (const candidate of candidates) {
        const filePath = resolve(root, candidate);
        if (filePath !== root && !filePath.startsWith(`${root}${sep}`)) continue;
        try {
          const info = await stat(filePath);
          if (!info.isFile()) continue;
          const file = await open(filePath, "r");
          try {
            const headers = {
              "content-type": mimeTypes.get(extname(filePath).toLowerCase()) || "application/octet-stream",
              "content-length": String(info.size),
            };
            const rangeValue = request.headers.get("range");
            if (rangeValue) {
              const range = parseSingleByteRange(rangeValue, info.size);
              headers["accept-ranges"] = "bytes";
              if (!range) {
                headers["content-range"] = `bytes */${info.size}`;
                headers["content-length"] = "0";
                return new Response(null, { status: 416, headers });
              }
              const length = range.end - range.start + 1;
              const bytes = Buffer.allocUnsafe(length);
              const result = await file.read(bytes, 0, length, range.start);
              headers["content-range"] = `bytes ${range.start}-${range.end}/${info.size}`;
              headers["content-length"] = String(result.bytesRead);
              return new Response(request.method === "HEAD" ? null : bytes.subarray(0, result.bytesRead), { status: 206, headers });
            }
            if (extname(filePath).toLowerCase() === ".mp4") headers["accept-ranges"] = "bytes";
            const bytes = request.method === "HEAD" ? null : await file.readFile();
            return new Response(bytes, { headers });
          } finally {
            await file.close();
          }
        } catch (error) {
          if (error?.code !== "ENOENT") throw error;
        }
      }
      return new Response("Not found", { status: 404 });
    },
  };
}

function parseSingleByteRange(value, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(String(value || "").trim());
  if (!match || (!match[1] && !match[2]) || !Number.isSafeInteger(size) || size < 1) return null;
  let start;
  let end;
  if (!match[1]) {
    const suffix = Number(match[2]);
    if (!Number.isSafeInteger(suffix) || suffix < 1) return null;
    start = Math.max(size - suffix, 0);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] ? Number(match[2]) : size - 1;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || start > end) return null;
    end = Math.min(end, size - 1);
  }
  return { start, end };
}

function safeRequestPath(value) {
  try { return new URL(value || "/", "http://localhost").pathname; }
  catch { return "/"; }
}

function safeError(error) {
  return String(error?.message || "unknown_error").replace(/[\r\n]/g, " ").slice(0, 500);
}
