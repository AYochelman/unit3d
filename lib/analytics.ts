"use client";
import { shopConfig, isConfigured, type ShopConfig } from "./orders-remote";
import { CONTACT, withSource } from "./contact";

/**
 * Who came, from where, and what they touched.
 *
 * The shop had no numbers at all: not how many people opened it, not which
 * shelf they went to, not whether the WhatsApp button was ever pressed. Every
 * decision about the site was being made blind.
 *
 * This is deliberately small and first-party. No Google Analytics, no tag
 * manager, no third-party script: one row per event, written by the visitor's
 * own browser into the same Supabase project the orders use, and read back only
 * by a signed-in owner. Nothing is sold, shared, or sent anywhere else.
 *
 * WHAT IT DOES NOT COLLECT
 * No name, no mail, no phone, no IP address, no cookie and nothing that
 * survives closing the tab. The `visit` id is random, lives in sessionStorage
 * and dies with the tab — it exists so that eight page views from one person
 * are not counted as eight people, and it cannot identify anyone.
 *
 * The owner's own browsing is skipped while the admin is unlocked, so his
 * twenty visits a day do not drown the real ones.
 */
export type EventName =
  | "page_view"
  | "product_open"
  | "shelf_open"
  | "whatsapp_click"
  | "order_start"
  | "order_sent"
  | "configurator_open"
  | "review_sent"
  | "live_open"
  | "search"
  | "finder_open"
  | "finder_done";

type Props = Record<string, string | number | boolean | null | undefined>;

const VISIT_KEY = "unit3d.visit";

/** Per-tab, random, gone when the tab closes. Not an identity. */
function visitId(): string {
  try {
    const s = window.sessionStorage;
    let v = s.getItem(VISIT_KEY);
    if (!v) {
      v = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
      s.setItem(VISIT_KEY, v);
    }
    return v;
  } catch {
    return "no-storage";
  }
}

/**
 * Where they came from, in the words a person would use.
 *
 * A raw referrer is a URL; what the owner wants to read is "אינסטגרם" or
 * "חיפוש בגוגל". utm_source wins when a link carries one, because that is the
 * campaign he tagged himself.
 */
function sourceOf(referrer: string, utm: string | null): string {
  if (utm) return utm.toLowerCase();
  if (!referrer) return "direct";
  let host = "";
  try {
    host = new URL(referrer).hostname.replace(/^www\./, "");
  } catch {
    return "other";
  }
  if (host.endsWith("unit-3d.com")) return "internal";
  if (/google\./.test(host)) return "google";
  if (/bing\.|duckduckgo\.|yandex\./.test(host)) return "search";
  if (/instagram\./.test(host)) return "instagram";
  if (/facebook\.|fb\./.test(host)) return "facebook";
  if (/tiktok\./.test(host)) return "tiktok";
  if (/whatsapp\.|wa\.me/.test(host)) return "whatsapp";
  if (/t\.co|twitter\.|x\.com/.test(host)) return "twitter";
  if (/youtube\.|youtu\.be/.test(host)) return "youtube";
  if (/linkedin\./.test(host)) return "linkedin";
  if (/telegram\.|t\.me/.test(host)) return "telegram";
  if (/makerworld\./.test(host)) return "makerworld";
  return host.slice(0, 60);
}

const headers = (c: ShopConfig) => {
  const legacy = c.supabaseAnonKey.startsWith("ey");
  return {
    apikey: c.supabaseAnonKey,
    ...(legacy ? { Authorization: `Bearer ${c.supabaseAnonKey}` } : {}),
    "Content-Type": "application/json",
  };
};

/** Set by the admin boot so the owner's own browsing is not counted. */
let muted = false;
export const muteAnalytics = (on: boolean) => { muted = on; };

/**
 * One event. Never throws, never blocks, never delays a click.
 *
 * A failure here must be invisible: analytics that can break the shop is worse
 * than no analytics.
 */
export function track(name: EventName, props: Props = {}): void {
  if (typeof window === "undefined" || muted) return;
  // Headless browsers and crawlers are not customers.
  if (navigator.webdriver) return;

  void (async () => {
    try {
      const c = await shopConfig();
      if (!isConfigured(c)) return;

      const url = new URL(window.location.href);
      const utm = url.searchParams.get("utm_source");
      const referrer = document.referrer || "";

      const body = {
        name,
        visit: visitId(),
        path: url.pathname.slice(0, 200),
        source: sourceOf(referrer, utm),
        referrer: referrer.slice(0, 200) || null,
        utm_campaign: url.searchParams.get("utm_campaign")?.slice(0, 80) ?? null,
        // A width bucket rather than an exact size: enough to know whether the
        // shop is browsed on a phone, and not a fingerprint.
        device: window.innerWidth < 640 ? "phone" : window.innerWidth < 1024 ? "tablet" : "desktop",
        lang: (navigator.language || "").slice(0, 8) || null,
        props: Object.keys(props).length ? props : null,
      };

      await fetch(`${c.supabaseUrl}/rest/v1/site_events`, {
        method: "POST",
        headers: { ...headers(c), Prefer: "return=minimal" },
        body: JSON.stringify(body),
        keepalive: true, // survives the navigation a click causes
      });
    } catch {
      /* analytics never breaks the shop */
    }
  })();
}

// ─── The owner's side ────────────────────────────────────────────────────────

export type SiteEvent = {
  id: number;
  created_at: string;
  name: EventName;
  visit: string;
  path: string;
  source: string;
  referrer: string | null;
  utm_campaign: string | null;
  device: string;
  lang: string | null;
  props: Record<string, unknown> | null;
};

/**
 * Why a read came back empty, in words the owner can act on. Until now every
 * failure — a table never created, a policy that refuses him, an expired
 * session — read as "no data", which is indistinguishable from "nobody came".
 */
export type ReadProblem = { kind: "missing" | "denied" | "session" | "other"; detail: string } | null;

/**
 * One row of site_events, coerced.
 *
 * Anyone with the public key can insert here, so a row is not trusted for its
 * shape: every rendered field becomes a string (an object in `source` used to
 * crash the traffic tab), and a row without a readable date is dropped.
 */
function toEvent(v: unknown): SiteEvent | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const r = v as Record<string, unknown>;
  const s = (x: unknown, max = 300): string => (typeof x === "string" ? x.slice(0, max) : "");
  const n = (x: unknown): string | null => (typeof x === "string" && x ? x.slice(0, 300) : null);
  const created = s(r.created_at, 40);
  // The day chart slices the first ten characters as a date, so only ISO counts.
  if (!/^\d{4}-\d{2}-\d{2}T/.test(created) || Number.isNaN(Date.parse(created))) return null;
  const props = r.props && typeof r.props === "object" && !Array.isArray(r.props) ? (r.props as Record<string, unknown>) : null;
  return {
    id: typeof r.id === "number" && Number.isFinite(r.id) ? r.id : 0,
    created_at: created,
    // Shown as text whatever it is; the cast only keeps the union for callers.
    name: s(r.name, 60) as EventName,
    visit: s(r.visit, 100),
    path: s(r.path, 300),
    source: s(r.source, 60),
    referrer: n(r.referrer),
    utm_campaign: n(r.utm_campaign),
    device: s(r.device, 30),
    lang: n(r.lang),
    props,
  };
}

/** Everything in the window, newest first. Aggregated in the browser. */
export async function readEvents(token: string, days = 30): Promise<{ rows: SiteEvent[]; problem: ReadProblem }> {
  const c = await shopConfig();
  if (!isConfigured(c)) return { rows: [], problem: { kind: "other", detail: "shop.json has no Supabase address or key" } };
  const since = new Date(Date.now() - days * 86_400_000).toISOString();
  try {
    const res = await fetch(
      `${c.supabaseUrl}/rest/v1/site_events?select=*&created_at=gte.${since}&order=created_at.desc&limit=20000`,
      { headers: { ...headers(c), Authorization: `Bearer ${token}` }, cache: "no-store" },
    );
    if (res.ok) {
      const raw: unknown = await res.json();
      const rows = Array.isArray(raw) ? raw.map(toEvent).filter((e): e is SiteEvent => e !== null) : [];
      return { rows, problem: null };
    }
    const body = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
    const detail = `HTTP ${res.status}${body.code ? ` · ${body.code}` : ""}${body.message ? ` · ${body.message}` : ""}`;
    // PGRST205 / 42P01: the table is not there. 42501: there, but this user may not read it.
    const kind =
      body.code === "PGRST205" || body.code === "42P01" || res.status === 404
        ? "missing"
        : body.code === "42501" || res.status === 403
          ? "denied"
          : res.status === 401 || body.code === "PGRST301" || body.code === "PGRST303"
            ? "session"
            : "other";
    return { rows: [], problem: { kind, detail } };
  } catch (e) {
    return { rows: [], problem: { kind: "other", detail: e instanceof Error ? e.message : "network" } };
  }
}

/**
 * The one-time migration that creates the table, as shown in /admin → "תנועה"
 * when it is missing (same text as docs/analytics-table.md), so it can be
 * copied from the phone straight into Supabase's SQL editor.
 */
export const ANALYTICS_SQL = `create table if not exists public.site_events (
  id            bigint generated always as identity primary key,
  created_at    timestamptz not null default now(),
  name          text not null,
  visit         text not null,
  path          text not null,
  source        text not null default 'direct',
  referrer      text,
  utm_campaign  text,
  device        text not null default 'desktop',
  lang          text,
  props         jsonb,

  -- אותו תפקיד שיש למגבלות בטבלת הביקורות: דפדפן שמדלג על הקוד שלנו
  -- עדיין לא יכול לכתוב שורה באורך ספר.
  constraint site_events_name_valid check (name in (
    'page_view','product_open','shelf_open','whatsapp_click','order_start',
    'order_sent','configurator_open','review_sent','live_open','search',
    'finder_open','finder_done')),
  constraint site_events_device_valid check (device in ('phone','tablet','desktop')),
  constraint site_events_len check (
    char_length(path) <= 200
    and char_length(visit) <= 40
    and char_length(source) <= 60
    and (referrer is null or char_length(referrer) <= 200)
    and (utm_campaign is null or char_length(utm_campaign) <= 80)
    and (lang is null or char_length(lang) <= 8)
  )
);

create index if not exists site_events_time_idx on public.site_events (created_at desc);
create index if not exists site_events_visit_idx on public.site_events (visit);

alter table public.site_events enable row level security;

-- כל דפדפן כותב אירוע. אף אחד לא קורא בלי להתחבר: הטבלה היא הספרים של
-- החנות, לא תוכן ציבורי.
drop policy if exists site_events_insert_public on public.site_events;
create policy site_events_insert_public on public.site_events
  for insert to anon, authenticated with check (true);

drop policy if exists site_events_read_owner on public.site_events;
create policy site_events_read_owner on public.site_events
  for select to authenticated using (public.is_admin());

drop policy if exists site_events_delete_owner on public.site_events;
create policy site_events_delete_owner on public.site_events
  for delete to authenticated using (public.is_admin());`;

// ─── WhatsApp: one count per click, from every button ────────────────────────

const here = () => window.location.pathname.slice((process.env.NEXT_PUBLIC_BASE_PATH ?? "").length) || "/";

/** For the few places that open WhatsApp from code instead of a link. */
export function openWhatsapp(url: string): void {
  const path = here();
  track("whatsapp_click", { from: path });
  window.open(withSource(url, path), "_blank", "noopener,noreferrer");
}

/**
 * Every <a href="wa.me/..."> on the site, counted once and given its source
 * line at the moment it is clicked. One listener instead of twenty onClicks,
 * so a button added next month is counted without anyone remembering to.
 */
export function watchWhatsappLinks(): () => void {
  const onClick = (e: MouseEvent) => {
    const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
    if (!a) return;
    const orig = a.dataset.waOrig ?? a.href;
    if (!orig.startsWith(CONTACT.whatsapp)) return;
    a.dataset.waOrig = orig; // a second click must not add a second line
    const path = here();
    a.href = withSource(orig, path);
    track("whatsapp_click", { from: path });
  };
  document.addEventListener("click", onClick, true);
  return () => document.removeEventListener("click", onClick, true);
}
