"use client";
import { useMemo } from "react";
import { useAdminStore } from "./admin-store";
import { useNow } from "@/components/bf/BlackFridayBar";
import { EVENTS, EVENT_BY_ID, EVENT_ALSO_ON_SHELVES, EVENT_ITEMS, EVENT_ONLY_STATIC, currentEvent, eventOpen, type EventId, type EventPicks, type ShopEvent } from "./events";

/** `?event=<id>` previews an event's strip and popup outside its dates. */
let forced: string | null | undefined;
export const eventForced = (): string | null => {
  if (typeof window === "undefined") return null;
  if (forced === undefined) forced = new URLSearchParams(window.location.search).get("event");
  return forced;
};

/** The event on now (or coming up), checked once a minute; null before mount. */
export function useCurrentEvent() {
  const now = useNow(60_000);
  return now == null ? null : currentEvent(now, eventForced());
}

/** The owner's picks for an event, or its seed until he has picked. */
export function useEventPicks(id: EventId): EventPicks {
  const saved = useAdminStore((s) => s.events[id]);
  return useMemo(() => {
    const base = saved ?? { ids: EVENT_BY_ID[id].seed, only: [] };
    const queued = EVENT_ITEMS[id] ?? [];
    // Holiday-queue models first: they were chosen for exactly this.
    const onlyQueued = queued.filter((q) => !EVENT_ALSO_ON_SHELVES.has(q));
    return { ids: [...new Set([...queued, ...base.ids])], only: [...new Set([...onlyQueued, ...base.only])] };
  }, [saved, id]);
}

/** Every product id that is event-only somewhere — kept off the regular shelves. */
export function useEventOnlyIds(): Set<string> {
  const events = useAdminStore((s) => s.events);
  return useMemo(() => new Set([...EVENT_ONLY_STATIC, ...Object.values(events).flatMap((p) => p.only)]), [events]);
}

/**
 * The event an event-only product belongs to, when that event is not on —
 * the product page then explains instead of selling. Null when it can be bought.
 */
export function useEventLock(id: string): ShopEvent | null {
  const events = useAdminStore((s) => s.events);
  const now = useNow(60_000);
  if (now == null) return null;
  const f = eventForced();
  for (const e of EVENTS) {
    const queued = (EVENT_ITEMS[e.id] ?? []).includes(id) && !EVENT_ALSO_ON_SHELVES.has(id);
    if (!events[e.id]?.only.includes(id) && !queued) continue;
    if (f === e.id || eventOpen(e, now)) return null;
    return e;
  }
  return null;
}
