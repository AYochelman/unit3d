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
export type EventId =
  | "hanukkah" | "xmas" | "novygod" | "tubishvat" | "valentine" | "feb23" | "march8" | "purim" | "pesach"
  | "victory" | "independence" | "backtoschool" | "roshhashana" | "halloween" | "singles";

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
  /**
   * Shown on the event page before the owner picks anything. Empty by his
   * call (1.12): an event page shows only what he approved or added.
   */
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
    seed: [],
  },
  {
    id: "xmas",
    name: "חג המולד",
    showFrom: il("2026-12-13T00:00:00"),
    start: il("2026-12-20T00:00:00"),
    end: il("2026-12-26T00:00:00"),
    line: "קישוטים ומתנות לחג",
    lead: "קישוטים לעץ, מתנות קטנות ודברים עם שם — לחג המולד.",
    colors: { bg: "#eaf6ff", fg: "#0b3d66", accent: "#2a9df4", onAccent: "#ffffff" },
    seed: [],
  },
  {
    id: "novygod",
    name: "נובי גוד",
    showFrom: il("2026-12-26T00:00:00"),
    start: il("2026-12-29T00:00:00"),
    end: il("2027-01-02T00:00:00"),
    line: "С Новым годом! מתנות לשנה החדשה",
    lead: "הלילה הכי חגיגי בשנה: קישוטים לעץ, מתנות קטנות ודברים עם שם — לנובי גוד ולשנה החדשה.",
    colors: { bg: "#10213f", fg: "#ffffff", accent: "#9fd8ff", onAccent: "#10213f" },
    seed: [],
  },
  {
    id: "tubishvat",
    name: "ט״ו בשבט",
    showFrom: il("2027-01-16T00:00:00"),
    start: il("2027-01-21T00:00:00"),
    end: il("2027-01-24T00:00:00"),
    line: "עציצים, אדניות וירוק בבית",
    lead: "חג האילנות: עציצים מודפסים, אדניות ומעמדים לצמחים — לבית ולמשרד.",
    colors: { bg: "#1f3d1c", fg: "#ffffff", accent: "#a7d65a", onAccent: "#1f3d1c" },
    seed: [],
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
    seed: [],
  },
  {
    id: "feb23",
    name: "23 בפברואר · יום מגיני המולדת",
    showFrom: il("2027-02-15T00:00:00"),
    start: il("2027-02-20T00:00:00"),
    end: il("2027-02-24T00:00:00"),
    line: "מתנה לגברים שבחיים שלך",
    lead: "יום מגיני המולדת: מתנות לגברים — לשולחן העבודה, לרכב ולמפתחות, עם שם.",
    colors: { bg: "#23301f", fg: "#ffffff", accent: "#d9a441", onAccent: "#23301f" },
    seed: [],
  },
  {
    id: "march8",
    name: "8 במרץ · יום האישה",
    showFrom: il("2027-03-01T00:00:00"),
    start: il("2027-03-05T00:00:00"),
    end: il("2027-03-09T00:00:00"),
    line: "יום האישה — פרחים שלא נובלים",
    lead: "יום האישה הבינלאומי: פרחים מודפסים, קופסאות תכשיטים ומתנות אישיות לנשים שבחיים שלך.",
    colors: { bg: "#3d1f4d", fg: "#ffffff", accent: "#f7d23e", onAccent: "#3d1f4d" },
    seed: [],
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
    seed: [],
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
    seed: [],
  },
  {
    id: "victory",
    name: "9 במאי · יום הניצחון",
    showFrom: il("2027-05-03T00:00:00"),
    start: il("2027-05-07T00:00:00"),
    end: il("2027-05-10T00:00:00"),
    line: "יום הניצחון",
    lead: "יום הניצחון: מתנות לוותיקים ולמשפחה, ופריטי זיכרון עם שם.",
    colors: { bg: "#3a0d0d", fg: "#ffffff", accent: "#f2b134", onAccent: "#3a0d0d" },
    seed: [],
  },
  {
    // ⚠️ Yom Ha'atzmaut moves when 5 Iyar is near Shabbat — confirm the date.
    id: "independence",
    name: "יום העצמאות",
    showFrom: il("2027-05-10T00:00:00"),
    start: il("2027-05-11T00:00:00"),
    end: il("2027-05-13T00:00:00"),
    line: "כחול-לבן, על השולחן ובחוץ",
    lead: "יום העצמאות: מחזיקים לדגל, פריטים כחול-לבן ומתנות למנגל.",
    colors: { bg: "#0b3f8f", fg: "#ffffff", accent: "#ffffff", onAccent: "#0b3f8f" },
    seed: [],
  },
  {
    id: "backtoschool",
    name: "חזרה לבית הספר",
    showFrom: il("2027-08-20T00:00:00"),
    start: il("2027-08-25T00:00:00"),
    end: il("2027-09-02T00:00:00"),
    line: "לקלמר, לשולחן ולתיק",
    lead: "חזרה ללימודים: מארגנים לשולחן, סימניות, מחזיקים לתיק — עם השם של הילד.",
    colors: { bg: "#13294b", fg: "#ffffff", accent: "#ffd23f", onAccent: "#13294b" },
    seed: [],
  },
  {
    id: "roshhashana",
    name: "ראש השנה",
    showFrom: il("2027-09-20T00:00:00"),
    start: il("2027-09-28T00:00:00"),
    end: il("2027-10-04T00:00:00"),
    line: "שנה טובה ומתוקה",
    lead: "ראש השנה: כלים לדבש ולתפוח, מתנות לחג לעובדים וללקוחות, ושלטים עם ברכה.",
    colors: { bg: "#4a1420", fg: "#ffffff", accent: "#f2b84b", onAccent: "#4a1420" },
    seed: [],
  },
  {
    id: "halloween",
    name: "האלווין",
    showFrom: il("2027-10-20T00:00:00"),
    start: il("2027-10-27T00:00:00"),
    end: il("2027-11-01T00:00:00"),
    line: "דלעות, רוחות וקצת אימה",
    lead: "האלווין: דלעות, רוחות, גולגולות וקישוטים מפחידים — מודפסים.",
    colors: { bg: "#140c05", fg: "#ffffff", accent: "#ff8a1f", onAccent: "#140c05" },
    seed: [],
  },
  {
    id: "singles",
    name: "11.11 · יום הרווקים",
    showFrom: il("2027-11-05T00:00:00"),
    start: il("2027-11-10T00:00:00"),
    end: il("2027-11-12T00:00:00"),
    line: "מפנקים את עצמכם",
    lead: "יום הרווקים (Double 11): היום הכי גדול בעולם לקניות — מתנה לעצמך, בלי תירוצים.",
    colors: { bg: "#8f0010", fg: "#ffffff", accent: "#ffd34d", onAccent: "#8f0010" },
    seed: [],
  },
];

export const EVENT_BY_ID = Object.fromEntries(EVENTS.map((e) => [e.id, e])) as Record<EventId, ShopEvent>;

export type EventPhase = "soon" | "live";

/** The event the strip should show now, if any. `?event=<id>` previews one. */
export function currentEvent(now: number, forced?: string | null): { event: ShopEvent; phase: EventPhase; forced?: boolean } | null {
  if (forced && forced in EVENT_BY_ID) {
    const e = EVENT_BY_ID[forced as EventId];
    return { event: e, phase: now < e.start.getTime() ? "soon" : "live", forced: true };
  }
  for (const e of EVENTS) {
    if (now >= e.showFrom.getTime() && now < e.end.getTime()) return { event: e, phase: now < e.start.getTime() ? "soon" : "live" };
  }
  return null;
}

/** Is this event on (between showFrom and end) — when its products can be ordered. */
export const eventOpen = (e: ShopEvent, now: number) => now >= e.showFrom.getTime() && now < e.end.getTime();

/**
 * Models approved for a holiday in its own queue (/admin → "אישור מודלים לחגים").
 * Each is event-only by definition: it came in for that holiday.
 */
export { EVENT_ITEMS } from "./event-items.generated";
import { EVENT_ITEMS } from "./event-items.generated";
/** Every holiday-queue product id — kept out of shelves, search, "new", the daily pick. */
/**
 * Holiday-queue models the owner ALSO approved for a regular shelf: on the
 * holiday page and on their shelves all year, never locked (owner, 18.12).
 */
export const EVENT_ALSO_ON_SHELVES: ReadonlySet<string> = new Set(["mw-3151786"]);

export const EVENT_ONLY_STATIC: ReadonlySet<string> = new Set(
  Object.values(EVENT_ITEMS).flat().filter((id) => !EVENT_ALSO_ON_SHELVES.has(id)),
);

/** The owner's picks for one event: on the event page, and which of those are event-only. */
export type EventPicks = { ids: string[]; only: string[] };
