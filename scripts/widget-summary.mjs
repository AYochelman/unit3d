#!/usr/bin/env node
/**
 * The numbers behind the owner's iPhone widget, as totals only.
 *
 * Orders, expenses and site visits are behind the admin sign-in, and a widget
 * may not carry a password. So a scheduled GitHub run reads them with the
 * service key and writes one small file of sums — no names, phones, mails or
 * addresses — to the `widget-data` branch, which the widget fetches from
 * raw.githubusercontent.com. The owner approved that these sums are public
 * (17.12.2026). Income follows lib/finance.ts: approved, priced orders of the
 * month plus income rows; expenses follow amountInMonth.
 *
 *   SUPABASE_SERVICE_KEY=... node scripts/widget-summary.mjs out.json
 *   node scripts/widget-summary.mjs --test
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { answeredIds } from "./lib/answered.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://unit-3d.com";
const TZ = "Asia/Jerusalem";

// Same rules as lib/finance.ts and lib/expenses.ts (kept in step by hand: that is TS for the browser).
const monthOf = (iso) => String(iso).slice(0, 7);
const inILS = (e, usd) => (e.currency === "USD" ? e.amount * usd : e.amount);
export function amountInMonth(e, m, usd) {
  if (!e.active || !e.date) return 0;
  const start = monthOf(e.date);
  if (m < start) return 0;
  const v = inILS(e, usd);
  if (e.cycle === "once") return m === start ? v : 0;
  if (e.cycle === "monthly") return v;
  return m.slice(5) === start.slice(5) ? v : 0;
}
const israelDate = (ms) => new Date(ms).toLocaleDateString("en-CA", { timeZone: TZ }); // YYYY-MM-DD

export function summarize({ orders, expenses, usdRate, visits, now }) {
  const today = israelDate(now), month = today.slice(0, 7);
  const placed = orders.map((o) => ({ ...o, day: israelDate(Date.parse(o.placed_at || o.created_at)) }));
  const paid = placed.filter((o) => o.decision === "approved" && o.items_total != null && o.day.slice(0, 7) === month);
  const ordersSum = paid.reduce((s, o) => s + Math.max(0, Number(o.items_total) || 0), 0);
  let other = 0, out = 0;
  for (const r of expenses) {
    const e = { amount: Number(r.amount) || 0, currency: r.currency === "USD" ? "USD" : "ILS", cycle: r.cycle === "yearly" ? "yearly" : r.cycle === "once" ? "once" : "monthly", date: r.date || "", active: r.active !== false };
    const v = amountInMonth(e, month, usdRate);
    if (String(r.id).startsWith("inc-")) other += v; else out += v;
  }
  const week = [];
  for (let i = 6; i >= 0; i--) {
    const d = israelDate(now - i * 86400000);
    week.push({ day: d, orders: placed.filter((o) => o.day === d).length });
  }
  return {
    month,
    income: Math.round(ordersSum + other),
    expenses: Math.round(out),
    orders: paid.length,
    ordersToday: placed.filter((o) => o.day === today).length,
    waiting: placed.filter((o) => !o.decision || o.decision === "pending").length,
    visitors: new Set(visits.filter((v) => israelDate(Date.parse(v.created_at)) === today).map((v) => v.visit)).size,
    week,
  };
}

function selfTest() {
  const now = Date.parse("2026-12-17T12:00:00Z");
  const s = summarize({
    now, usdRate: 4,
    orders: [
      { placed_at: "2026-12-17T08:00:00Z", decision: "approved", items_total: 90 },
      { placed_at: "2026-12-02T08:00:00Z", decision: "approved", items_total: 50 },
      { placed_at: "2026-11-30T08:00:00Z", decision: "approved", items_total: 999 },
      { placed_at: "2026-12-17T09:00:00Z", decision: "pending", items_total: 70 },
    ],
    expenses: [
      { id: "x1", amount: 10, currency: "USD", cycle: "monthly", date: "2026-01-05", active: true },
      { id: "x2", amount: 200, currency: "ILS", cycle: "once", date: "2026-12-01", active: true },
      { id: "x3", amount: 500, currency: "ILS", cycle: "once", date: "2026-11-01", active: true },
      { id: "inc-1", amount: 300, currency: "ILS", cycle: "once", date: "2026-12-10", active: true },
    ],
    visits: [{ visit: "a", created_at: "2026-12-17T07:00:00Z" }, { visit: "a", created_at: "2026-12-17T08:00:00Z" }, { visit: "b", created_at: "2026-12-17T09:00:00Z" }, { visit: "c", created_at: "2026-12-16T09:00:00Z" }],
  });
  const want = { month: "2026-12", income: 440, expenses: 240, orders: 2, ordersToday: 2, waiting: 1, visitors: 2 };
  for (const [k, v] of Object.entries(want)) if (s[k] !== v) throw new Error(`self-test: ${k} is ${s[k]}, want ${v}`);
  if (s.week.length !== 7 || s.week[6].orders !== 2) throw new Error("self-test: week");
  console.log("self-test ok");
}

async function main() {
  if (process.argv.includes("--test")) return selfTest();
  const outFile = process.argv[2] || "summary.json";
  const shop = JSON.parse(fs.readFileSync(path.join(ROOT, "public", "shop.json"), "utf8"));
  const SB = String(shop.supabaseUrl || "").replace(/\/$/, "");
  const KEY = process.env.SUPABASE_SERVICE_KEY || "";
  if (!SB || !KEY) throw new Error("SUPABASE_SERVICE_KEY or supabaseUrl missing");
  const H = { apikey: KEY, Authorization: `Bearer ${KEY}` };
  const get = async (q) => {
    const r = await fetch(`${SB}/rest/v1/${q}`, { headers: H });
    if (!r.ok) throw new Error(`${q.split("?")[0]}: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
    return r.json();
  };
  const now = Date.now();
  const since = new Date(now - 8 * 86400000).toISOString();
  const [orders, expenses, rate, visits, printerRows] = await Promise.all([
    get("orders?select=placed_at,decision,items_total"),
    get("expenses?select=id,amount,currency,cycle,date,active"),
    get("shop_settings?key=eq.usd_rate&select=value"),
    get(`site_events?select=visit,created_at&created_at=gte.${since}&limit=50000`),
    get("printer_status?id=eq.live&select=state,job_name,progress,minutes_left,updated_at"),
  ]);
  const usd = Number(rate[0]?.value);
  const sum = summarize({ orders, expenses, usdRate: Number.isFinite(usd) && usd > 0 ? usd : 3.7, visits, now });

  const p = printerRows[0];
  const printer = p ? { state: p.state, job: p.job_name || "", progress: Number(p.progress) || 0, endsAt: p.minutes_left > 0 ? Date.parse(p.updated_at) + p.minutes_left * 60000 : null, updatedAt: Date.parse(p.updated_at) } : null;

  // The approval queue, as /admin counts it: candidates nobody has answered yet.
  const cand = fs.readFileSync(path.join(ROOT, "lib", "candidates.generated.ts"), "utf8");
  const answered = answeredIds();
  const approvals = [...cand.matchAll(/^ {4}"id": "(\d+)"/gm)].filter((m) => !answered.has(m[1])).length;

  // Product of the day: the owner's pick, named by its own page's title.
  let product = null;
  const pick = JSON.parse(fs.readFileSync(path.join(ROOT, "public", "admin-settings.json"), "utf8")).daily;
  if (typeof pick === "string" && pick.includes(":")) {
    const [kind, id] = pick.split(":");
    const url = `${SITE}/${kind === "fidget" ? "fidgets" : "products"}/${id}/`;
    const html = await fetch(url).then((r) => (r.ok ? r.text() : "")).catch(() => "");
    const name = (html.match(/<title>([^<]*)<\/title>/)?.[1] || "").replace(/\s*·\s*Unit 3D\s*$/i, "").split(" · ")[0].trim();
    if (name) product = { name, url };
  }

  const out = { at: new Date(now).toISOString(), ...sum, approvals, printer, product };
  fs.writeFileSync(outFile, JSON.stringify(out) + "\n");
  console.log(`wrote ${outFile}: ${sum.orders} orders, ${approvals} approvals, ${sum.visitors} visitors`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
