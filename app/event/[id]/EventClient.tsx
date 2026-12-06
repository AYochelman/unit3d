"use client";
import Link from "next/link";
import ProductGrid from "@/components/ProductGrid";
import Icon from "@/components/ui/Icon";
import { LiveCountdown, useNow } from "@/components/bf/BlackFridayBar";
import { EVENT_BY_ID, eventOpen, type EventId } from "@/lib/events";
import { cardFor } from "@/lib/trending";
import { eventForced, useEventPicks } from "@/lib/use-events";
import { useAdminStore } from "@/lib/admin-store";

const fmt = (d: Date) => d.toLocaleDateString("he-IL", { timeZone: "Asia/Jerusalem", day: "numeric", month: "numeric" });

/**
 * One holiday's products, in its colours — where the event strip leads.
 * Event-only products are shown here (and only here); outside the event's
 * dates the page still opens, and says when it comes back.
 */
export default function EventClient({ id }: { id: EventId }) {
  const e = EVENT_BY_ID[id];
  const picks = useEventPicks(id);
  const now = useNow(60_000);
  const admin = useAdminStore((s) => s.unlocked);
  if (!e) return null;
  const open = now == null || eventForced() === id || eventOpen(e, now);
  const live = now != null && now >= e.start.getTime() && now < e.end.getTime();
  const cards = picks.ids.map(cardFor).filter((c): c is NonNullable<typeof c> => !!c);

  return (
    <div>
      <section className="border-b" style={{ background: e.colors.bg, color: e.colors.fg, borderColor: `${e.colors.accent}55` }}>
        <div className="max-w-7xl mx-auto px-6 md:px-10 py-12 md:py-16">
          <h1 className="text-5xl md:text-7xl font-semibold" style={{ color: e.colors.accent }}>{e.name}</h1>
          <p className="mt-3 text-lg md:text-xl max-w-2xl opacity-90">{e.lead}</p>
          <div className="mt-4 text-sm opacity-80">
            {!open
              ? <>המוצרים לחג יחזרו ב-<bdi dir="ltr">{fmt(e.showFrom)}</bdi>.</>
              : live ? <>נגמר בעוד <LiveCountdown to={e.end} className="font-bold" /></> : <>מתחיל בעוד <LiveCountdown to={e.start} className="font-bold" /></>}
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-6 md:px-10 py-10">
        {admin && (
          <p className="mb-4 text-xs text-ink-400">
            מנהל: מוסיפים מוצר לכאן מהעמוד שלו, בכפתורי &quot;{e.name}&quot; — &quot;גם בחג&quot; משאיר אותו במדף שלו, &quot;רק בחג&quot; מוריד אותו מכל המדפים הרגילים.
          </p>
        )}
        {cards.length ? (
          <ProductGrid cards={cards} showEventOnly />
        ) : (
          <p className="text-ink-400">המוצרים לחג בדרך.</p>
        )}
        <Link
          href="/configurator"
          className="mt-8 flex items-center justify-between gap-4 rounded-2xl border border-ink-800 bg-ink-900 p-5 hover:border-flame/60 transition-colors"
        >
          <span>
            <b className="block">מתנה עם שם לחג</b>
            <span className="text-sm text-ink-400">מחזיק, תג או שלט — עם השם, הברכה או הלוגו שלכם.</span>
          </span>
          <Icon name="arrowLeft" size={18} className="text-flame" />
        </Link>
      </div>
    </div>
  );
}
