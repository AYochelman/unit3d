"use client";
import { useEffect, useMemo, useState } from "react";
import { create } from "zustand";
import Icon from "@/components/ui/Icon";
import AdminSaveToSite from "@/components/AdminSaveToSite";
import { EVENT_CANDIDATES } from "@/lib/event-candidates.generated";
import approvedFile from "../../data/event-approved.json";
import { EVENTS, type EventId } from "@/lib/events";
import { suggestPrice } from "@/lib/imported";
import { photoSrc } from "@/lib/assets";
import { fmtILS } from "@/lib/format";
import { useAdminStore } from "@/lib/admin-store";
import { cn } from "@/lib/cn";
import type { Candidate, Decision } from "@/lib/candidates";

/**
 * "אישור מודלים לחגים" — a queue per holiday, apart from the regular one
 * (owner, 30.11). Each holiday is offered 30 models and topped up until 20 are
 * approved (scripts/collect-event-candidates.mjs). An approved model becomes
 * a product for that holiday only: on its page, off the regular shelves.
 * Answers go to public/event-decisions.json, which the "Event candidates"
 * workflow applies.
 */
const ENOUGH = 20;
type EventDecision = { id: string; event: string; decision: Decision; shelf?: string; he?: string; at: string };
type Key = `${string}:${string}`;
const keyOf = (event: string, id: string) => `${event}:${id}` as Key;

const useChoices = create<{
  choices: Record<Key, { decision: Decision; he?: string }>;
  saved: Record<Key, true>;
  set: (k: Key, v: { decision: Decision; he?: string } | null) => void;
  markSaved: (ks: Key[]) => void;
}>((set) => ({
  choices: {},
  saved: {},
  set: (k, v) => set((s) => {
    const next = { ...s.choices };
    if (v) next[k] = v; else delete next[k];
    return { choices: next };
  }),
  markSaved: (ks) => set((s) => ({ saved: { ...s.saved, ...Object.fromEntries(ks.map((k) => [k, true as const])) } })),
}));

const REPO = "https://api.github.com/repos/AYochelman/unit3d/contents";

/** What the repository says now: answers waiting for the bot, and approvals so far. */
async function fetchRepo(token?: string) {
  const headers: Record<string, string> = { Accept: "application/vnd.github.raw+json", ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  const get = async (p: string) => {
    const r = await fetch(`${REPO}/${p}?ref=main&t=${Date.now()}`, { headers, cache: "no-store" });
    if (!r.ok) throw new Error(String(r.status));
    return r.text();
  };
  try {
    const [dec, appr] = await Promise.all([get("public/event-decisions.json"), get("data/event-approved.json")]);
    return {
      pending: ((JSON.parse(dec) as { decisions?: EventDecision[] }).decisions ?? []),
      approved: JSON.parse(appr) as Record<string, string[]>,
    };
  } catch {
    return null;
  }
}

export default function EventApprovalsTab() {
  const [active, setActive] = useState<EventId>(EVENTS[0].id);
  const choices = useChoices((s) => s.choices);
  const saved = useChoices((s) => s.saved);
  const markSaved = useChoices((s) => s.markSaved);
  const token = useAdminStore((s) => s.ghToken);
  const [repo, setRepo] = useState<Awaited<ReturnType<typeof fetchRepo>>>(null);
  useEffect(() => {
    let live = true;
    const load = () => fetchRepo(token || undefined).then((r) => { if (live && r) setRepo(r); });
    load();
    const t = setInterval(load, 60_000);
    return () => { live = false; clearInterval(t); };
  }, [token]);

  const approved = (repo?.approved ?? (approvedFile as Record<string, string[]>));
  const waitingInRepo = useMemo(() => new Set((repo?.pending ?? []).map((d) => keyOf(d.event, String(d.id)))), [repo]);
  const isDone = (event: string, id: string) =>
    !!saved[keyOf(event, id)] || waitingInRepo.has(keyOf(event, id)) || (approved[event] ?? []).includes(id);

  const stats = (event: string) => {
    const list = EVENT_CANDIDATES[event] ?? [];
    const ok = (approved[event] ?? []).length + (repo?.pending ?? []).filter((d) => d.event === event && d.decision === "approved").length;
    const open = list.filter((c) => !isDone(event, c.id)).length;
    return { ok, open };
  };

  const unsaved = (Object.entries(choices) as [Key, { decision: Decision; he?: string }][]).filter(([k]) => !saved[k] && !waitingInRepo.has(k));
  useEffect(() => {
    if (!unsaved.length) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved.length]);

  const json = () => {
    const mine = new Set(unsaved.map(([k]) => k));
    const keep = (repo?.pending ?? []).filter((d) => !mine.has(keyOf(d.event, String(d.id))));
    const add: EventDecision[] = unsaved.map(([k, v]) => {
      const [event, id] = k.split(":");
      const cand = (EVENT_CANDIDATES[event] ?? []).find((c) => c.id === id);
      return {
        id, event, decision: v.decision,
        ...(v.decision === "approved" ? { shelf: cand?.suggested ?? "trendy", ...(v.he?.trim() ? { he: v.he.trim() } : {}) } : {}),
        at: new Date().toISOString(),
      };
    });
    return JSON.stringify({ version: 1, decisions: [...keep, ...add] }, null, 2);
  };

  const ev = EVENTS.find((e) => e.id === active)!;
  const list = (EVENT_CANDIDATES[active] ?? []).filter((c) => !isDone(active, c.id) || choices[keyOf(active, c.id)]);
  const st = stats(active);

  return (
    <div className="grid gap-5">
      <div>
        <h2 className="font-semibold text-lg">אישור מודלים לחגים</h2>
        <p className="text-sm text-ink-400 leading-relaxed">
          נפרד מ&quot;מודלים לאישור&quot; הרגיל. לכל חג מגיעים 30 מודלים, ועוד מתווספים עד שמאשרים לפחות {ENOUGH}.
          מודל שמאשרים כאן נכנס לחנות <b>רק לחג שלו</b>: בעמוד החג, לא במדפים הרגילים, ואפשר להזמין אותו רק בזמן החג.
        </p>
      </div>

      {/* One chip per holiday, in its own colours, with how far it is. */}
      <div className="flex flex-wrap gap-2">
        {EVENTS.map((e) => {
          const s = stats(e.id);
          return (
            <button
              key={e.id}
              type="button"
              onClick={() => setActive(e.id)}
              className={cn("px-3 py-2 rounded-xl border text-start", active === e.id ? "ring-2 ring-offset-2 ring-offset-ink-950" : "opacity-80 hover:opacity-100")}
              style={{ background: e.colors.bg, color: e.colors.fg, borderColor: e.colors.accent, ...(active === e.id ? { ["--tw-ring-color" as string]: e.colors.accent } : {}) }}
            >
              <b className="block text-sm" style={{ color: e.colors.accent }}>{e.name}</b>
              <span className="block text-[11px] opacity-90">
                אושרו <bdi dir="ltr">{Math.min(s.ok, ENOUGH)}/{ENOUGH}</bdi> · ממתינים {s.open}
              </span>
            </button>
          );
        })}
      </div>

      {unsaved.length > 0 && (
        <div className="sticky top-2 z-20">
          <AdminSaveToSite
            json={json}
            path="public/event-decisions.json"
            onSaved={() => markSaved(unsaved.map(([k]) => k))}
            title={`שמירת ${unsaved.length} החלטות לחגים`}
            what="ההחלטות לחגים"
          />
        </div>
      )}

      <section className="rounded-2xl border overflow-hidden" style={{ borderColor: `${ev.colors.accent}66` }}>
        <div className="p-4" style={{ background: ev.colors.bg, color: ev.colors.fg }}>
          <h3 className="text-2xl font-black" style={{ color: ev.colors.accent }}>{ev.name}</h3>
          <p className="text-sm opacity-90">
            אושרו {st.ok} מתוך {ENOUGH} הנדרשים · {st.open} ממתינים
            {st.ok >= ENOUGH ? " · הגענו ליעד, לא יתווספו עוד" : ""}
          </p>
        </div>
        <div className="p-4 bg-ink-950">
          {!list.length ? (
            <p className="text-sm text-ink-400">
              {st.ok >= ENOUGH
                ? "יש מספיק מודלים לחג הזה."
                : "אין כרגע מודלים שממתינים לחג הזה. הסריקה רצה כל יום ומוסיפה עד 30."}
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {list.map((c) => <CandidateCard key={c.id} c={c} event={active} />)}
            </div>
          )}
        </div>
      </section>
    </div>
  );

}

function CandidateCard({ c, event }: { c: Candidate; event: string }) {
    const choices = useChoices((s) => s.choices);
    const setChoice = useChoices((s) => s.set);
    const k = keyOf(event, c.id);
    const mine = choices[k];
    const price = suggestPrice(c.grams, c.hours, 1);
    return (
      <div className={cn("rounded-2xl border bg-ink-900 overflow-hidden", mine?.decision === "approved" ? "border-good/60" : mine?.decision === "rejected" ? "border-ink-800 opacity-50" : "border-ink-800")}>
        {c.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photoSrc(c.image)} alt={c.title} className="w-full aspect-[4/3] object-cover bg-ink-800" loading="lazy" />
        )}
        <div className="p-3 grid gap-2">
          <div>
            <a href={`https://makerworld.com/en/models/${c.id}${c.slug ? `-${c.slug}` : ""}`} target="_blank" rel="noreferrer" className="font-bold hover:text-flame" dir="ltr">{c.title}</a>
            <div className="text-[11px] text-ink-400" dir="ltr">{c.creator} · {c.license}</div>
          </div>
          <div className="text-[11px] text-ink-300 flex flex-wrap gap-x-3">
            <span><bdi dir="ltr">{c.downloads.toLocaleString()}</bdi> הורדות</span>
            <span><bdi dir="ltr">{c.grams}g · {c.hours}h</bdi></span>
            <span>מחיר משוער <bdi dir="ltr">{fmtILS(price)}</bdi></span>
          </div>
          {c.warnings.length > 0 && (
            <div className="text-[11px] text-amber-300 flex items-center gap-1">
              <Icon name="info" size={12} /> {c.warnings.join(" · ")}
            </div>
          )}
          <input
            placeholder="שם בעברית (לא חובה)"
            defaultValue={mine?.he ?? ""}
            onBlur={(e) => mine && setChoice(k, { ...mine, he: e.target.value })}
            className="h-9 px-3 rounded-lg bg-ink-950 border border-ink-700 text-sm"
          />
          <div className="flex gap-2">
            <button type="button" onClick={() => setChoice(k, mine?.decision === "approved" ? null : { decision: "approved", he: mine?.he })}
              className={cn("flex-1 h-10 rounded-xl font-bold text-sm", mine?.decision === "approved" ? "bg-good text-ink-950" : "bg-ink-800 text-ink-100 hover:bg-ink-700")}>
              {mine?.decision === "approved" ? "✓ אושר" : "אישור"}
            </button>
            <button type="button" onClick={() => setChoice(k, mine?.decision === "rejected" ? null : { decision: "rejected" })}
              className={cn("flex-1 h-10 rounded-xl font-bold text-sm border", mine?.decision === "rejected" ? "border-bad text-bad" : "border-ink-700 text-ink-300 hover:border-ink-500")}>
              {mine?.decision === "rejected" ? "נדחה" : "דחייה"}
            </button>
          </div>
        </div>
      </div>
    );
  }
