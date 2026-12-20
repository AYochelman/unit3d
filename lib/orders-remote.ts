"use client";
import { COURIERS, type CourierId, type Shipment } from "./couriers";
import { makeTrackToken, type DeliveryId, type OrderDecision, type OrderLine, type PlacedOrder } from "./orders";
import { liveEmailHtml, liveEmailSubject, orderEmailHtml, orderEmailSubject, readyEmailHtml, readyEmailSubject } from "./order-email";
import { CONTACT } from "./contact";

/**
 * Where an order lives between the customer's phone and Erez's screen.
 *
 * The shop is a static site: it has no server of its own, and it stores nothing
 * in the browser. So an order used to travel inside the message itself — first
 * as an 860-character link, then as text to paste back — and both asked Erez
 * to carry the data by hand. He shouldn't: he wants to answer on his phone and
 * decide on his computer, and the order should already be waiting there.
 *
 * A Supabase table is that waiting room. The customer's browser writes one row
 * with the anon key (the only thing it is allowed to do); reading those rows —
 * they carry a name, a phone and a mail — needs Erez to sign in, so the table's
 * row-level security lets `anon` insert and only a signed-in user select and
 * update. Nothing here is a secret: the anon key is meant to be public, and the
 * data behind it is not.
 *
 * Until the two values in public/shop.json are filled in, every call here says
 * so plainly and the shop falls back to the WhatsApp message, which still
 * carries the whole order.
 */
export type EmailJsConfig = { serviceId: string; templateId: string; publicKey: string };
export type ShopConfig = {
  supabaseUrl: string;
  supabaseAnonKey: string;
  emailjs?: EmailJsConfig;
  /** Where the printer's live video is served from, when the shop streams. */
  liveUrl?: string;
};

let cached: ShopConfig | null = null;
let pending: Promise<ShopConfig> | null = null;

export async function shopConfig(): Promise<ShopConfig> {
  if (cached) return cached;
  if (!pending) {
    const base = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/$/, "");
    pending = fetch(`${base}/shop.json`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { supabaseUrl: "", supabaseAnonKey: "" }))
      .then((c: ShopConfig) => {
        cached = {
          supabaseUrl: (c.supabaseUrl || "").replace(/\/$/, ""),
          supabaseAnonKey: c.supabaseAnonKey || "",
          emailjs: c.emailjs,
          liveUrl: (c.liveUrl || "").replace(/\/$/, "") || undefined,
        };
        return cached;
      })
      .catch(() => ({ supabaseUrl: "", supabaseAnonKey: "" }));
  }
  return pending;
}

export const isConfigured = (c: ShopConfig) => Boolean(c.supabaseUrl && c.supabaseAnonKey);

/**
 * Supabase has two generations of keys. The old ones are JWTs, and the API
 * expects them in BOTH headers; the new ones (`sb_publishable_…`) are not JWTs
 * and belong in `apikey` alone — sending one as a Bearer token is asking the
 * gateway to parse it as a JWT, which it is not. A signed-in user's token is
 * always a JWT and always goes in Authorization.
 */
const headers = (c: ShopConfig, token?: string) => {
  const legacy = c.supabaseAnonKey.startsWith("ey");
  return {
    apikey: c.supabaseAnonKey,
    ...(token || legacy ? { Authorization: `Bearer ${token || c.supabaseAnonKey}` } : {}),
    "Content-Type": "application/json",
  };
};

// ─── The customer's side ─────────────────────────────────────────────────────
export type PlaceResult = "saved" | "not-configured" | "failed";

/** One row, written by the customer's own browser as they press send. */
export async function placeOrder(o: PlacedOrder): Promise<PlaceResult> {
  const c = await shopConfig();
  if (!isConfigured(c)) return "not-configured";
  const row = {
    ref: o.ref,
    placed_at: o.at,
    // Marketing consent rides inside the customer object: the column already
    // takes any JSON, so no migration, and the consent sits with the person.
    customer: o.marketing != null ? { ...o.customer, marketing: o.marketing } : o.customer,
    inquiry: o.inquiry,
    delivery: o.delivery,
    note: o.note ?? "",
    lines: o.lines,
    items_total: o.itemsTotal,
    decision: "pending",
  };
  // The tracking secret. Without it order_status() answers anyone who guesses
  // the five-digit ref (docs/order-tracking.md).
  const trackToken = o.trackToken || makeTrackToken();
  const post = (body: object) =>
    fetch(`${c.supabaseUrl}/rest/v1/orders`, {
      method: "POST",
      headers: { ...headers(c), Prefer: "return=minimal" },
      body: JSON.stringify(body),
    });
  try {
    const res = await post({ ...row, track_token: trackToken });
    if (res.ok) return "saved";
    // A table that has not had the column added yet (PGRST204, "Could not find
    // the 'track_token' column"). The order matters more than the token: send
    // it once more without one.
    const why = await res.text().catch(() => "");
    if (res.status === 400 && /PGRST204|track_token/.test(why)) {
      return (await post(row)).ok ? "saved" : "failed";
    }
    return "failed";
  } catch {
    return "failed";
  }
}

// ─── Erez's side ────────────────────────────────────────────────────────────
export type Session = { access: string; refresh: string };

/**
 * His Supabase user.
 *
 * The access token is short-lived and stays in memory; the refresh token is
 * what lets the next visit skip the form (lib/admin-session.ts). Supabase
 * rotates the refresh token on every use, so whatever comes back here replaces
 * what was stored.
 */
export async function adminSignIn(email: string, password: string): Promise<Session | null> {
  return authRequest("password", { email, password });
}

/** Trade a stored refresh token for a fresh access token. */
export async function adminRefresh(refresh: string): Promise<Session | null> {
  return authRequest("refresh_token", { refresh_token: refresh });
}

/**
 * End the session at Supabase, not only in this browser.
 *
 * Signing out used to delete the refresh token from the device and stop there.
 * The token itself stayed valid: anyone who had already copied it out of
 * localStorage could keep trading it for fresh access tokens, and "I signed
 * out" meant nothing to the server.
 *
 * `scope=local` revokes this device's refresh token and leaves his other
 * devices signed in, which is what the button has always appeared to do. The
 * access token already issued is short-lived and dies on its own — a logout
 * cannot recall it, and saying otherwise would be the same false comfort.
 *
 * Returns whether the server confirmed. The caller forgets the session either
 * way: a logout that cannot reach the network must still clear the device.
 */
export async function adminSignOut(access: string): Promise<boolean> {
  const c = await shopConfig();
  if (!isConfigured(c) || !access) return false;
  try {
    const res = await fetch(`${c.supabaseUrl}/auth/v1/logout?scope=local`, {
      method: "POST",
      headers: { apikey: c.supabaseAnonKey, Authorization: `Bearer ${access}` },
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Is this signed-in user the shop's owner, or just someone with an account?
 *
 * A valid Supabase session proves only that somebody signed in. Until the
 * database itself answers "admin or not", every tab used to treat any session
 * as the owner's. `public.is_admin()` is that answer.
 *
 * - "admin": the function says yes.
 * - "not-admin": the function says no. The caller signs out.
 * - "legacy": the function is not deployed yet (404 / PGRST202). Behaves as
 *   before, so the admin keeps working until the migration runs.
 * - "error": anything else (network, 5xx). The caller does not open the tabs,
 *   but keeps the saved sign-in so a retry can succeed.
 */
export type AdminCheck = "admin" | "not-admin" | "legacy" | "error";

export async function adminCheck(token: string): Promise<AdminCheck> {
  const c = await shopConfig();
  if (!isConfigured(c) || !token) return "error";
  try {
    const res = await fetch(`${c.supabaseUrl}/rest/v1/rpc/is_admin`, {
      method: "POST",
      headers: headers(c, token),
      body: "{}",
      cache: "no-store",
    });
    if (res.ok) {
      const v: unknown = await res.json().catch(() => null);
      return v === true ? "admin" : "not-admin";
    }
    if (res.status === 404) return "legacy";
    const body: unknown = await res.json().catch(() => null);
    const code = body && typeof body === "object" ? (body as { code?: unknown }).code : undefined;
    return code === "PGRST202" ? "legacy" : "error";
  } catch {
    return "error";
  }
}

async function authRequest(grant: string, body: Record<string, string>): Promise<Session | null> {
  const c = await shopConfig();
  if (!isConfigured(c)) return null;
  try {
    const res = await fetch(`${c.supabaseUrl}/auth/v1/token?grant_type=${grant}`, {
      method: "POST",
      headers: { apikey: c.supabaseAnonKey, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) return null;
    const j = (await res.json()) as { access_token?: string; refresh_token?: string };
    return j.access_token ? { access: j.access_token, refresh: j.refresh_token ?? "" } : null;
  } catch {
    return null;
  }
}

/**
 * Rows anyone can write.
 *
 * The anon key may INSERT into orders, and `customer`, `lines` and `shipment`
 * are free jsonb. A single row with an object where a name should be used to
 * make React throw and take the whole orders queue down with it. So nothing
 * from the table is trusted for its shape: every field is coerced to what the
 * UI expects, and a row with no usable ref is dropped.
 */
type Row = Record<string, unknown>;

const str = (v: unknown, max = 2000): string =>
  typeof v === "string" ? v.slice(0, max) : typeof v === "number" && Number.isFinite(v) ? String(v) : "";
const optStr = (v: unknown, max = 2000): string | undefined => str(v, max) || undefined;
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const isObj = (v: unknown): v is Row => !!v && typeof v === "object" && !Array.isArray(v);
const isoOrNull = (v: unknown): string | null =>
  typeof v === "string" && v.length <= 40 && !Number.isNaN(Date.parse(v)) ? v : null;

const DELIVERIES: readonly DeliveryId[] = ["pickup", "post", "parcel", "courier"];
const DECISIONS: readonly OrderDecision[] = ["pending", "approved", "rejected", "refunded"];
const COURIER_IDS = new Set<string>(COURIERS.map((c) => c.id));

function toCustomer(v: unknown): PlacedOrder["customer"] {
  const c = isObj(v) ? v : {};
  const email = optStr(c.email, 320);
  const unit = optStr(c.unit, 300);
  const company = optStr(c.company, 500);
  const address = optStr(c.address, 500);
  return {
    name: str(c.name, 200),
    phone: str(c.phone, 40),
    kind: str(c.kind, 100),
    ...(email ? { email } : {}),
    ...(unit ? { unit } : {}),
    ...(company ? { company } : {}),
    ...(address ? { address } : {}),
  };
}

function toLine(v: unknown): OrderLine | null {
  if (!isObj(v)) return null;
  const qty = num(v.qty);
  const itemId = optStr(v.itemId, 200);
  const designSvg = optStr(v.designSvg, 200_000);
  return {
    title: str(v.title, 300) || "שורה לא תקינה",
    summary: Array.isArray(v.summary) ? v.summary.map((x) => str(x, 300)).filter(Boolean).slice(0, 40) : [],
    qty: qty != null && qty > 0 ? Math.min(Math.floor(qty), 100_000) : 1,
    price: num(v.price),
    ...(itemId ? { itemId } : {}),
    ...(designSvg ? { designSvg } : {}),
  };
}

function toShipment(v: unknown): Shipment | undefined {
  if (!isObj(v)) return undefined;
  const courier = typeof v.courier === "string" && COURIER_IDS.has(v.courier) ? (v.courier as CourierId) : "other";
  const url = optStr(v.url, 600);
  return { courier, code: str(v.code, 100), ...(url ? { url } : {}), at: isoOrNull(v.at) ?? "" };
}

export const toOrder = (r: Row): PlacedOrder | null => {
  const ref = str(r.ref, 60);
  // Refs key plain objects in the admin (notes, mail state), so a ref that
  // names something on Object.prototype ("__proto__") is not a ref.
  if (!/^[\w-]{1,60}$/.test(ref) || ref in Object.prototype) return null;
  const lines = Array.isArray(r.lines)
    ? r.lines.map(toLine).filter((l): l is OrderLine => l !== null).slice(0, 200)
    : [];
  const decidedAt = isoOrNull(r.decided_at);
  const shipment = toShipment(r.shipment);
  const liveEmailAt = isoOrNull(r.live_email_at);
  const readyEmailAt = isoOrNull(r.ready_email_at);
  return {
    ref,
    at: isoOrNull(r.placed_at) || isoOrNull(r.created_at) || new Date().toISOString(),
    customer: toCustomer(r.customer),
    inquiry: str(r.inquiry, 300),
    delivery: DELIVERIES.find((d) => d === r.delivery) ?? "pickup",
    note: str(r.note, 5000),
    lines,
    itemsTotal: num(r.items_total),
    decision: DECISIONS.find((d) => d === r.decision) ?? "pending",
    decisionNote: str(r.decision_note, 2000),
    ...(Array.isArray(r.progress) ? { progress: r.progress.slice(0, 200).map((x) => x === true) } : {}),
    ...(decidedAt ? { decidedAt } : {}),
    // A row written before the column existed simply has no shipment, which is
    // also what an order that has not left yet looks like. Same absence, and
    // nothing downstream has to tell the two apart.
    ...(shipment ? { shipment } : {}),
    ...(liveEmailAt ? { liveEmailAt } : {}),
    ...(readyEmailAt ? { readyEmailAt } : {}),
    ...(isObj(r.customer) && typeof r.customer.marketing === "boolean" ? { marketing: r.customer.marketing } : {}),
  };
};

/** Everything that came in, newest first. */
export async function adminOrders(token: string): Promise<PlacedOrder[]> {
  const c = await shopConfig();
  if (!isConfigured(c)) return [];
  const res = await fetch(`${c.supabaseUrl}/rest/v1/orders?select=*&order=placed_at.desc`, {
    headers: headers(c, token),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(String(res.status));
  const rows: unknown = await res.json();
  if (!Array.isArray(rows)) return [];
  const out: PlacedOrder[] = [];
  for (const r of rows) {
    if (!isObj(r)) continue;
    try {
      const o = toOrder(r);
      if (o) out.push(o);
    } catch {
      /* a row we cannot read is skipped, never fatal */
    }
  }
  return out;
}

/** A customer asked to be taken off the mailing: written to each of their orders. */
export async function adminOptOut(token: string, orders: PlacedOrder[]): Promise<boolean> {
  const c = await shopConfig();
  if (!isConfigured(c)) return false;
  try {
    const res = await Promise.all(orders.map((o) =>
      fetch(`${c.supabaseUrl}/rest/v1/orders?ref=eq.${encodeURIComponent(o.ref)}`, {
        method: "PATCH",
        headers: { ...headers(c, token), Prefer: "return=minimal" },
        body: JSON.stringify({ customer: { ...o.customer, marketing: false } }),
      })));
    return res.every((r) => r.ok);
  } catch {
    return false;
  }
}

/** Which items came off the plate, written back to the same row. */
export async function adminProgress(token: string, ref: string, progress: boolean[]): Promise<boolean> {
  const c = await shopConfig();
  if (!isConfigured(c)) return false;
  try {
    const res = await fetch(`${c.supabaseUrl}/rest/v1/orders?ref=eq.${encodeURIComponent(ref)}`, {
      method: "PATCH",
      headers: { ...headers(c, token), Prefer: "return=minimal" },
      body: JSON.stringify({ progress }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** His decision, written back to the same row. */
export async function adminDecide(
  token: string,
  ref: string,
  decision: OrderDecision,
  note: string,
): Promise<boolean> {
  const c = await shopConfig();
  if (!isConfigured(c)) return false;
  try {
    const res = await fetch(`${c.supabaseUrl}/rest/v1/orders?ref=eq.${encodeURIComponent(ref)}`, {
      method: "PATCH",
      headers: { ...headers(c, token), Prefer: "return=minimal" },
      body: JSON.stringify({
        decision,
        decision_note: note,
        decided_at: decision === "pending" ? null : new Date().toISOString(),
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

// ─── The customer's confirmation ─────────────────────────────────────────────
/**
 * The confirmation email, sent from the customer's own browser through EmailJS.
 *
 * A static site cannot send mail: there is nothing of ours running anywhere to
 * hold an SMTP password. EmailJS exists for exactly this — the account holds
 * the mail credentials, the page holds only a public key, and the template on
 * their side is a single `{{{message_html}}}` because the whole letter is built
 * here (lib/order-email.ts) where the shop's own palette lives.
 *
 * No address, no send. A failure is never fatal: the order is already on its
 * way to Erez by WhatsApp, and the thank-you screen says what happened.
 */
export type EmailResult = "sent" | "no-address" | "not-configured" | "failed";

/** One pipe, two letters. */
async function sendMail(o: PlacedOrder, subject: string, html: string): Promise<EmailResult> {
  const to = o.customer.email?.trim();
  if (!to) return "no-address";
  const c = await shopConfig();
  const e = c.emailjs;
  if (!e?.serviceId || !e?.templateId || !e?.publicKey) return "not-configured";
  try {
    const res = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        service_id: e.serviceId,
        template_id: e.templateId,
        user_id: e.publicKey,
        template_params: {
          to_email: to,
          to_name: o.customer.name || to,
          subject,
          order_ref: o.ref,
          message_html: html,
          // Where a reply lands. On our own domain, never on Gmail: a letter
          // from unit-3d.com that asks for replies at a free provider reads as
          // a forgery to filters, and is scored as one. Cloudflare Email
          // Routing forwards it to the real inbox.
          reply_to: CONTACT.replyTo,
        },
      }),
    });
    return res.ok ? "sent" : "failed";
  } catch {
    return "failed";
  }
}

/**
 * The server route (supabase/functions/order-email). The browser names the
 * order and the letter; the function reads the order and writes the letter,
 * so nobody can make the shop mail arbitrary text to arbitrary people.
 *
 * null = the function is not there yet (not deployed, or no EmailJS secrets),
 * and the caller falls back to the old browser-side send. Once the owner turns
 * on EmailJS's private key, that fallback stops working by itself.
 */
async function viaServer(body: Record<string, unknown>, token?: string): Promise<EmailResult | null> {
  const c = await shopConfig();
  if (!isConfigured(c)) return null;
  try {
    const res = await fetch(`${c.supabaseUrl}/functions/v1/order-email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: c.supabaseAnonKey,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
    const j: unknown = await res.json().catch(() => null);
    const r = isObj(j) ? j.result : undefined;
    if (r === undefined || r === "not-configured") return null;
    return r === "sent" || r === "no-address" ? r : "failed";
  } catch {
    return null;
  }
}

/**
 * The customer's confirmation. Call it only after placeOrder() resolved
 * "saved": the server reads the row, so the row must be there first.
 */
export async function sendOrderEmail(o: PlacedOrder): Promise<EmailResult> {
  if (!o.customer.email?.trim()) return "no-address";
  const server = await viaServer({ kind: "placed", ref: o.ref, token: o.trackToken });
  return server ?? sendMail(o, orderEmailSubject(o), orderEmailHtml(o));
}

/** The owner's test letter from /admin, to the address he typed. */
export async function sendTestEmail(token: string | null, o: PlacedOrder): Promise<EmailResult> {
  const server = token ? await viaServer({ kind: "test", to: o.customer.email ?? "" }, token) : null;
  return server ?? sendMail(o, orderEmailSubject(o), orderEmailHtml(o));
}

/**
 * "It is on the printer", sent from Erez's own browser at the click that
 * approves the order. Same pipe, the middle of the job.
 */
export async function sendLiveEmail(o: PlacedOrder, token?: string | null): Promise<EmailResult> {
  const server = token ? await viaServer({ kind: "live", ref: o.ref }, token) : null;
  return server ?? sendMail(o, liveEmailSubject(o), liveEmailHtml(o));
}

/**
 * "It is ready", sent from Erez's own browser when the last item is ticked.
 *
 * Same pipe as the confirmation, opposite end of the job. It goes out from the
 * admin rather than from the customer's browser for the obvious reason: the
 * customer is not there when their order comes off the bench.
 */
export async function sendReadyEmail(o: PlacedOrder, token?: string | null): Promise<EmailResult> {
  const server = token ? await viaServer({ kind: "ready", ref: o.ref }, token) : null;
  return server ?? sendMail(o, readyEmailSubject(o), readyEmailHtml(o));
}

/** Records that the customer has been told, so a re-tick does not tell them twice. */
export async function markReadyEmailSent(token: string, ref: string): Promise<boolean> {
  return stamp(token, ref, "ready_email_at");
}

/** Records that the customer heard it went on the printer, so a re-approval does not tell them twice. */
export async function markLiveEmailSent(token: string, ref: string): Promise<boolean> {
  return stamp(token, ref, "live_email_at");
}

/**
 * Record the carrier and the number, once the parcel is handed over.
 *
 * Its own PATCH for the same reason the stamps have one: the `shipment`
 * column is added by hand in Supabase, and until it is there this request
 * fails. Nothing the order depends on may fail with it.
 */
export async function saveShipment(token: string, ref: string, shipment: Shipment | null): Promise<boolean> {
  const c = await shopConfig();
  if (!isConfigured(c)) return false;
  try {
    const res = await fetch(`${c.supabaseUrl}/rest/v1/orders?ref=eq.${encodeURIComponent(ref)}`, {
      method: "PATCH",
      headers: { ...headers(c, token), Prefer: "return=minimal" },
      body: JSON.stringify({ shipment }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function stamp(token: string, ref: string, column: "live_email_at" | "ready_email_at"): Promise<boolean> {
  const c = await shopConfig();
  if (!isConfigured(c)) return false;
  try {
    // Its own PATCH, deliberately not folded into the decision or progress
    // write: if the column has not been added yet this request fails, and the
    // write the customer's order actually depends on must not fail with it.
    const res = await fetch(`${c.supabaseUrl}/rest/v1/orders?ref=eq.${encodeURIComponent(ref)}`, {
      method: "PATCH",
      headers: { ...headers(c, token), Prefer: "return=minimal" },
      body: JSON.stringify({ [column]: new Date().toISOString() }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
