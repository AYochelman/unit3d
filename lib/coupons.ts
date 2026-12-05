import { NEXT_ORDER_DISCOUNT, isValidCoupon } from "./coupon";
import { fmtILS } from "./format";
import { sha256Hex } from "./sha256";

/**
 * Discount codes Erez writes himself.
 *
 * The 5%-off-your-next-order code (lib/coupon.ts) proves itself arithmetically
 * and needs no list. These are the opposite: a code he invents for a fair, a
 * unit, or one customer, so the shop has to be told they exist. They live in
 * public/coupons.json — written from /admin like every other setting, read by
 * every visitor's browser on load — which means the terms are public. That is
 * fine for a promo code; the honest limit is that it cannot enforce
 * "once per customer" without a backend, so the count below is a stated cap he
 * can see, not a lock.
 *
 * A code meant for one customer is marked `private`, and the published file
 * then carries only its SHA-256 (`codeHash`), never the code itself, so the
 * list cannot be read off the site. Notes never go to the site at all — see
 * publicCoupons(). A hash only hides a code that is hard to guess: a private
 * code should be long and random: suggestCode()'s four random characters can
 * be found from the hash offline in seconds, so add at least six more.
 */
export type Coupon = {
  /**
   * The code as typed. For a hashed (private) entry loaded from the site this
   * is a placeholder ("#" + the start of the hash) that never matches anything.
   */
  code: string;
  /** SHA-256 hex from codeHash(code). When set, matching is by hash only. */
  codeHash?: string;
  /** Meant for one customer: published as a hash, not as the code. */
  private?: boolean;
  /**
   * "percent" — off the items total; "amount" — a flat sum in shekels;
   * "price" — one product sells for `value` shekels a unit (itemId).
   */
  kind: "percent" | "amount" | "price";
  value: number;
  /** For "price": the product it applies to (the id in its address, e.g. mw-2851979). */
  itemId?: string;
  /** For "price": the product's name, for the customer and the admin. */
  itemName?: string;
  /** What it is for, in his words. Shown only in /admin; stripped by publicCoupons(). */
  note?: string;
  /** Last day it works, inclusive (YYYY-MM-DD). Empty = no end. */
  until?: string;
  /** Smallest items total it applies to. */
  minTotal?: number;
  active: boolean;
  /** Set by /admin; not published. */
  createdAt?: string;
};

export type AppliedDiscount = { code: string; label: string; off: number };

export const normalizeCode = (s: string): string =>
  s.trim().toUpperCase().replace(/\s+/g, "");

/** What is hashed for a private code: a fixed prefix plus the normalized code. */
export const codeHash = (code: string): string => sha256Hex(`unit3d-coupon:${normalizeCode(code)}`);

/** Does this list entry match a typed (already normalized) code? */
const matches = (c: Coupon, code: string): boolean =>
  c.codeHash ? c.codeHash === codeHash(code) : normalizeCode(c.code) === code;

/**
 * The list as it may be published to public/coupons.json: no notes, no
 * creation time, and private codes reduced to their hash. Already-hashed
 * entries (loaded back from the site) pass through unchanged.
 */
export function publicCoupons(list: Coupon[]): Coupon[] {
  return list.map((c) => {
    const { note, createdAt, private: isPrivate, ...rest } = c;
    if (rest.codeHash || !isPrivate) return rest;
    const hash = codeHash(rest.code);
    return { ...rest, code: `#${hash.slice(0, 8)}`, codeHash: hash };
  });
}

/** Keeps only well-formed entries from the fetched file. */
export const parseCoupons = (raw: unknown): Coupon[] =>
  Array.isArray(raw)
    ? raw.filter(
        (c): c is Coupon =>
          !!c && typeof c === "object" &&
          typeof (c as Coupon).code === "string" &&
          typeof (c as Coupon).value === "number" &&
          ((c as Coupon).codeHash === undefined || /^[0-9a-f]{64}$/.test(String((c as Coupon).codeHash))),
      )
    : [];

const expired = (c: Coupon, now: Date): boolean => {
  if (!c.until) return false;
  const end = new Date(`${c.until}T23:59:59`);
  return !Number.isNaN(end.getTime()) && now > end;
};

export const couponState = (c: Coupon, now = new Date()): "פעיל" | "כבוי" | "פג תוקף" =>
  !c.active ? "כבוי" : expired(c, now) ? "פג תוקף" : "פעיל";

export const couponLabel = (c: Coupon): string =>
  c.kind === "percent" ? `${c.value}% הנחה`
  : c.kind === "price" ? `${c.itemName ?? "המוצר"} ב-${fmtILS(c.value)}`
  : `${fmtILS(c.value)} הנחה`;

/** A basket line as a code sees it: which product, what it costs, how many. */
export type CodeLine = { id?: string; price: number | null; qty: number };

/**
 * What a typed code is worth against this basket.
 *
 * Returns the reason when it is worth nothing, because "לא תקף" tells a
 * customer nothing about whether to fix the code or add another item.
 */
export function discountFor(
  list: Coupon[],
  typed: string,
  itemsTotal: number | null,
  now = new Date(),
  lines: CodeLine[] = [],
): { applied?: AppliedDiscount; error?: string } {
  const code = normalizeCode(typed);
  if (!code) return {};
  const hit = list.find((c) => matches(c, code));

  // One product at a fixed price: only its own lines count, so the rest of
  // the basket may even be priced by quote.
  if (hit?.kind === "price") {
    if (!hit.active) return { error: "הקוד כבר לא בתוקף." };
    if (expired(hit, now)) return { error: "פג תוקף הקוד." };
    const mine = lines.filter((l) => l.id && l.id === hit.itemId && l.price != null);
    if (!mine.length) return { error: `הקוד חל רק על ${hit.itemName ?? "מוצר אחד"} — הוסף אותו להזמנה.` };
    const off = mine.reduce((sum, l) => sum + Math.max(0, (l.price ?? 0) - hit.value * l.qty), 0);
    if (off <= 0) return { error: "המוצר כבר במחיר הזה או פחות." };
    return { applied: { code, label: couponLabel(hit), off: Math.round(off) } };
  }

  if (itemsTotal == null) return { error: "בהזמנה יש פריט לתמחור — נסגור את ההנחה בוואטסאפ." };
  if (!hit) {
    // The self-checking code every customer leaves with, which is on no list.
    if (isValidCoupon(code)) {
      const off = Math.round(itemsTotal * NEXT_ORDER_DISCOUNT);
      return { applied: { code, label: `${Math.round(NEXT_ORDER_DISCOUNT * 100)}% הנחה`, off } };
    }
    return { error: "הקוד לא קיים." };
  }
  if (!hit.active) return { error: "הקוד כבר לא בתוקף." };
  if (expired(hit, now)) return { error: "פג תוקף הקוד." };
  if (hit.minTotal && itemsTotal < hit.minTotal) {
    return { error: `הקוד תקף מהזמנה של ${fmtILS(hit.minTotal)}.` };
  }

  const raw = hit.kind === "percent" ? (itemsTotal * hit.value) / 100 : hit.value;
  const off = Math.min(itemsTotal, Math.round(raw));
  if (off <= 0) return { error: "הקוד לא מוריד מהסכום הזה." };
  return { applied: { code, label: couponLabel(hit), off } };
}

/** A code that reads well out loud: no O/0, no I/1, no S/5. */
export function suggestCode(prefix = "UNIT"): string {
  const A = "ACDEFGHJKLMNPQRTUVWXY3479";
  let body = "";
  for (let i = 0; i < 4; i++) body += A[Math.floor(Math.random() * A.length)];
  return `${prefix}${body}`;
}
