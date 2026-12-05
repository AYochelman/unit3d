// Supabase Edge Function: the shop's order emails, sent from the server.
//
// Closes scan findings F12/F16/F19. The browser used to call EmailJS with the
// recipient, subject and the whole HTML body, so anyone holding the public key
// could mail anything to anyone as the shop. Now the browser names only an
// order (ref) and which letter; this function reads that order from the
// database and writes the letter itself, to the address stored on the order.
//
// Deploy (owner, once):
//   supabase secrets set EMAILJS_SERVICE_ID=... EMAILJS_TEMPLATE_ID=... \
//                        EMAILJS_PUBLIC_KEY=... EMAILJS_PRIVATE_KEY=...
//   supabase functions deploy order-email --no-verify-jwt
// Then in EmailJS → Account → Security: turn ON "Use Private Key" and
// "Allow EmailJS API for non-browser applications". From that moment the
// public key alone can no longer send mail.
//
// Letters: ./letters.js is generated from lib/order-email.ts by
// `npm run build:email-fn`; rebuild and redeploy after changing a letter.
import {
  CONTACT, toOrder,
  orderEmailHtml, orderEmailSubject,
  liveEmailHtml, liveEmailSubject,
  readyEmailHtml, readyEmailSubject,
} from "./letters.js";

const SB = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const ANON = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const EJ = {
  service: Deno.env.get("EMAILJS_SERVICE_ID") ?? "",
  template: Deno.env.get("EMAILJS_TEMPLATE_ID") ?? "",
  publicKey: Deno.env.get("EMAILJS_PUBLIC_KEY") ?? "",
  privateKey: Deno.env.get("EMAILJS_PRIVATE_KEY") ?? "",
};
const SITE = Deno.env.get("SITE_URL") ?? "https://unit-3d.com";
const ALLOWED_ORIGINS = [SITE, "https://www.unit-3d.com", "http://localhost:3000"];

type Kind = "placed" | "live" | "ready" | "test";
type Result = "sent" | "no-address" | "not-configured" | "failed" | "refused";

const svc = (extra: Record<string, string> = {}) => ({
  apikey: SERVICE,
  ...(SERVICE.startsWith("ey") ? { Authorization: `Bearer ${SERVICE}` } : {}),
  "Content-Type": "application/json",
  ...extra,
});

function cors(origin: string | null) {
  const allow = origin && ALLOWED_ORIGINS.includes(origin) ? origin : SITE;
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

/** The caller's address as the platform saw it: never the client-supplied first XFF entry. */
function clientIp(req: Request): string {
  const cf = req.headers.get("cf-connecting-ip");
  if (cf) return cf.trim();
  const xff = (req.headers.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return xff[xff.length - 1] ?? "unknown";
}

async function rpc(name: string, args: unknown, headers: Record<string, string>): Promise<unknown> {
  const res = await fetch(`${SB}/rest/v1/rpc/${name}`, { method: "POST", headers, body: JSON.stringify(args) });
  if (!res.ok) throw new Error(`${name} ${res.status}`);
  return res.json();
}

/** True only for the shop's owner (public.is_admin() under the caller's own token). */
async function isAdmin(req: Request): Promise<boolean> {
  const auth = req.headers.get("authorization") ?? "";
  const jwt = auth.replace(/^Bearer\s+/i, "");
  if (!jwt || !jwt.startsWith("ey") || jwt === ANON) return false;
  try {
    return (await rpc("is_admin", {}, { apikey: ANON || SERVICE, Authorization: `Bearer ${jwt}`, "Content-Type": "application/json" })) === true;
  } catch {
    return false;
  }
}

async function allowed(key: string, perKey: number, global: number): Promise<boolean> {
  try {
    return (await rpc("helpbot_take", { p_key: key, p_per_key: perKey, p_global: global }, svc())) === true;
  } catch {
    return false; // no limiter, no anonymous mail: fail closed
  }
}

async function loadOrder(ref: string): Promise<Record<string, unknown> | null> {
  const res = await fetch(`${SB}/rest/v1/orders?ref=eq.${encodeURIComponent(ref)}&select=*&limit=1`, { headers: svc() });
  if (!res.ok) return null;
  const rows = await res.json();
  return Array.isArray(rows) && rows[0] && typeof rows[0] === "object" ? rows[0] : null;
}

/** Claims (ref, kind) once. False when that letter already went out. */
async function claim(ref: string, kind: Kind): Promise<boolean> {
  const res = await fetch(`${SB}/rest/v1/order_emails`, {
    method: "POST",
    headers: svc({ Prefer: "return=minimal" }),
    body: JSON.stringify({ ref, kind }),
  });
  return res.ok; // 409 = already sent
}

async function send(to: string, name: string, subject: string, html: string, ref: string): Promise<Result> {
  if (!EJ.service || !EJ.template || !EJ.publicKey || !EJ.privateKey) return "not-configured";
  const res = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      service_id: EJ.service,
      template_id: EJ.template,
      user_id: EJ.publicKey,
      accessToken: EJ.privateKey,
      template_params: { to_email: to, to_name: name || to, subject, order_ref: ref, message_html: html, reply_to: CONTACT.replyTo },
    }),
  });
  return res.ok ? "sent" : "failed";
}

const EMAIL_RE = /^[^\s@<>"']{1,64}@[^\s@<>"']{1,190}\.[a-z]{2,24}$/i;

Deno.serve(async (req) => {
  const h = cors(req.headers.get("origin"));
  const reply = (result: Result, status = 200) =>
    new Response(JSON.stringify({ result }), { status, headers: { ...h, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response(null, { headers: h });
  if (req.method !== "POST") return reply("refused", 405);

  const raw = await req.text();
  if (raw.length > 2048) return reply("refused", 413);
  let body: { kind?: unknown; ref?: unknown; token?: unknown; to?: unknown };
  try { body = JSON.parse(raw); } catch { return reply("refused", 400); }
  const kind = body.kind as Kind;
  if (!["placed", "live", "ready", "test"].includes(kind)) return reply("refused", 400);

  // The owner's test letter: a fixed sample order, to an address he types.
  if (kind === "test") {
    if (!(await isAdmin(req))) return reply("refused", 403);
    const to = typeof body.to === "string" ? body.to.trim() : "";
    if (!EMAIL_RE.test(to)) return reply("no-address");
    const o = toOrder({
      ref: "UNIT3D-TEST", placed_at: new Date().toISOString(),
      customer: { name: "בדיקה", phone: "050-930-0990", email: to, kind: "לקוח פרטי" },
      inquiry: "בדיקת מערכת", delivery: "pickup",
      note: "מייל בדיקה מהאדמין — אין כאן הזמנה אמיתית.",
      lines: [{ title: "מחזיק מפתחות עם שם", summary: ["PLA · שחור"], qty: 1, price: 35 }],
      items_total: 35, decision: "pending",
    });
    if (!o) return reply("failed");
    return reply(await send(to, "בדיקה", orderEmailSubject(o), orderEmailHtml(o), o.ref));
  }

  const ref = typeof body.ref === "string" ? body.ref : "";
  if (!/^[A-Za-z0-9-]{4,40}$/.test(ref)) return reply("refused", 400);

  if (kind === "placed") {
    // Anyone may ask, but only for a fresh order, once, with its own token.
    if (!(await allowed(`mail:${clientIp(req)}`, 10, 300))) return reply("refused", 429);
  } else if (!(await isAdmin(req))) {
    return reply("refused", 403);
  }

  const row = await loadOrder(ref);
  if (!row) return reply("refused", 404);
  const o = toOrder(row);
  if (!o) return reply("failed");

  if (kind === "placed") {
    const age = Date.now() - Date.parse(String(row.placed_at ?? ""));
    if (!(age >= 0 && age < 30 * 60 * 1000)) return reply("refused", 403);
    const stored = typeof row.track_token === "string" ? row.track_token : "";
    if (stored && stored !== body.token) return reply("refused", 403);
  }

  const to = o.customer.email?.trim() ?? "";
  if (!EMAIL_RE.test(to)) return reply("no-address");

  // The confirmation goes out once, ever. The owner may resend the other two.
  if (kind === "placed" && !(await claim(ref, kind))) return reply("refused", 409);
  if (kind !== "placed") await claim(ref, kind);

  const [subject, html] =
    kind === "placed" ? [orderEmailSubject(o), orderEmailHtml(o)]
    : kind === "live" ? [liveEmailSubject(o), liveEmailHtml(o)]
    : [readyEmailSubject(o), readyEmailHtml(o)];
  return reply(await send(to, o.customer.name, subject, html, ref));
});
