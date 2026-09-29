const JSON_HEADERS = { "content-type": "application/json; charset=utf-8" };
const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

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

async function staticResponse(request, env, url) {
  if (!env.ASSETS) return new Response("Assets binding unavailable", { status: 503 });
  let assetRequest = request;
  if (url.pathname === "/admin" || url.pathname === "/admin/") {
    const target = new URL(request.url);
    target.pathname = "/admin/index.html";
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
      if (url.pathname.startsWith("/api/")) return await handleApi(request, env, url);
      return await staticResponse(request, env, url);
    } catch (error) {
      const code = error?.message === "payload_too_large" ? 413 : 500;
      console.error("request_failed", url.pathname, error);
      return json({ ok: false, error: code === 413 ? "payload_too_large" : "internal_error" }, code);
    }
  },
};
