"use client";
import { useEffect, useState } from "react";
import { isConfigured, shopConfig } from "@/lib/orders-remote";
import { useSupabaseSession } from "@/lib/use-supabase-session";

const BASE = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/$/, "");

type Status = {
  sweep?: { readAt?: string | null; checkedAt?: string; models?: number; likes?: number; newToQueue?: number };
  nightly?: { ranAt?: string; blockedCollections?: number; collections?: number; newForApproval?: number; alreadyHandled?: number };
  decisions?: { appliedAt?: string; approved?: number; rejected?: number };
};

const when = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString("he-IL", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
const hoursAgo = (iso?: string | null) => (iso ? (Date.now() - new Date(iso).getTime()) / 36e5 : Infinity);

/**
 * Why the queue holds what it holds, in sentences.
 *
 * Three things feed it and each can go quiet on its own: the extension in the
 * owner's Chrome sweeps his collections into the database; the nightly run
 * reads that sweep and queues what is new; applying his answers empties it.
 * "No new models" has looked identical whether the extension had not run,
 * the run found nothing, or he had just rejected the lot. This says which.
 * public/sync-status.json is written by the three scripts and committed.
 */
/** The extension version in the repository (extension/manifest.json). */
import manifest from "../../extension/manifest.json";
const EXT_VERSION: string = manifest.version;
const older = (a: string, b: string) => {
  const x = a.split(".").map(Number), y = b.split(".").map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) < (y[i] ?? 0);
  return false;
};

type Beat = { state: "swept" | "idle" | "signed-out" | "error"; at: string; count?: number; error?: string; version?: string };

/** The extension's own heartbeat, read live: row 2 of collected_models. */
async function readBeat(token: string | null): Promise<Beat | null> {
  const c = await shopConfig();
  if (!isConfigured(c)) return null;
  const legacy = c.supabaseAnonKey.startsWith("ey");
  // The owner's own session when there is one: after 20261205_02 the table
  // answers only the owner and the extension's collector user.
  const anon = legacy ? c.supabaseAnonKey : null;
  const get = async (bearer: string | null): Promise<Beat | null> => {
    const res = await fetch(`${c.supabaseUrl}/rest/v1/collected_models?select=doc&id=eq.2`, {
      headers: { apikey: c.supabaseAnonKey, ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
      cache: "no-store",
    }).catch(() => null);
    if (!res?.ok) return null;
    const rows: unknown = await res.json().catch(() => null);
    return Array.isArray(rows) && isObj(rows[0]) ? toBeat(rows[0].doc) : null;
  };
  // Signed in, the read can come back empty rather than refused: until
  // 20261205_02 runs, the select policy is for anon only, so the owner's own
  // session gets 200 [] and the tab said "never reported" (7.12, 10.12) while
  // the extension beat every hour. An expired token is a 401. Either way,
  // ask again as a visitor.
  return (await get(token || anon)) ?? (token ? await get(anon) : null);
}

// Row 2 (and the sweep row behind sync-status.json) can be written with the
// public key, so neither is trusted for its shape: every field is checked and
// a wrong one is dropped, never rendered.
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const sOpt = (v: unknown, max = 300): string | undefined => (typeof v === "string" && v ? v.slice(0, max) : undefined);
const nOpt = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const BEAT_STATES: readonly Beat["state"][] = ["swept", "idle", "signed-out", "error"];

function toBeat(v: unknown): Beat | null {
  if (!isObj(v)) return null;
  const state = BEAT_STATES.find((x) => x === v.state);
  const at = sOpt(v.at, 40);
  if (!state || !at) return null;
  const version = sOpt(v.version, 20);
  return {
    state,
    at,
    count: nOpt(v.count),
    error: sOpt(v.error),
    // older() splits it on dots: only a dotted number is a version.
    version: version && /^\d+(\.\d+)*$/.test(version) ? version : undefined,
  };
}

function toStatus(v: unknown): Status | null {
  if (!isObj(v)) return null;
  const sw = isObj(v.sweep) ? v.sweep : null;
  const ni = isObj(v.nightly) ? v.nightly : null;
  const de = isObj(v.decisions) ? v.decisions : null;
  return {
    ...(sw ? { sweep: { readAt: sOpt(sw.readAt, 40) ?? null, checkedAt: sOpt(sw.checkedAt, 40), models: nOpt(sw.models), likes: nOpt(sw.likes), newToQueue: nOpt(sw.newToQueue) } } : {}),
    ...(ni ? { nightly: { ranAt: sOpt(ni.ranAt, 40), blockedCollections: nOpt(ni.blockedCollections), collections: nOpt(ni.collections), newForApproval: nOpt(ni.newForApproval), alreadyHandled: nOpt(ni.alreadyHandled) } } : {}),
    ...(de ? { decisions: { appliedAt: sOpt(de.appliedAt, 40), approved: nOpt(de.approved), rejected: nOpt(de.rejected) } } : {}),
  };
}

export default function SyncStatus() {
  const [s, setS] = useState<Status | null>(null);
  const [beat, setBeat] = useState<Beat | null | undefined>(undefined);
  const { token } = useSupabaseSession();
  useEffect(() => {
    void readBeat(token).then(setBeat).catch(() => setBeat(null));
  }, [token]);
  useEffect(() => {
    fetch(`${BASE}/sync-status.json`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: unknown) => setS(toStatus(j)))
      .catch(() => setS(null));
  }, []);
  if (!s) return null;
  const sweepAge = hoursAgo(s.sweep?.readAt);
  const stale = sweepAge > 36;
  return (
    <div className="max-w-3xl text-right text-sm rounded-2xl border border-ink-800 bg-ink-900/60 p-4 space-y-1.5">
      <div className="font-mono text-[11px] tracking-widest uppercase text-ink-400 mb-2">מה הזין את התור</div>
      {beat !== undefined && (() => {
        const ago = hoursAgo(beat?.at);
        const cls = !beat || ago > 3 ? "text-red-400" : beat.state === "error" || beat.state === "signed-out" ? "text-amber-300" : "text-emerald-400";
        const what = !beat
          ? "התוסף מעולם לא דיווח. הוא דורש גרסה 1.2 ומעלה — git pull ואז ⟳ ב-chrome://extensions."
          : ago > 3
            ? `התוסף לא דיווח מאז ${when(beat.at)}. כרום סגור לגמרי, המחשב כבוי, או שהתוסף כבוי ב-chrome://extensions.`
            : beat.state === "signed-out"
              ? `התוסף רץ ב-${when(beat.at)} ולא מצא אוספים — אתה לא מחובר למייקרוורלד בכרום. תתחבר, והוא ימשיך לבד.`
              : beat.state === "error"
                ? `התוסף רץ ב-${when(beat.at)} ונכשל: ${beat.error ?? "שגיאה"}.`
                : beat.state === "swept"
                  ? `התוסף סרק ב-${when(beat.at)} — ${beat.count ?? 0} מודלים. הריצה הלילית תקלוט אותם.`
                  : `התוסף חי (בדק ב-${when(beat.at)}); הסריקה הבאה כשיעברו 20 שעות מהקודמת.`;
        // Which version answered: the extension loads from the folder on his
        // computer, so a fix pushed here reaches Chrome only after git pull and
        // ⟳ in chrome://extensions — and "No current window" came back on 1.12
        // from a Chrome still running the version before its fix (1.2.1).
        const old = !!beat?.version && older(beat.version, EXT_VERSION);
        return (
          <>
            <p className={cls}>
              <b>דופק התוסף:</b> {what}
              {beat?.version && <span className="text-ink-400"> (גרסה <bdi dir="ltr">{beat.version}</bdi>)</span>}
            </p>
            {(old || (beat?.state === "error" && /no current window/i.test(beat.error ?? ""))) && (
              <p className="text-amber-300">
                בכרום רצה גרסה {old ? <bdi dir="ltr">{beat?.version}</bdi> : "ישנה"} של התוסף, והתיקון לשגיאה הזו נמצא בגרסה <bdi dir="ltr">{EXT_VERSION}</bdi>.
                במחשב: <bdi dir="ltr">git pull</bdi> בתיקיית האתר, ואז ב-<bdi dir="ltr">chrome://extensions</bdi> ללחוץ ⟳ על התוסף.
              </p>
            )}
          </>
        );
      })()}
      <p className={stale ? "text-amber-300" : "text-ink-200"}>
        <b>התוסף בכרום</b> סרק לאחרונה ב-{when(s.sweep?.readAt)}
        {s.sweep?.models != null && <> — {s.sweep.models} מודלים בקולקציות, {s.sweep.newToQueue ?? 0} חדשים</>}.
        {stale && <> <b>זה יותר מיום וחצי.</b> התוסף סורק רק כשכרום עם התוסף פתוח — מודל ששמרת מאז לא הגיע לכאן עדיין.</>}
      </p>
      <p className="text-ink-200">
        <b>הריצה הלילית</b> רצה ב-{when(s.nightly?.ranAt)}
        {s.nightly?.newForApproval != null && <> — {s.nightly.newForApproval} נכנסו לתור, {s.nightly.alreadyHandled ?? 0} כבר הוכרעו בעבר</>}
        {(s.nightly?.blockedCollections ?? 0) > 0 && (
          <span className="text-ink-400"> (הקריאה הישירה מהשרת חסומה ב-Cloudflare — התוסף הוא הדרך)</span>
        )}.
      </p>
      {s.decisions?.appliedAt && (
        <p className="text-ink-200">
          <b>ההחלטות שלך</b> הוחלו ב-{when(s.decisions.appliedAt)} — {s.decisions.approved ?? 0} אושרו, {s.decisions.rejected ?? 0} נדחו.
        </p>
      )}
    </div>
  );
}
