/**
 * Holidays and shop events — the strip above the header, the popup on the
 * first visit, and a page of products for each one (owner, 30.11).
 *
 * Each event carries its own colours (Christmas is not Black Friday's black and
 * red). Products are chosen per event in /admin, from the product's own page:
 * "גם בחג" adds it to the event page and leaves it on its shelf; "רק בחג"
 * takes it off every regular shelf and lets it be ordered only while the event
 * is on. The picks live in admin-settings.json (`events`), like every other
 * owner decision; `seed` is only what an event starts with before he picks.
 *
 * Dates are Israel time. Hebrew-calendar holidays move every year: the dates
 * below are 5787 (2026-27) and need adding for the year after.
 * Black Friday keeps its own bar and popup (lib/black-friday.ts) while it is
 * live; this strip takes over the moment it ends.
 */
export type EventId = "hanukkah" | "xmas" | "valentine" | "purim" | "pesach";

export type ShopEvent = {
  id: EventId;
  name: string;
  /** The strip shows from here, counting down to `start`. */
  showFrom: Date;
  start: Date;
  end: Date;
  /** One line in the strip and the popup. */
  line: string;
  /** The event page's lead paragraph. */
  lead: string;
  colors: {
    /** Strip and popup background. */
    bg: string;
    /** Text on it. */
    fg: string;
    /** The event's name, the countdown and buttons. */
    accent: string;
    /** Text on an accent button. */
    onAccent: string;
  };
  /** Shown on the event page until the owner picks his own. */
  seed: string[];
};

const il = (iso: string) => new Date(`${iso}+02:00`);

export const EVENTS: ShopEvent[] = [
  {
    id: "hanukkah",
    name: "חנוכה",
    showFrom: il("2026-12-01T00:00:00"),
    start: il("2026-12-04T16:00:00"),
    end: il("2026-12-13T00:00:00"),
    line: "מתנות לחנוכה, מודפסות אצלנו",
    lead: "שמונה ימים, שמונה סיבות לפנק. מתנות אישיות שמודפסות אצלנו בסטודיו — עם שם, בצבעים שתבחרו.",
    colors: { bg: "#0b2a6f", fg: "#ffffff", accent: "#f5c542", onAccent: "#0b2a6f" },
    seed: ["home-door-sign-custom", "mystery-box", "biz-card-stand"],
  },
  {
    id: "xmas",
    name: "חג המולד והשנה החדשה",
    showFrom: il("2026-12-13T00:00:00"),
    start: il("2026-12-20T00:00:00"),
    end: il("2027-01-02T00:00:00"),
    line: "מתנות לחג ולשנה החדשה",
    lead: "קישוטים, מתנות קטנות ודברים עם שם — לחג המולד ולשנה החדשה.",
    colors: { bg: "#eaf6ff", fg: "#0b3d66", accent: "#2a9df4", onAccent: "#ffffff" },
    seed: ["home-door-sign-custom", "mystery-box"],
  },
  {
    id: "valentine",
    name: "ולנטיין",
    showFrom: il("2027-02-01T00:00:00"),
    start: il("2027-02-07T00:00:00"),
    end: il("2027-02-15T00:00:00"),
    line: "מתנה עם השם שלה. או שלו",
    lead: "משהו קטן, אישי ומודפס במיוחד — עם שם, תאריך או מילה שרק שניכם מבינים.",
    colors: { bg: "#3a0a1f", fg: "#ffffff", accent: "#ff4d7d", onAccent: "#ffffff" },
    seed: ["pet-heart", "home-door-sign-custom"],
  },
  {
    id: "purim",
    name: "פורים",
    showFrom: il("2027-03-10T00:00:00"),
    start: il("2027-03-18T00:00:00"),
    end: il("2027-03-25T00:00:00"),
    line: "למשלוחי המנות ולתחפושת",
    lead: "פידג'טים, צעצועים ותוספות לתחפושת — ומשהו קטן לשים במשלוח המנות.",
    colors: { bg: "#3b0a57", fg: "#ffffff", accent: "#ffcc00", onAccent: "#3b0a57" },
    seed: ["mystery-box"],
  },
  {
    id: "pesach",
    name: "פסח",
    showFrom: il("2027-04-08T00:00:00"),
    start: il("2027-04-15T00:00:00"),
    end: il("2027-04-30T00:00:00"),
    line: "לשולחן הסדר ולחופש",
    lead: "לשולחן החג, למתנה למארחים, ולילדים בחופש.",
    colors: { bg: "#0f3d2e", fg: "#ffffff", accent: "#e8d27a", onAccent: "#0f3d2e" },
    seed: ["mystery-box"],
  },
];

export const EVENT_BY_ID = Object.fromEntries(EVENTS.map((e) => [e.id, e])) as Record<EventId, ShopEvent>;

export type EventPhase = "soon" | "live";

/** The event the strip should show now, if any. `?event=<id>` previews one. */
export function currentEvent(now: number, forced?: string | null): { event: ShopEvent; phase: EventPhase } | null {
  if (forced && forced in EVENT_BY_ID) {
    const e = EVENT_BY_ID[forced as EventId];
    return { event: e, phase: now < e.start.getTime() ? "soon" : "live" };
  }
  for (const e of EVENTS) {
    if (now >= e.showFrom.getTime() && now < e.end.getTime()) return { event: e, phase: now < e.start.getTime() ? "soon" : "live" };
  }
  return null;
}

/** Is this event on (between showFrom and end) — when its products can be ordered. */
export const eventOpen = (e: ShopEvent, now: number) => now >= e.showFrom.getTime() && now < e.end.getTime();

/** The owner's picks for one event: on the event page, and which of those are event-only. */
export type EventPicks = { ids: string[]; only: string[] };
