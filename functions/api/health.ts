interface Env {
  DB: D1Database;
}

/**
 * GET /api/health — confirms the function can reach D1.
 * Returns only a count, never names: this endpoint is public.
 */
export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  try {
    const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM child").first<{ n: number }>();
    return Response.json(
      { ok: true, learners: row?.n ?? 0 },
      { headers: { "cache-control": "no-store" } },
    );
  } catch {
    return Response.json({ ok: false, learners: 0 }, { status: 500 });
  }
};
