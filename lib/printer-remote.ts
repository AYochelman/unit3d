"use client";
import { isConfigured, shopConfig } from "./orders-remote";

/**
 * The printer's LAN access code, handed to the agent through the database.
 *
 * Written to `shop_settings` (owner-only, behind the sign-in); the agent reads
 * it with its service key once a minute and restarts with it. Only the time it
 * was set is ever read back here — the code itself is not shown again.
 */
const auth = async (token: string) => {
  const c = await shopConfig();
  if (!isConfigured(c) || !token) return null;
  return {
    url: c.supabaseUrl,
    headers: { apikey: c.supabaseAnonKey, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    anon: { apikey: c.supabaseAnonKey },
  };
};

export const validAccessCode = (s: string) => /^[A-Za-z0-9]{8}$/.test(s.trim());

export async function saveAccessCode(token: string, code: string): Promise<boolean> {
  const a = await auth(token);
  if (!a) return false;
  try {
    const res = await fetch(`${a.url}/rest/v1/shop_settings?on_conflict=key`, {
      method: "POST",
      headers: { ...a.headers, Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ key: "printer_access_code", value: { code: code.trim(), at: new Date().toISOString() } }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** When the code was last set from here (never the code). */
export async function accessCodeSetAt(token: string): Promise<string | null> {
  const a = await auth(token);
  if (!a) return null;
  try {
    const res = await fetch(`${a.url}/rest/v1/shop_settings?key=eq.printer_access_code&select=value->>at`, { headers: a.headers, cache: "no-store" });
    if (!res.ok) return null;
    const row = (await res.json())[0] as { at?: string } | undefined;
    return row?.at ?? null;
  } catch {
    return null;
  }
}

export type AgentStatus = { state: string; updated_at: string; nozzle_temp?: number; job_name?: string | null };

/** What the agent last reported (public, the live page reads the same row). */
export async function agentStatus(): Promise<AgentStatus | null> {
  const c = await shopConfig();
  if (!isConfigured(c)) return null;
  try {
    const res = await fetch(`${c.supabaseUrl}/rest/v1/printer_status?id=eq.live&select=state,updated_at,nozzle_temp,job_name`, {
      headers: { apikey: c.supabaseAnonKey },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return ((await res.json()) as AgentStatus[])[0] ?? null;
  } catch {
    return null;
  }
}

export type AgentInfo = { host: string; ips: string[]; platform: string; user: string; dir: string; version: string; printer: string; at: string };

/** Where the agent says it runs (private: owner sign-in). */
export async function agentInfo(token: string): Promise<AgentInfo | null> {
  const a = await auth(token);
  if (!a) return null;
  try {
    const res = await fetch(`${a.url}/rest/v1/shop_settings?key=eq.agent_info&select=value`, { headers: a.headers, cache: "no-store" });
    if (!res.ok) return null;
    const raw: unknown = await res.json();
    const v: unknown = Array.isArray(raw) && raw[0] && typeof raw[0] === "object" ? (raw[0] as { value?: unknown }).value : null;
    if (!v || typeof v !== "object" || Array.isArray(v)) return null;
    const r = v as Record<string, unknown>;
    const t = (x: unknown) => (typeof x === "string" ? x.slice(0, 200) : "");
    return {
      host: t(r.host), platform: t(r.platform), user: t(r.user), dir: t(r.dir),
      version: t(r.version), printer: t(r.printer), at: t(r.at),
      ips: Array.isArray(r.ips) ? r.ips.filter((x): x is string => typeof x === "string").slice(0, 10) : [],
    };
  } catch {
    return null;
  }
}

/**
 * YouTube Live settings for the agent. Written once to `shop_settings`
 * ("youtube_setup"); the agent moves them into its own config.json within a
 * minute and overwrites the row with "received" — the stream key and client
 * secret are not kept in the database and are never read back here.
 */
export type YoutubeSetup = {
  streamKey?: string;
  clientId?: string;
  clientSecret?: string;
  titleTemplate?: string;
  descriptionTemplate?: string;
  enabled?: boolean;
  clear?: boolean;
};

export async function saveYoutubeSetup(token: string, setup: YoutubeSetup): Promise<boolean> {
  const a = await auth(token);
  if (!a) return false;
  try {
    const res = await fetch(`${a.url}/rest/v1/shop_settings?on_conflict=key`, {
      method: "POST",
      headers: { ...a.headers, Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ key: "youtube_setup", value: { ...setup, at: new Date().toISOString() } }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** What the agent says about YouTube: the sign-in code to type, or what is live. */
export type YoutubeStatus = {
  state: "off" | "key-only" | "signing-in" | "needs-code" | "connected" | "live" | "signed-out" | "error";
  code?: string;
  url?: string;
  until?: string;
  title?: string;
  video?: string;
  why?: string;
  at: string;
};

/**
 * The only places Google sends a device-code sign-in. The youtube_status row
 * can be written by more than the agent until shop_settings is locked to the
 * admin, so a code is shown only together with one of these exact addresses;
 * a forged row cannot point the owner anywhere else.
 */
const GOOGLE_DEVICE_URLS = new Set(["https://www.google.com/device", "https://google.com/device"]);
const YT_STATES: readonly YoutubeStatus["state"][] = ["off", "key-only", "signing-in", "needs-code", "connected", "live", "signed-out", "error"];

/** The agent's report, with every field checked; anything off-shape is dropped. */
function toYoutubeStatus(v: unknown): YoutubeStatus | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const r = v as Record<string, unknown>;
  const state = YT_STATES.find((x) => x === r.state);
  if (!state) return null;
  const s = (x: unknown, max = 300) => (typeof x === "string" && x ? x.slice(0, max) : undefined);
  const url = s(r.url);
  const code = s(r.code, 40);
  const device = !!url && GOOGLE_DEVICE_URLS.has(url) && !!code && /^[A-Z0-9-]{4,20}$/i.test(code);
  const video = s(r.video, 20);
  return {
    state,
    ...(device ? { code, url } : {}),
    until: s(r.until, 40),
    title: s(r.title, 200),
    video: video && /^[A-Za-z0-9_-]{11}$/.test(video) ? video : undefined,
    why: s(r.why, 500),
    at: s(r.at, 40) ?? "",
  };
}

export async function youtubeStatus(token: string): Promise<{ status: YoutubeStatus | null; pending: boolean }> {
  const a = await auth(token);
  if (!a) return { status: null, pending: false };
  try {
    const res = await fetch(`${a.url}/rest/v1/shop_settings?key=in.(youtube_status,youtube_setup)&select=key,value`, { headers: a.headers, cache: "no-store" });
    if (!res.ok) return { status: null, pending: false };
    const raw: unknown = await res.json();
    const rows = Array.isArray(raw) ? raw.filter((r): r is { key: unknown; value: unknown } => !!r && typeof r === "object") : [];
    const setup = rows.find((r) => r.key === "youtube_setup")?.value;
    return {
      status: toYoutubeStatus(rows.find((r) => r.key === "youtube_status")?.value),
      pending: !!setup && typeof setup === "object" && !(setup as Record<string, unknown>).received,
    };
  } catch {
    return { status: null, pending: false };
  }
}

/**
 * Instagram / TikTok: a stream URL + key for ONE broadcast. The agent reads it
 * within seconds, keeps it in memory only, and overwrites the row with
 * "received"; when the print ends it stops and forgets it.
 */
export type LiveTarget = { platform: "instagram" | "tiktok"; url: string; key: string };

export async function saveLiveTargets(token: string, targets: LiveTarget[]): Promise<boolean> {
  const a = await auth(token);
  if (!a) return false;
  try {
    const res = await fetch(`${a.url}/rest/v1/shop_settings?on_conflict=key`, {
      method: "POST",
      headers: { ...a.headers, Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ key: "live_targets", value: { targets, at: new Date().toISOString() } }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** What the agent says about a manual live: the ready title, the ntfy topic, what is streaming. */
export type LiveNow = {
  printing: boolean;
  title: string | null;
  description: string | null;
  topic: string | null;
  social: Record<string, string>;
  at: string;
};

/** shop_settings rows are checked for shape before anything renders them. */
function toLiveNow(v: unknown): LiveNow | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const r = v as Record<string, unknown>;
  const n = (x: unknown, max = 2000) => (typeof x === "string" && x ? x.slice(0, max) : null);
  const social: Record<string, string> = {};
  if (r.social && typeof r.social === "object" && !Array.isArray(r.social)) {
    for (const [k, val] of Object.entries(r.social as Record<string, unknown>)) {
      if (typeof val === "string") social[k.slice(0, 40)] = val.slice(0, 200);
    }
  }
  return { printing: r.printing === true, title: n(r.title, 300), description: n(r.description), topic: n(r.topic, 200), social, at: n(r.at, 40) ?? "" };
}

export async function liveNow(token: string): Promise<{ now: LiveNow | null; pending: boolean }> {
  const a = await auth(token);
  if (!a) return { now: null, pending: false };
  try {
    const res = await fetch(`${a.url}/rest/v1/shop_settings?key=in.(live_now,live_targets)&select=key,value`, { headers: a.headers, cache: "no-store" });
    if (!res.ok) return { now: null, pending: false };
    const raw: unknown = await res.json();
    const rows = Array.isArray(raw) ? raw.filter((r): r is { key: unknown; value: unknown } => !!r && typeof r === "object") : [];
    const t = rows.find((r) => r.key === "live_targets")?.value;
    return {
      now: toLiveNow(rows.find((r) => r.key === "live_now")?.value),
      pending: !!t && typeof t === "object" && !(t as Record<string, unknown>).received,
    };
  } catch {
    return { now: null, pending: false };
  }
}
