/**
 * Professor Pappy API worker. Static files in ./dist are served by Cloudflare
 * directly; only requests under /api/* reach this code (see wrangler.toml).
 *
 * Sessions:
 *  - pp_tab   : a tablet bound to one child (set once with the family code)
 *  - pp_pappy : Pappy's dashboard (set with the 4-digit PIN)
 */
import { ensureDb } from "./schema";
import {
  FIVE_YEARS,
  PAPPY_COOKIE,
  TABLET_COOKIE,
  THIRTY_DAYS,
  clearCookie,
  getCookie,
  normalizeCode,
  randomToken,
  setCookie,
  verifySecret,
} from "./auth";

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
}

type Child = {
  id: string;
  name: string;
  birth_date: string;
  avatar: string | null;
  band_override: string | null;
  stretch: number;
  read_aloud: number | null;
};

const FAMILY = "fam_harmon";

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(data, { status, headers: { "cache-control": "no-store", ...headers } });

const bad = (error: string, status = 400) => json({ error }, status);

async function body<T>(req: Request): Promise<Partial<T>> {
  try {
    return (await req.json()) as Partial<T>;
  } catch {
    return {};
  }
}

const childOut = (c: Child) => ({
  id: c.id,
  name: c.name,
  birthDate: c.birth_date,
  avatar: c.avatar,
  bandOverride: c.band_override,
  stretch: !!c.stretch,
  readAloud: c.read_aloud === null || c.read_aloud === undefined ? null : !!c.read_aloud,
});

/** A local date (YYYY-MM-DD) from the tablet, accepted only if within a day of UTC now. */
function validLocalDate(d: unknown): string | null {
  if (typeof d !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
  const diff = Math.abs(Date.parse(d + "T12:00:00Z") - Date.now());
  return diff <= 36 * 3600 * 1000 ? d : null;
}

const clip = (s: unknown, n: number) => (typeof s === "string" ? s.trim().slice(0, n) : "");

/* ---------------- session lookups ---------------- */

async function tabletChild(req: Request, env: Env): Promise<Child | null> {
  const token = getCookie(req, TABLET_COOKIE);
  if (!token) return null;
  return env.DB.prepare(
    `SELECT c.* FROM session s JOIN child c ON c.id = s.child_id
     WHERE s.token = ? AND s.kind = 'tablet'`,
  )
    .bind(token)
    .first<Child>();
}

async function isPappy(req: Request, env: Env): Promise<boolean> {
  const token = getCookie(req, PAPPY_COOKIE);
  if (!token) return false;
  const row = await env.DB.prepare(`SELECT 1 AS ok FROM session WHERE token = ? AND kind = 'pappy'`)
    .bind(token)
    .first();
  return !!row;
}

async function bindTablet(env: Env, childId: string): Promise<string> {
  const token = randomToken();
  await env.DB.prepare(`INSERT INTO session (token, kind, child_id) VALUES (?, 'tablet', ?)`)
    .bind(token, childId)
    .run();
  return setCookie(TABLET_COOKIE, token, FIVE_YEARS);
}

async function listChildren(env: Env) {
  const { results } = await env.DB.prepare(
    `SELECT id, name FROM child WHERE family_id = ? ORDER BY birth_date`,
  )
    .bind(FAMILY)
    .all<{ id: string; name: string }>();
  return results;
}

/* ---------------- handlers ---------------- */

async function health(env: Env) {
  const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM child").first<{ n: number }>();
  return json({ ok: true, learners: row?.n ?? 0 });
}

/** Step 1 of tablet setup: check the family code, return the girls' names. */
async function setupCheck(req: Request, env: Env) {
  const { code } = await body<{ code: string }>(req);
  const fam = await env.DB.prepare(`SELECT setup_code_hash FROM family WHERE id = ?`)
    .bind(FAMILY)
    .first<{ setup_code_hash: string | null }>();
  if (!(await verifySecret(normalizeCode(String(code ?? "")), fam?.setup_code_hash)))
    return bad("wrong_code", 403);
  return json({ ok: true, children: await listChildren(env) });
}

/** Step 2 of tablet setup: bind this tablet to one child. */
async function setupClaim(req: Request, env: Env) {
  const { code, childId } = await body<{ code: string; childId: string }>(req);
  const fam = await env.DB.prepare(`SELECT setup_code_hash FROM family WHERE id = ?`)
    .bind(FAMILY)
    .first<{ setup_code_hash: string | null }>();
  if (!(await verifySecret(normalizeCode(String(code ?? "")), fam?.setup_code_hash)))
    return bad("wrong_code", 403);
  const child = await env.DB.prepare(`SELECT id FROM child WHERE id = ? AND family_id = ?`)
    .bind(String(childId ?? ""), FAMILY)
    .first();
  if (!child) return bad("no_such_child", 404);
  return json({ ok: true }, 200, { "set-cookie": await bindTablet(env, String(childId)) });
}

async function me(req: Request, env: Env) {
  const c = await tabletChild(req, env);
  if (!c) return bad("not_set_up", 401);
  return json({ child: childOut(c) });
}

async function setAvatar(req: Request, env: Env) {
  const c = await tabletChild(req, env);
  if (!c) return bad("not_set_up", 401);
  const { avatar } = await body<{ avatar: string }>(req);
  await env.DB.prepare(`UPDATE child SET avatar = ? WHERE id = ?`).bind(clip(avatar, 16), c.id).run();
  return json({ ok: true });
}

async function progress(req: Request, env: Env) {
  const c = await tabletChild(req, env);
  if (!c) return bad("not_set_up", 401);
  const { results } = await env.DB.prepare(
    `SELECT a.module_id AS moduleId, a.finished_at AS finishedAt, r.score, r.max_score AS max
     FROM activity a LEFT JOIN result r ON r.activity_id = a.id
     WHERE a.child_id = ? AND a.finished_at IS NOT NULL
     ORDER BY a.finished_at DESC`,
  )
    .bind(c.id)
    .all();
  return json({ done: results, stars: starsFor(results as StarRow[]) });
}

type StarRow = { score: number | null; max: number | null };
/** One star per finished module, two for a perfect quiz or game. */
const starsFor = (rows: StarRow[]) =>
  rows.reduce((n, r) => n + (r.max && r.score === r.max ? 2 : 1), 0);

type Complete = {
  moduleId: string;
  subject: string;
  topic: string;
  format: string;
  band: string;
  score: number;
  max: number;
  missed: string[];
  concepts: { key: string; summary: string }[];
};

/** A child finished a module: log it, score it, and update her concept log. */
async function complete(req: Request, env: Env) {
  const c = await tabletChild(req, env);
  if (!c) return bad("not_set_up", 401);
  const b = await body<Complete>(req);
  const moduleId = clip(b.moduleId, 120);
  if (!moduleId) return bad("missing_module");
  const subject = clip(b.subject, 40);
  const topic = clip(b.topic, 80);
  const id = randomToken(12);
  const missed = new Set((Array.isArray(b.missed) ? b.missed : []).map((k) => clip(k, 160)));
  const stmts: D1PreparedStatement[] = [
    env.DB.prepare(
      `INSERT INTO activity (id, child_id, module_id, subject, topic, format, band, finished_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
    ).bind(id, c.id, moduleId, subject, topic, clip(b.format, 20), clip(b.band, 20)),
  ];
  if (typeof b.max === "number" && b.max > 0) {
    stmts.push(
      env.DB.prepare(
        `INSERT INTO result (activity_id, score, max_score, missed_concepts) VALUES (?, ?, ?, ?)`,
      ).bind(id, Math.max(0, Math.min(b.max, Number(b.score) || 0)), b.max, JSON.stringify([...missed])),
    );
  }
  for (const k of (Array.isArray(b.concepts) ? b.concepts : []).slice(0, 40)) {
    const key = clip(k?.key, 160);
    if (!key) continue;
    const wasMissed = missed.has(key) ? 1 : 0;
    stmts.push(
      env.DB.prepare(
        `INSERT INTO concept_log (child_id, concept_key, subject, topic, summary, mastery, times_missed, last_seen)
         VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
         ON CONFLICT (child_id, concept_key) DO UPDATE SET
           times_missed = times_missed + excluded.times_missed,
           mastery = CASE
             WHEN excluded.times_missed > 0 THEN 'seen'
             WHEN mastery = 'seen' THEN 'practiced'
             ELSE 'mastered' END,
           last_seen = datetime('now')`,
      ).bind(c.id, key, subject, topic, clip(k?.summary, 200), wasMissed ? "seen" : "practiced", wasMissed),
    );
  }
  await env.DB.batch(stmts);
  return json({ ok: true });
}

/** Today's question status and past questions for this child. */
async function askStatus(req: Request, env: Env, url: URL) {
  const c = await tabletChild(req, env);
  if (!c) return bad("not_set_up", 401);
  const date = validLocalDate(url.searchParams.get("date"));
  if (!date) return bad("bad_date");
  const { results } = await env.DB.prepare(
    `SELECT id, request_text AS text, format, asked_on AS askedOn, status
     FROM request_log WHERE child_id = ? ORDER BY asked_on DESC LIMIT 60`,
  )
    .bind(c.id)
    .all<{ id: string; askedOn: string }>();
  return json({ askedToday: results.some((r) => r.askedOn === date), history: results });
}

async function ask(req: Request, env: Env) {
  const c = await tabletChild(req, env);
  if (!c) return bad("not_set_up", 401);
  const b = await body<{ text: string; inputKind: string; format: string; date: string }>(req);
  const date = validLocalDate(b.date);
  const text = clip(b.text, 300);
  if (!date) return bad("bad_date");
  if (!text) return bad("empty");
  const inputKind = ["typed", "spoken", "picture"].includes(String(b.inputKind)) ? String(b.inputKind) : "typed";
  const format = ["lesson", "quiz", "game"].includes(String(b.format)) ? String(b.format) : "lesson";
  try {
    await env.DB.prepare(
      `INSERT INTO request_log (id, child_id, request_text, input_kind, format, asked_on)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
      .bind(randomToken(8), c.id, text, inputKind, format, date)
      .run();
  } catch (e) {
    if (String(e).includes("UNIQUE")) return bad("already_asked_today", 409);
    throw e;
  }
  return json({ ok: true });
}

/* ---------------- Pappy's dashboard ---------------- */

async function pappyLogin(req: Request, env: Env) {
  const { pin } = await body<{ pin: string }>(req);
  const fam = await env.DB.prepare(`SELECT pin_hash FROM family WHERE id = ?`)
    .bind(FAMILY)
    .first<{ pin_hash: string | null }>();
  if (!(await verifySecret(String(pin ?? "").trim(), fam?.pin_hash))) return bad("wrong_pin", 403);
  const token = randomToken();
  await env.DB.prepare(`INSERT INTO session (token, kind) VALUES (?, 'pappy')`).bind(token).run();
  return json({ ok: true }, 200, { "set-cookie": setCookie(PAPPY_COOKIE, token, THIRTY_DAYS) });
}

async function pappyLogout(req: Request, env: Env) {
  const token = getCookie(req, PAPPY_COOKIE);
  if (token) await env.DB.prepare(`DELETE FROM session WHERE token = ?`).bind(token).run();
  return json({ ok: true }, 200, { "set-cookie": clearCookie(PAPPY_COOKIE) });
}

/** Everything the dashboard shows, for every child. */
async function pappyOverview(req: Request, env: Env) {
  if (!(await isPappy(req, env))) return bad("pin_required", 401);
  const { results: kids } = await env.DB.prepare(
    `SELECT * FROM child WHERE family_id = ? ORDER BY birth_date`,
  )
    .bind(FAMILY)
    .all<Child>();
  const children = [];
  for (const k of kids) {
    const [acts, reqs, concepts, devices] = await env.DB.batch([
      env.DB.prepare(
        `SELECT a.module_id AS moduleId, a.subject, a.topic, a.format, a.finished_at AS finishedAt,
                r.score, r.max_score AS max, r.missed_concepts AS missed
         FROM activity a LEFT JOIN result r ON r.activity_id = a.id
         WHERE a.child_id = ? AND a.finished_at IS NOT NULL ORDER BY a.finished_at DESC LIMIT 200`,
      ).bind(k.id),
      env.DB.prepare(
        `SELECT id, request_text AS text, input_kind AS inputKind, format, asked_on AS askedOn, status
         FROM request_log WHERE child_id = ? ORDER BY asked_on DESC LIMIT 100`,
      ).bind(k.id),
      env.DB.prepare(
        `SELECT concept_key AS key, subject, topic, summary, mastery, times_missed AS timesMissed, last_seen AS lastSeen
         FROM concept_log WHERE child_id = ? ORDER BY last_seen DESC LIMIT 400`,
      ).bind(k.id),
      env.DB.prepare(`SELECT COUNT(*) AS n FROM session WHERE kind = 'tablet' AND child_id = ?`).bind(k.id),
    ]);
    const activities = acts.results as (StarRow & Record<string, unknown>)[];
    children.push({
      ...childOut(k),
      stars: starsFor(activities),
      activities,
      requests: reqs.results,
      concepts: concepts.results,
      devices: (devices.results[0] as { n: number })?.n ?? 0,
    });
  }
  return json({ children });
}

/** Pappy can point the device he's on at either girl (handy for testing). */
async function pappyUseDevice(req: Request, env: Env) {
  if (!(await isPappy(req, env))) return bad("pin_required", 401);
  const { childId } = await body<{ childId: string }>(req);
  const child = await env.DB.prepare(`SELECT id FROM child WHERE id = ? AND family_id = ?`)
    .bind(String(childId ?? ""), FAMILY)
    .first();
  if (!child) return bad("no_such_child", 404);
  return json({ ok: true }, 200, { "set-cookie": await bindTablet(env, String(childId)) });
}

const BANDS = ["seedling", "sprout", "explorer", "adventurer", "scholar"];

/** Pappy changes a girl's level, stretch, or read-aloud from the dashboard. */
async function pappyChild(req: Request, env: Env) {
  if (!(await isPappy(req, env))) return bad("pin_required", 401);
  const b = await body<{ id: string; bandOverride: string | null; stretch: boolean; readAloud: boolean | null }>(req);
  const band = b.bandOverride && BANDS.includes(b.bandOverride) ? b.bandOverride : null;
  const read = b.readAloud === null || b.readAloud === undefined ? null : b.readAloud ? 1 : 0;
  const r = await env.DB.prepare(
    `UPDATE child SET band_override = ?, stretch = ?, read_aloud = ? WHERE id = ? AND family_id = ?`,
  )
    .bind(band, b.stretch ? 1 : 0, read, clip(b.id, 40), FAMILY)
    .run();
  if (!r.meta.changes) return bad("no_such_child", 404);
  return json({ ok: true });
}

/** Mark a question answered or redirected (and optionally which module answers it). */
async function pappyRequest(req: Request, env: Env) {
  if (!(await isPappy(req, env))) return bad("pin_required", 401);
  const b = await body<{ id: string; status: string; moduleId: string }>(req);
  const status = ["waiting", "answered", "redirected"].includes(String(b.status)) ? String(b.status) : null;
  if (!status) return bad("bad_status");
  await env.DB.prepare(`UPDATE request_log SET status = ?, answer_module_id = COALESCE(?, answer_module_id) WHERE id = ?`)
    .bind(status, b.moduleId ? clip(b.moduleId, 120) : null, clip(b.id, 40))
    .run();
  return json({ ok: true });
}

/* ---------------- router ---------------- */

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;
    const m = request.method;

    try {
      await ensureDb(env.DB);

      if (pathname === "/api/health" && m === "GET") return await health(env);
      if (pathname === "/api/setup/check" && m === "POST") return await setupCheck(request, env);
      if (pathname === "/api/setup/claim" && m === "POST") return await setupClaim(request, env);
      if (pathname === "/api/me" && m === "GET") return await me(request, env);
      if (pathname === "/api/me/avatar" && m === "POST") return await setAvatar(request, env);
      if (pathname === "/api/progress" && m === "GET") return await progress(request, env);
      if (pathname === "/api/complete" && m === "POST") return await complete(request, env);
      if (pathname === "/api/ask" && m === "GET") return await askStatus(request, env, url);
      if (pathname === "/api/ask" && m === "POST") return await ask(request, env);
      if (pathname === "/api/pappy/login" && m === "POST") return await pappyLogin(request, env);
      if (pathname === "/api/pappy/logout" && m === "POST") return await pappyLogout(request, env);
      if (pathname === "/api/pappy/overview" && m === "GET") return await pappyOverview(request, env);
      if (pathname === "/api/pappy/device" && m === "POST") return await pappyUseDevice(request, env);
      if (pathname === "/api/pappy/request" && m === "POST") return await pappyRequest(request, env);
      if (pathname === "/api/pappy/child" && m === "POST") return await pappyChild(request, env);

      return bad("not_found", 404);
    } catch (err) {
      console.error("api error", pathname, err);
      return json({ error: "server_error" }, 500);
    }
  },
} satisfies ExportedHandler<Env>;
