// Dawa Setu data API, a Neon Function next to the database.
//   GET  /stats        row counts of the official tables + today's checks by verdict
//   GET  /batch?no=X   CDSCO alerts for a batch number, straight from Postgres
//   POST /check        record one anonymous check {kind, level, names}; no user data is accepted
//   POST /live         a sealed Realtime query: today's checks by verdict, live
//   POST /week         a sealed Realtime query: the last 7 days' checks grouped by official names and verdict (impact screen)
// Public and read-mostly; the browser calls it directly, so CORS is limited to the site's origins.
import { attachDatabasePool } from "@neon/functions";
import { createRealtime, rawSql } from "@neon/realtime/server";
import pg from "pg";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
attachDatabasePool(pool);
const realtime = createRealtime({ secret: process.env.NEON_REALTIME_SECRET!, db: new URL(process.env.DATABASE_URL!).pathname.slice(1) });

const ORIGINS = new Set(["https://dawa-setu-two.vercel.app", "http://localhost:5173"]);
const KINDS = new Set(["combo", "batch", "photo", "msg", "chat"]);
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }); // YYYY-MM-DD in India

const liveQuery = (day: string) =>
  rawSql<{ level: string; n: number }>(`SELECT level, count(*)::int AS n FROM checks WHERE day = $1::date GROUP BY level`, [day]);

// ponytail: grouped rows capped at 200; the impact screen sums them, a dedicated rollup table if traffic ever grows.
const weekQuery = (from: string) =>
  rawSql<{ names: string[]; level: string; n: number }>(
    `SELECT names, level, count(*)::int AS n FROM checks WHERE day >= $1::date GROUP BY names, level ORDER BY n DESC, level LIMIT 200`, [from]);
const weekStart = () => new Date(Date.now() - 6 * 864e5).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

export default async function handler(req: Request): Promise<Response> {
  const origin = req.headers.get("origin") ?? "";
  const cors: Record<string, string> = ORIGINS.has(origin)
    ? { "access-control-allow-origin": origin, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type", vary: "origin" }
    : {};
  const json = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  const url = new URL(req.url);
  try {
    if (req.method === "GET" && url.pathname === "/stats") {
      const { rows: [counts] } = await pool.query(`SELECT
        (SELECT count(*)::int FROM banned_fdc) banned_fdc, (SELECT count(*)::int FROM alerts) alerts,
        (SELECT count(*)::int FROM h2_brands) h2_brands, (SELECT count(*)::int FROM nlem) nlem,
        (SELECT count(*)::int FROM jan_aushadhi) jan_aushadhi`);
      const { rows: checks } = await pool.query(`SELECT level, count(*)::int n FROM checks WHERE day = $1::date GROUP BY level`, [today()]);
      return json({ ok: true, tables: counts, today: checks });
    }
    if (req.method === "GET" && url.pathname === "/batch") {
      const no = (url.searchParams.get("no") ?? "").trim();
      if (!/^[A-Za-z0-9][A-Za-z0-9 .\-\/]{2,19}$/.test(no)) return json({ ok: false, error: "bad_batch" }, 400);
      const { rows } = await pool.query(
        `SELECT type, batch, product, brand, maker, mfg, exp, result, lab, month, note FROM alerts WHERE bkey(batch) = bkey($1) LIMIT 20`, [no]);
      return json({ ok: true, alerts: rows });
    }
    if (req.method === "POST" && url.pathname === "/check") {
      if (!ORIGINS.has(origin)) return json({ ok: false, error: "origin" }, 403);
      const b = await req.json().catch(() => ({}));
      const names = Array.isArray(b.names) ? b.names : [];
      // Only short official-looking names: free text (a message, a person's name) has nowhere to go.
      // ponytail: no per-client rate limit, so the counter can be inflated; add an edge rate limit if it is ever used for decisions.
      if (!KINDS.has(b.kind) || !/^[a-z_]{2,20}$/.test(b.level ?? "") || names.length > 8 ||
          !names.every((n: unknown) => typeof n === "string" && /^[a-z0-9 ()\-]{2,40}$/.test(n))) return json({ ok: false, error: "bad_check" }, 400);
      await pool.query(`INSERT INTO checks (kind, level, names, day) VALUES ($1, $2, $3, $4::date)`, [b.kind, b.level, names, today()]);
      return json({ ok: true });
    }
    if (req.method === "POST" && url.pathname === "/live") return json(await realtime.seal({ query: liveQuery(today()) }));
    if (req.method === "POST" && url.pathname === "/week") return json(await realtime.seal({ query: weekQuery(weekStart()) }));
    return json({ ok: false, error: "not_found" }, 404);
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: "server" }, 500);
  }
}
