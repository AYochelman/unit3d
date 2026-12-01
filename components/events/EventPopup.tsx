"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "@/components/ui/Icon";
import { LiveCountdown, useNow, usePhase } from "@/components/bf/BlackFridayBar";
import { photoSrc } from "@/lib/assets";
import { cardFor } from "@/lib/trending";
import { useCurrentEvent, useEventPicks } from "@/lib/use-events";
import type { ShopEvent } from "@/lib/events";

const NO_AUTO = ["/admin", "/contact", "/event"];
/** The popup waits until a day before the event starts (owner, 1.12); the strip shows earlier. */
const POPUP_LEAD_MS = 24 * 60 * 60 * 1000;
const AUTO_AFTER_MS = 6000;

/**
 * The event popup: once, on the first visit of a browser session, a few
 * seconds in. A session cookie (u3d_event_seen, dropped when the browser
 * closes) remembers it per event, so a refresh or a link from Instagram does
 * not bring it back. Documented on /cookies and in the privacy policy.
 */
const COOKIE = "u3d_event_seen";
const seen = (id: string) => typeof document !== "undefined" && new RegExp(`(?:^|;\\s*)${COOKIE}=${id}(?:;|$)`).test(document.cookie);
const markSeen = (id: string) => { document.cookie = `${COOKIE}=${id}; path=/; SameSite=Lax`; };

export default function EventPopup() {
  const cur = useCurrentEvent();
  const now = useNow(60_000);
  const bf = usePhase(now);
  const path = usePathname() ?? "";
  const [open, setOpen] = useState(false);
  // Not yet a day before the start: no popup (a preview link still shows it).
  const due = !!cur && now != null && (now >= cur.event.start.getTime() - POPUP_LEAD_MS || cur.forced);
  const id = due ? cur?.event.id : undefined;
  useEffect(() => {
    if (!id || (bf && bf !== "over") || seen(id) || NO_AUTO.some((p) => path.startsWith(p))) return;
    const t = setTimeout(() => { markSeen(id); setOpen(true); }, AUTO_AFTER_MS);
    return () => clearTimeout(t);
  }, [id, bf, path]);
  if (!open || !cur) return null;
  return <Popup event={cur.event} live={cur.phase === "live"} onClose={() => setOpen(false)} />;
}

function Popup({ event: e, live, onClose }: { event: ShopEvent; live: boolean; onClose: () => void }) {
  const picks = useEventPicks(e.id);
  const shots = picks.ids.map(cardFor).filter((c) => c?.image).slice(0, 3);
  useEffect(() => {
    const k = (ev: KeyboardEvent) => { if (ev.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="ev-title" className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center">
      <button type="button" aria-label="סגירה" onClick={onClose} className="absolute inset-0 bg-black/60" />
      <div
        className="relative w-full sm:max-w-md m-0 sm:m-4 rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl max-h-[85dvh] overflow-y-auto"
        style={{ background: e.colors.bg, color: e.colors.fg }}
      >
        <button type="button" onClick={onClose} aria-label="סגירה" className="absolute top-3 left-3 h-9 w-9 rounded-full grid place-items-center opacity-70 hover:opacity-100">
          <Icon name="x" size={18} />
        </button>
        <div className="text-xs font-bold opacity-80">{live ? "עכשיו באתר" : "מגיע בקרוב"}</div>
        <h2 id="ev-title" className="mt-1 text-4xl font-black" style={{ color: e.colors.accent }}>{e.name}</h2>
        <p className="mt-2 text-base opacity-90">{e.lead}</p>
        {shots.length > 0 && (
          <div className="mt-4 grid grid-cols-3 gap-2">
            {shots.map((c) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={c!.id} src={photoSrc(c!.image!)} alt={c!.name} className="aspect-square w-full rounded-xl object-cover bg-black/10" />
            ))}
          </div>
        )}
        <div className="mt-4 text-sm opacity-80">
          {live ? "נגמר בעוד " : "מתחיל בעוד "}
          <LiveCountdown to={live ? e.end : e.start} className="font-bold" />
        </div>
        <Link
          href={`/event/${e.id}`}
          onClick={onClose}
          className="mt-4 flex items-center justify-center gap-2 h-12 rounded-xl font-black"
          style={{ background: e.colors.accent, color: e.colors.onAccent }}
        >
          למוצרים ל{e.name}
          <Icon name="arrowLeft" size={16} />
        </Link>
      </div>
    </div>
  );
}
