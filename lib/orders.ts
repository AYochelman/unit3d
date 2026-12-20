"use client";
import type { Shipment } from "./couriers";
import { CONTACT } from "./contact";
import type { AppliedDiscount } from "./coupons";
import { fmtILS } from "./format";

/**
 * An order the customer actually placed.
 *
 * Until now the contact form showed a thank-you screen and told nobody: the
 * fields were uncontrolled, nothing was read out of them, and the "send" button
 * only flipped a flag. So an order existed for exactly as long as the tab was
 * open.
 *
 * There is no server to post it to, and the shop stores nothing in the browser,
 * so an order travels the only road it has: a WhatsApp message to Erez's phone.
 * The message is written to be read AND to be read back — he pastes it into
 * /admin, `parseOrderMessage` turns it into this record again, and his decision
 * on it is saved with the same "סיים ועדכן" button as everything else here.
 */
export type DeliveryId = "pickup" | "post" | "parcel" | "courier";

/**
 * Every way an order has ever been delivered. `off` hides one from the order
 * form without forgetting it: old orders that chose it still parse and show
 * their label in /admin. `quote` means the price is worked out with the
 * customer afterwards, so nothing is added to the total. The home courier is
 * on request for now (owner, 27.11): give it a price and drop `quote` to sell
 * it at a fixed rate again.
 */
export const DELIVERY: { id: DeliveryId; label: string; price: number; note: string; off?: boolean; quote?: boolean }[] = [
  { id: "pickup", label: "איסוף עצמי", price: 0, note: "גבעתיים · בתיאום מראש" },
  { id: "post", label: "דואר רשום", price: 25, note: "פריט עד 5 ס\"מ עובי · 3-5 ימי עסקים" },
  // Israel Post takes registered mail only up to 5 cm thick; anything thicker
  // goes as a parcel, which costs us 31-38 + packing (owner, 20.12).
  { id: "parcel", label: "חבילה · פריט גדול", price: 39, note: "מעל 5 ס\"מ עובי · איסוף מסניף דואר · 3-5 ימי עסקים" },
  // The label stays as it was: parseOrderMessage matches old orders by it.
  // Home delivery only to the cities in COURIER_CITIES (owner, 29.11).
  { id: "courier", label: "שליח עד הבית", price: 35, note: "הוד השרון · הרצליה · גבעתיים · תל אביב · רמת גן" },
];

/** Where the home courier goes. The form offers only these. */
export const COURIER_CITIES = ["הוד השרון", "הרצליה", "גבעתיים", "תל אביב", "רמת גן"] as const;

/** "₪25", "חינם", or "בבירור" for a delivery priced afterwards. `free` = over FREE_SHIP_OVER. */
export const deliveryPrice = (d: { price: number; quote?: boolean }, free = false): string =>
  d.quote ? "בבירור" : d.price && !free ? fmtILS(d.price) : "חינם";

/** Post and parcel cost nothing once the items, after the discount, reach this (owner, 20.12). The courier still charges. */
export const FREE_SHIP_OVER = 200;
export const shipFree = (delivery: DeliveryId, itemsNet: number | null): boolean =>
  (delivery === "post" || delivery === "parcel") && itemsNet != null && itemsNet >= FREE_SHIP_OVER;
const itemsNet = (o: PlacedOrder): number | null => (o.itemsTotal == null ? null : Math.max(0, o.itemsTotal - (o.discount?.off ?? 0)));
export const orderShipFree = (o: PlacedOrder): boolean => shipFree(o.delivery, itemsNet(o));

/** What the customer can choose today. */
export const DELIVERY_OPEN = DELIVERY.filter((d) => !d.off);

export const DELIVERY_BY_ID = Object.fromEntries(DELIVERY.map((d) => [d.id, d])) as Record<DeliveryId, (typeof DELIVERY)[number]>;

/** Does this way of getting the order to the customer need a street address? */
export const needsAddress = (d: DeliveryId): boolean => d !== "pickup";

export type OrderLine = {
  title: string;
  /** The configuration the customer chose, line by line: unit, material, colour, size… */
  summary: string[];
  qty: number;
  price: number | null;
  /**
   * Which catalogue item this line is, so the admin can open the right source
   * file without reading the name and searching for it.
   *
   * Optional because every order placed before this existed has none — those
   * fall back to matching the title (lib/model-source.ts), which is exact-match
   * only. A near-miss would hand the owner the wrong file to print.
   */
  itemId?: string;
  /**
   * The design the customer drew, as the drawing itself.
   *
   * The configurator has produced this SVG all along and the customer saw it
   * on his own cart — but it stopped there. The one person who has to PRINT
   * the thing got a list of words ("טקסט 8mm, שתי צורות") and had to imagine
   * the rest. It is small (a few KB of text), it travels with the order, and
   * it is the difference between reading an order and seeing it.
   */
  designSvg?: string;
};

export type OrderDecision = "pending" | "approved" | "rejected" | "refunded";

export type PlacedOrder = {
  ref: string;
  at: string;
  customer: {
    name: string;
    phone: string;
    email?: string;
    kind: string;
    unit?: string;
    company?: string;
    /**
     * Where the parcel goes. Present only when the order ships.
     *
     * A pickup has no address to give, so asking for one there is a field the
     * customer has to think about and then invent. `needsAddress` below is the
     * single answer to "does this delivery need one", and the form, the
     * message, the letters and the admin all read it rather than testing the
     * id themselves — a fourth delivery option added later is then shipping or
     * not in one place.
     */
    address?: string;
  };
  inquiry: string;
  delivery: DeliveryId;
  note?: string;
  lines: OrderLine[];
  /** Items total, before delivery and before any discount. Null when anything is quote-only. */
  itemsTotal: number | null;
  /** The code the customer used, and what it took off. */
  discount?: AppliedDiscount;
  /**
   * Whether the customer agreed to marketing by email and SMS at checkout.
   *
   * Recorded on the order itself, with its date, because under the Israeli
   * anti-spam law (Communications Law §30A) the shop has to be able to show
   * that consent was given before it sends anything promotional. Absent on
   * orders from before the checkbox existed — treat those as "no".
   */
  marketing?: boolean;
  /**
   * Which lines are already printed and ready, aligned to `lines`.
   *
   * An approved order is not a finished one: it sits on the bench until every
   * item on it has actually come off the plate. Missing or short means the rest
   * are still to do.
   */
  progress?: boolean[];
  decision?: OrderDecision;
  /** Erez's own note on the decision. */
  decisionNote?: string;
  decidedAt?: string;
  /** When the customer was told it went on the printer. Absent means they have not been. */
  liveEmailAt?: string;
  /** When the customer was told it is ready. Absent means they have not been. */
  readyEmailAt?: string;
  /**
   * The carrier and the number, once it is out of the door.
   *
   * Set in /admin when the parcel is handed over, so the "ready" letter can
   * carry a link the customer follows instead of a promise. A pickup order
   * never has one — there is nothing travelling.
   */
  shipment?: Shipment;
  /**
   * The secret that goes with the ref in a tracking link (`makeTrackToken`).
   * Written to `orders.track_token`; absent on orders from before it existed.
   */
  trackToken?: string;
};

/** Is this line printed and ready? */
export const lineDone = (o: PlacedOrder, i: number): boolean => o.progress?.[i] === true;

/** How many of the order's items are ready. */
export const doneCount = (o: PlacedOrder): number =>
  o.lines.reduce((n, _l, i) => n + (lineDone(o, i) ? 1 : 0), 0);

export const allDone = (o: PlacedOrder): boolean =>
  o.lines.length > 0 && doneCount(o) === o.lines.length;

/**
 * Where the order stands on the bench, which is a different question from
 * whether it was approved: "approved" is a decision, "ready" is a fact about
 * physical objects.
 */
export type Fulfilment = "waiting" | "active" | "ready" | "closed";

export const fulfilment = (o: PlacedOrder): Fulfilment => {
  const d = o.decision ?? "pending";
  if (d === "rejected" || d === "refunded") return "closed";
  if (d !== "approved") return "waiting";
  return allDone(o) ? "ready" : "active";
};

export const orderTotal = (o: PlacedOrder): number | null =>
  o.itemsTotal == null
    ? null
    : Math.max(0, o.itemsTotal - (o.discount?.off ?? 0)) + (orderShipFree(o) ? 0 : DELIVERY_BY_ID[o.delivery]?.price ?? 0);

/**
 * The secret half of a tracking link.
 *
 * A ref is five digits, so anyone can walk all of them; `order_status()` in
 * Supabase answers a ref alone only when the row has no token. 16 random bytes,
 * base64url: 22 characters nobody can guess.
 */
export function makeTrackToken(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** UNIT3D-48213 — short enough to read down a phone. */
export const makeRef = (): string => `UNIT3D-${Math.floor(Math.random() * 90000 + 10000)}`;

// ─── The link that carries an order into /admin ──────────────────────────────
const toB64 = (s: string) => {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

const fromB64 = (s: string) => {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
};

export function encodeOrder(o: PlacedOrder): string {
  return toB64(JSON.stringify(o));
}

export function decodeOrder(param: string | null | undefined): PlacedOrder | null {
  if (!param) return null;
  try {
    const o = JSON.parse(fromB64(param)) as PlacedOrder;
    // Anything can be pasted into a URL; take it only when it looks like ours.
    if (typeof o?.ref !== "string" || !Array.isArray(o?.lines)) return null;
    return o;
  } catch {
    return null;
  }
}

/** Where the shop lives, so a link works from the phone that opens it. */
export function siteOrigin(): string {
  if (typeof window === "undefined") return "";
  const base = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/$/, "");
  return `${window.location.origin}${base}`;
}

// ─── The message that lands on the phone ─────────────────────────────────────
/** The shop itself. The message ends on it — the way back to the catalogue. */
export const SITE_URL = "https://unit-3d.com";

/** Where Erez reads his queue. Not in the message: it is his door, not theirs. */
export const ADMIN_URL = `${SITE_URL}/admin`;

/** The first summary line that opens with this label, without the label. */
const pick = (summary: string[], label: string): string | null => {
  const hit = summary.find((s) => s.trim().startsWith(label + ":"));
  return hit ? hit.slice(hit.indexOf(":") + 1).trim() : null;
};

/** "PLA · שחור" — the two facts that decide which spool comes off the shelf. */
const materialColor = (l: OrderLine): string =>
  [pick(l.summary, "חומר"), pick(l.summary, "צבע")].filter(Boolean).join(" · ") || "—";

/**
 * The product as it goes on the print bed: what it is, how big, and — when the
 * customer asked for one — the text engraved on it. Everything else about the
 * line has its own numbered field below it.
 */
const productTitle = (l: OrderLine): string => {
  const parts = [l.title];
  const size = pick(l.summary, "גודל") ?? pick(l.summary, "מוצר")?.split(" · ").slice(1).join(" · ");
  if (size) parts.push(size);
  const text = pick(l.summary, "כיתוב");
  if (text && !text.startsWith("ללא")) parts.push(`כיתוב: ${text}`);
  return parts.join(" · ");
};

const hoursOf = (l: OrderLine): string => pick(l.summary, "זמן הדפסה") ?? "—";

/** Lines the message already gives a field of their own. */
const SHOWN = /^(מוצר|חומר|צבע|כמות|זמן הדפסה|גודל|כיתוב):/;

/**
 * Everything else the customer chose — the name and its spelling, the style,
 * the two colours, the font, each element of a free design. Without these a
 * designed order reached WhatsApp as "מחזיק מותאם · כמות 1" and the details
 * had to be asked for again. Marked with "•" so the admin reads them back
 * into the line and never mistakes one for a field of the order.
 */
const detailsOf = (l: OrderLine): string[] =>
  l.summary.map((s) => s.trim()).filter((s) => s && !SHOWN.test(s)).map((s) => `• ${s}`);

/**
 * The whole order, written so it reads on a phone screen in one glance: who
 * ordered, then each product with the four things Erez needs before he starts
 * printing — name, filament, price, time — and a plain link back to the shop.
 *
 * The message is also the record: /admin reads it back with `parseOrderMessage`,
 * which is why the labels below are fixed and not decorative.
 */
export function orderMessage(o: PlacedOrder): string {
  const d = DELIVERY_BY_ID[o.delivery];
  const total = orderTotal(o);
  const out: string[] = [
    "הזמנה חדשה",
    "",
    `מספר הזמנה: ${o.ref}`,
    `טלפון: ${o.customer.phone}`,
    `מייל: ${o.customer.email || "—"}`,
    `סוג לקוח: ${o.customer.kind}`,
    "",
    "מה הוזמן",
  ];

  o.lines.forEach((l, i) => {
    out.push(
      "",
      `${i + 1}. ${productTitle(l)}`,
      ...detailsOf(l),
      `חומר וצבע: ${materialColor(l)}`,
      `כמות: ${l.qty}`,
      `מחיר: ${l.price == null ? "לפי הזמנה" : fmtILS(l.price)}`,
      `זמן הדפסה: ${hoursOf(l)}`,
    );
  });

  out.push(
    "",
    ...(o.discount ? [`הנחה: ${o.discount.code} · ${o.discount.label} · -${fmtILS(o.discount.off)}`] : []),
    `מסירה: ${d.label} · ${deliveryPrice(d, orderShipFree(o))}`,
    ...(needsAddress(o.delivery) ? [`כתובת: ${o.customer.address?.trim() || "—"}`] : []),
    `הערות: ${o.note?.trim() || "—"}`,
    ...(o.marketing != null ? [`דיוור שיווקי (מייל ו-SMS): ${o.marketing ? "מאשר/ת" : "לא"}`] : []),
    total == null ? "סה\"כ לתשלום: לפי הזמנה" : `סה"כ לתשלום: ${fmtILS(total)}`,
    "",
    SITE_URL,
  );
  return out.join("\n");
}

/** wa.me link with the order already written into it. */
export const orderWhatsapp = (o: PlacedOrder): string =>
  `${CONTACT.whatsapp}?text=${encodeURIComponent(orderMessage(o))}`;

// ─── Reading the message back in /admin ──────────────────────────────────────
const num = (s: string | null): number | null => {
  if (!s) return null;
  const m = s.replace(/[,\s]/g, "").match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
};

const field = (line: string, label: string): string | null =>
  line.trim().startsWith(label + ":") ? line.slice(line.indexOf(":") + 1).trim() : null;

/**
 * The message, read back into an order.
 *
 * The link that used to carry the whole record was hundreds of characters long
 * on a phone screen, so the message carries nothing but the order itself: Erez
 * pastes it into /admin and it files exactly as the link once did. It parses
 * only what `orderMessage` writes — anything else pasted here returns null
 * rather than a half-order.
 */
export function parseOrderMessage(text: string): PlacedOrder | null {
  const rows = (text || "").split(/\r?\n/);
  let ref = "", phone = "", email = "", kind = "", note = "", address = "";
  let marketing: boolean | undefined;
  let delivery: DeliveryId = "pickup";
  let discount: AppliedDiscount | undefined;
  const lines: OrderLine[] = [];
  let cur: OrderLine | null = null;

  const flush = () => { if (cur) lines.push(cur); cur = null; };

  for (const row of rows) {
    const t = row.trim();
    if (!t) continue;

    const start = t.match(/^(\d+)\.\s*(.+)$/);
    if (start) {
      flush();
      let title = start[2].trim();
      let qty = 1;
      // Older messages carried the quantity in the title; newer ones give it a
      // field of its own, which the loop below fills in.
      const q = title.match(/\s*[×x]\s*(\d+)\s*$/);
      if (q) { qty = Number(q[1]); title = title.replace(/\s*[×x]\s*\d+\s*$/, "").trim(); }
      cur = { title, summary: [], qty, price: null };
      continue;
    }

    if (t.startsWith("• ")) { if (cur) cur.summary.push(t.slice(2).trim()); continue; }

    const mc = field(t, "חומר וצבע");
    if (mc && cur) {
      const [material, ...rest] = mc.split(" · ");
      if (material && material !== "—") cur.summary.push(`חומר: ${material}`);
      if (rest.length) cur.summary.push(`צבע: ${rest.join(" · ")}`);
      continue;
    }
    const qty = field(t, "כמות");
    if (qty != null && cur) { cur.qty = Math.max(1, num(qty) ?? 1); continue; }
    const price = field(t, "מחיר");
    if (price != null && cur) { cur.price = price.includes("לפי הזמנה") ? null : num(price); continue; }
    const hours = field(t, "זמן הדפסה");
    if (hours != null && cur) { cur.summary.push(`זמן הדפסה: ${hours}`); continue; }

    ref = field(t, "מספר הזמנה") ?? ref;
    phone = field(t, "טלפון") ?? phone;
    kind = field(t, "סוג לקוח") ?? kind;
    const mail = field(t, "מייל");
    if (mail) email = mail === "—" ? "" : mail;
    const addr = field(t, "כתובת");
    if (addr) address = addr === "—" ? "" : addr;
    const rem = field(t, "הערות");
    if (rem) note = rem === "—" ? "" : rem;
    const mk = field(t, "דיוור שיווקי (מייל ו-SMS)");
    if (mk) marketing = mk.startsWith("מאשר");
    const disc = field(t, "הנחה");
    if (disc) {
      const [dcode, dlabel, doff] = disc.split(" · ");
      const off = num(doff ?? "");
      if (dcode && off != null) discount = { code: dcode, label: dlabel ?? "", off: Math.abs(off) };
    }
    const del = field(t, "מסירה");
    if (del) {
      const hit = DELIVERY.find((x) => del.startsWith(x.label));
      if (hit) delivery = hit.id;
    }
  }
  flush();

  if (!ref || !lines.length) return null;

  const priced = lines.every((l) => l.price != null);
  return {
    ref,
    at: new Date().toISOString(),
    customer: { name: "", phone, email, kind: kind || "לקוח", ...(address ? { address } : {}) },
    inquiry: "",
    delivery,
    note,
    lines,
    itemsTotal: priced ? lines.reduce((s, l) => s + (l.price ?? 0), 0) : null,
    ...(discount ? { discount } : {}),
    ...(marketing != null ? { marketing } : {}),
  };
}
