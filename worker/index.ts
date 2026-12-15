/**
 * Professor Pappy API worker. Static files in ./dist are served by Cloudflare
 * directly; only requests under /api/* reach this code (see wrangler.toml).
 */
import { ensureDb } from "./schema";

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
}

const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "cache-control": "no-store" } });

/** GET /api/health — confirms the worker can reach D1. Count only: this endpoint is public. */
async function health(env: Env): Promise<Response> {
  try {
    await ensureDb(env.DB);
    const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM child").first<{ n: number }>();
    return json({ ok: true, learners: row?.n ?? 0 });
  } catch {
    return json({ ok: false, learners: 0 }, 500);
  }
}

export default {
  async fetch(request, env): Promise<Response> {
    const { pathname } = new URL(request.url);

    if (pathname === "/api/health" && request.method === "GET") return health(env);

    return json({ error: "not_found" }, 404);
  },
} satisfies ExportedHandler<Env>;
