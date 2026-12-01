"use client";
import { useAdminStore } from "@/lib/admin-store";
import { EVENTS } from "@/lib/events";
import { cn } from "@/lib/cn";

/**
 * On a product's page, for the owner only: put it on a holiday's page.
 * "גם בחג" keeps it on its shelf too; "רק בחג" takes it off every regular
 * shelf and lets it be ordered only while that event is on. Like the shelf
 * mover, it shows at once in this browser and reaches everyone with the save
 * button in /admin.
 */
export default function EventPicker({ productId }: { productId: string }) {
  const unlocked = useAdminStore((s) => s.unlocked);
  const events = useAdminStore((s) => s.events);
  const setEventPick = useAdminStore((s) => s.setEventPick);
  if (!unlocked) return null;
  return (
    <div className="rounded-xl border border-ink-700 bg-ink-900 p-3 space-y-2">
      <div className="text-xs font-bold text-ink-300">מנהל · חגים ואירועים</div>
      {EVENTS.map((e) => {
        const picks = events[e.id];
        const mode = picks?.only.includes(productId) ? "only" : picks?.ids.includes(productId) ? "also" : "off";
        return (
          <div key={e.id} className="flex items-center gap-2 text-xs">
            <span className="w-40 shrink-0 font-semibold" style={{ color: e.colors.accent === "#2a9df4" ? e.colors.accent : undefined }}>{e.name}</span>
            {(["off", "also", "only"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setEventPick(e.id, productId, m)}
                className={cn("px-2.5 h-7 rounded-lg border", mode === m ? "border-flame bg-flame/15 text-ink-50" : "border-ink-700 text-ink-400 hover:border-ink-500")}
              >
                {m === "off" ? "לא" : m === "also" ? "גם בחג" : "רק בחג"}
              </button>
            ))}
          </div>
        );
      })}
      <p className="text-[11px] text-ink-500">שינוי נראה מיד בדפדפן הזה. כדי שכולם יראו — שמירה לאתר בלשונית גיבוי.</p>
    </div>
  );
}
