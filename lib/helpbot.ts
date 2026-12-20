import { FAQS } from "./faqs";
import { CONTACT } from "./contact";
import { allProducts, catalogueSize, findProducts, findShelf, fold as foldHe, shelfCount, SHELF_ROUTE, type Found } from "./helpbot-catalog";
// Re-exported so the one lazy chunk carries both the answers and the index —
// the search needs the catalogue, the bot needs both, and neither should cost
// a second round trip. See lib/helpbot-lazy.ts.
export * as catalog from "./helpbot-catalog";
import type { ImportedShelf } from "./imported";
import { BF, GIFT } from "./promos";
import { TRENDING } from "./trending";

/** "27.11" in Israel time, whatever zone the build machine runs in. */
const ilDay = (d: Date) => d.toLocaleDateString("he-IL", { timeZone: "Asia/Jerusalem", day: "numeric", month: "numeric" });

// A small, honest help bot: it matches what you typed against a list of
// intents and answers from the same facts the site states elsewhere. There is
// no model and no server call — so it never invents a price or a delivery
// date. Anything it does not recognise is handed to a human (WhatsApp / the
// contact form) rather than guessed at.

export type BotLink = { label: string; href: string };

/**
 * The cheapest price on the shop today for a kind of product.
 *
 * These "from ₪…" figures used to be typed into the answer and drifted the
 * moment a spool price changed (pets read ₪30 while the cheapest tag cost
 * ₪25). They are now the actual minimum of the catalogue the shelves show.
 */
function fromPrice(pick: (f: Found) => boolean): number | null {
  const prices = allProducts().filter(pick).map((f) => f.price).filter((p) => p > 0);
  return prices.length ? Math.min(...prices) : null;
}
const FROM = {
  pets: fromPrice((f) => f.shelf === "pets"),
  keychains: fromPrice((f) => f.name.includes("מחזיק מפתחות")),
  fidgets: fromPrice((f) => f.shelf === "fidget" || f.shelf === "flexi"),
  statues: fromPrice((f) => f.shelf === "statues"),
};
const priceFrom = (label: string, p: number | null) => (p ? `${label} מ-₪${p}` : null);
const FROM_LINE = [
  priceFrom("תגים לחיות", FROM.pets),
  priceFrom("מחזיקי מפתחות", FROM.keychains),
  priceFrom("פידג'טים", FROM.fidgets),
  priceFrom("פסלים", FROM.statues),
].filter(Boolean).join(", ");

export type BotAnswer = {
  id: string;
  /** Words that route a question here. Matching is substring, case-folded. */
  keys: string[];
  /**
   * Question wrappers ("כמה עולה", "כמה זמן") that only route here when the
   * sentence names no other topic — otherwise "כמה עולה משלוח" would answer
   * about prices instead of about shipping.
   */
  frames?: string[];
  /** Chip shown in the suggestion row (omit to keep the intent hidden). */
  chip?: string;
  text: string;
  links?: BotLink[];
  /** Follow-up chips offered after this answer. */
  next?: string[];
};

export const BOT_GREETING =
  `היי! אני העוזר של Unit 3D. אני מכיר את כל ${catalogueSize()} הדגמים בחנות — אפשר לשאול אותי על מוצר מסוים ("יש לכם דרקון?"), על מחיר, זמן הדפסה, חומרים או משלוחים.`;

export const BOT_ANSWERS: BotAnswer[] = [
  {
    id: "price",
    chip: "כמה זה עולה?",
    keys: ["מחיר", "עלות", "תקציב", "יקר", "זול", "מחירון", "price"],
    frames: ["כמה עולה", "כמה זה", "כמה יעלה"],
    text:
      `המחיר מורכב מחומר + זמן הדפסה + עיבוד אחרי ההדפסה. למוצרי הקטלוג יש מחיר קבוע שמופיע על הכרטיס${FROM_LINE ? `: ${FROM_LINE}` : ""}. להזמנה מיוחדת אנחנו שולחים הצעת מחיר תוך 24 שעות.`,
    links: [
      { label: "טרנדי כרגע", href: "/trendy" },
      { label: "בקשת הצעת מחיר", href: "/contact" },
    ],
    next: ["shipping", "discount", "materials"],
  },
  {
    id: "time",
    chip: "כמה זמן זה לוקח?",
    keys: ["מתי יגיע", "זמן הדפסה", "מהר", "כמה ימים", "זמן אספקה", "כמה זמן", "תוך כמה", "מגיע"],
    frames: ["כמה זמן", "תוך כמה", "מתי"],
    text:
      "רוב ההזמנות יוצאות תוך 3-5 ימי עסקים מרגע שאישרנו את העיצוב. מחזיק מפתחות פשוט לרוב תוך 48 שעות. פסלים גדולים והזמנות בכמות יכולים לקחת 7-10 ימים. אם יש לך תאריך יעד — תגיד לנו אותו מראש ונגיד לך כן או לא.",
    links: [{ label: "מעקב הזמנה", href: "/tracking" }],
    next: ["shipping", "rush"],
  },
  {
    id: "shipping",
    chip: "משלוחים",
    keys: ["משלוח", "שילוח", "דואר", "שליח"],
    text:
      "דואר רשום ₪25 (3-5 ימי עסקים) לפריט עד 5 ס\"מ עובי, פריט גדול יותר כחבילה ב-₪39, או איסוף עצמי מגבעתיים בחינם. מעל ₪200 המשלוח בדואר או בחבילה חינם. שליח עד הבית ₪35 (גם מעל ₪200) — רק להוד השרון, הרצליה, גבעתיים, תל אביב ורמת גן, והמועד מתואם בוואטסאפ. כל המחירים כוללים מע״מ.",
    next: ["time", "payment"],
  },
  {
    id: "materials",
    chip: "באיזה חומרים?",
    keys: ["חומר", "פילמנט", "pla", "petg", "tpu", "abs", "רזין", "resin", "משי", "silk", "מאט"],  // tpu stays a KEY so someone who asks for it gets the honest answer
    text:
      "PLA ו-PLA+ לחפצים יומיומיים, PLA מאט לגימור נקי בלי שכבות, PLA משי לברק מתכתי, PETG לכל מה שיושב בשמש או במים (תגים לחיות, חלקי רכב), ו-ABS לחלקים הנדסיים. TPU גמיש לחלקים רכים, אבל ממנו נשאר לנו כרגע רק שחור. אם תגיד לנו איפה החפץ הולך לחיות — נבחר במקומך.",
    next: ["colors", "price"],
  },
  {
    id: "colors",
    chip: "צבעים ו-AMS",
    keys: ["צבע", "צבעים", "ams", "רב צבעי", "דו צבעי", "שני צבעים"],
    text:
      "אנחנו מדפיסים עם AMS, כלומר עד 4 צבעים באותה הדפסה בלי להדביק כלום. תוספת של ₪15 לשני צבעים, ₪25 לשלושה, ₪35 לארבעה. בכל עמוד מוצר אפשר לבחור צבע ולראות איך זה נראה.",
    links: [{ label: "מעצב אישי", href: "/configurator" }],
    next: ["materials", "designer"],
  },
  {
    id: "file",
    chip: "יש לי קובץ משלי",
    keys: ["קובץ", "stl", "obj", "3mf", "מודל שלי", "להעלות", "העלאה", "שרטוט"],
    text:
      "אפשר להעלות STL / OBJ / 3MF עד 50MB בעמוד ההעלאה, או פשוט לשלוח בוואטסאפ. אנחנו בודקים את הקובץ, אומרים לך אם צריך תיקון, ומחזירים מחיר וזמן הדפסה.",
    links: [{ label: "העלאת קובץ", href: "/upload" }],
    next: ["price", "time"],
  },
  {
    id: "designer",
    chip: "לעצב משהו בעצמי",
    keys: ["לעצב", "מעצב", "עיצוב אישי", "טקסט", "פונט", "לחרוט", "חריטה", "שם על", "עם השם של", "עם שם", "עם השם"],
    text:
      "במעצב האישי בוחרים מוצר (מחזיק מפתחות, קייס לטלפון, קייס למצית, תג למזוודה, שלט שם, תחתית, סימנייה ועוד), ואז מוסיפים טקסט בעברית או באנגלית, צורות וצבעים — כמו בפאוור פוינט. מה שאתה מצייר זה מה שיודפס.",
    links: [{ label: "פתח את המעצב", href: "/configurator" }],
    next: ["colors", "price"],
  },
  {
    id: "units",
    chip: "סמלי יחידות",
    keys: ["סמל", "יחידה", "צהל", "צה\"ל", "גולני", "צנחנים", "חטיבה", "טקס", "השבעה", "חייל"],
    text:
      "יש קטלוג סמלי יחידות למחזיקי מפתחות, פסלי שולחן ומתנות לטקסים. אם היחידה שלך לא ברשימה — שלח לנו תמונה של הסמל ונבנה אותו.",
    links: [{ label: "קטלוג הסמלים", href: "/catalog" }],
    next: ["price", "time"],
  },
  {
    id: "pets",
    chip: "תגים לחיות",
    keys: ["כלב", "חתול", "חיה", "תג", "קולר", "לוקה"],
    text:
      "תגי שם ב-PETG שעמיד במים ובשמש: עצם, עגול, לב, דג לחתול, כף רגל ותג QR. שם מלפנים, טלפון מאחור. תג לחתול שוקל 4 גרם בלבד.",
    links: [{ label: "לתגים", href: "/pets" }],
    next: ["materials", "time"],
  },
  {
    id: "fidgets",
    chip: "פידג'טים ופלקסי",
    keys: ["פידגט", "פידג'ט", "פלקסי", "flexi", "דרקון", "ספינר", "קוביה", "מפרקי"],
    text:
      "שני מדפים: פלקסי — יצורים מפרקיים (דרקונים, נחשים, תמנונים) שיוצאים מהמדפסת כשהם כבר זזים, בלי דבק והרכבה. ופידג'טים — ספינרים, קוביות אינסוף, סליידרים וכפתורים. אפשר לסנן ביניהם בראש העמוד.",
    links: [{ label: "לפידג'טים", href: "/fidgets" }],
    next: ["price", "colors"],
  },
  {
    id: "statues",
    chip: "פסלים",
    keys: ["פסל", "פסלים", "בוסט", "אגרטל", "גביע", "מנורה", "ירח", "שחמט", "לואו פולי"],
    text:
      "עמודת הפסלים היא פריטי תצוגה בהדפסה איטית ובשכבה של 0.12mm: בוסט דיוקן, דרקון, חיות לואו-פולי, סט שחמט, גביע מותאם, אגרטל ספירלה ומנורת ירח. אלה הדפסות של 5 עד 22 שעות, ולכן הן בתור ולא נשלחות למחרת.",
    links: [{ label: "לפסלים", href: "/statues" }],
    next: ["time", "price"],
  },
  {
    id: "b2b",
    chip: "הזמנה לעסק",
    keys: ["עסק", "חברה", "לוגו", "עובדים", "כמות", "חשבונית", "b2b", "מוסד", "כנס", "עם לוגו", "ממותג", "יחידות עם", "כרטיס ביקור"],
    text:
      "לעסקים אנחנו עושים מ-10 יחידות ומעלה, עם הלוגו שלכם, אריזה אישית וחשבונית מס. מעל 5 יחידות יש 10% הנחת כמות אוטומטית.",
    links: [{ label: "עמוד עסקים", href: "/b2b" }],
    next: ["price", "shipping"],
  },
  {
    id: "location",
    chip: "איפה אתם?",
    keys: ["איפה אתם", "נמצאים", "כתובת", "איסוף", "לאסוף", "איסוף עצמי", "שעות", "פתוחים", "פתוח", "גבעתיים", "להגיע אליכם", "חנות פיזית"],
    text:
      "אנחנו סטודיו להדפסה בסירקין 20, גבעתיים. אין חנות פתוחה עם שעות קבועות — איסוף עצמי הוא בחינם ובתיאום מראש בוואטסאפ, כשההזמנה מוכנה. אפשר לכתוב לנו בכל שעה, ונחזור הכי מהר שאפשר.",
    links: [{ label: "וואטסאפ", href: CONTACT.whatsapp }],
    next: ["shipping", "time"],
  },
  {
    id: "blackfriday",
    chip: "בלאק פריידי",
    keys: ["בלאק פריידי", "בלק פריידי", "black friday", "בלאק", "סייבר מאנדיי", "cyber monday", "מבצע", "מבצעים"],
    text:
      `בלאק פריידי אצלנו: ${ilDay(BF.start)}-${ilDay(new Date(BF.end.getTime() - 1))}. קונים ${BF.need} פידג'טים — והשלישי עלינו (בשווי עד ₪${BF.freeMax}). קופסת המסתורין מקבלת פריט נוסף מתנה, ${BF.mysteryItems + 1} במקום ${BF.mysteryItems}. וכל השנה: בקנייה מעל ₪${GIFT.threshold} — ${GIFT.title} מתנה מאיתנו.`,
    links: [{ label: "לפידג'טים", href: "/fidgets" }],
    next: ["fidgets", "gift"],
  },
  {
    id: "gift",
    chip: "רעיון למתנה",
    keys: ["מתנה", "מתנות", "יום הולדת", "יומולדת", "להפתיע", "הפתעה", "יום נישואין", "לחבר", "לחברה", "לאבא", "לאמא", "לילד", "משתחרר", "לשחרור", "שחרור"],
    text: "",
    next: ["designer", "price"],
  },
  {
    id: "popular",
    chip: "מה הכי נמכר?",
    keys: ["הכי נמכר", "נמכרים", "הכי פופולרי", "פופולרי", "להיטים", "להיט", "מה מומלץ", "מה כדאי", "הכי שווה", "הכי אוהבים", "רבי מכר"],
    text: "",
    next: ["gift", "price"],
  },
  {
    id: "size",
    keys: ["בגדול", "כמה גדול", "גודל מקסימלי", "מטר", "ענק", "גדול במיוחד", "מידות", "באיזה גודל"],
    text:
      "את רוב המוצרים אפשר להזמין בכמה גדלים, והגודל מופיע בעמוד המוצר. לפריט גדול במיוחד או במידה מסוימת — שלחו לנו בוואטסאפ את המידות שאתם צריכים, ונגיד אם זה יוצא בחלק אחד או בכמה חלקים, ובכמה.",
    links: [{ label: "וואטסאפ", href: CONTACT.whatsapp }],
    next: ["file", "price"],
  },
  {
    id: "discount",
    keys: ["הנחה", "כמות", "זול יותר", "קופון", "הנחה לחיילים", "הנחה לסטודנטים", "קוד הנחה"],
    text:
      "מ-5 יחידות של אותו פריט יש 10% הנחה אוטומטית בסל. להזמנות עסקיות גדולות אפשר לדבר על מחיר נפרד.",
    next: ["b2b", "price"],
  },
  {
    id: "warranty",
    chip: "אחריות",
    keys: ["אחריות", "נשבר", "פגם", "החזר", "להחזיר", "מחזיר", "החזרה", "תקול", "שבור", "לא עובד"],
    text:
      "הגיע פגום, שבור בדרך או לא מה שהזמנת? צלם ושלח לנו בוואטסאפ תוך 14 יום — נדפיס מחדש על חשבוננו או נחזיר את מלוא התשלום. מוצר שהגיע תקין ונשבר אחר כך אינו מכוסה.",
    next: ["cancel", "contact"],
  },
  {
    id: "cancel",
    // The phrases are deliberate: "לבטל הזמנה" has to outweigh the plain
    // "הזמנה" that routes to the how-to-order answer.
    keys: ["לבטל", "ביטול", "התחרטתי", "לא רוצה יותר", "לבטל הזמנה", "לבטל את ההזמנה", "ביטול הזמנה"],
    text:
      "אפשר לבטל עד שההדפסה מתחילה (בדרך כלל 24-48 שעות אחרי אישור העיצוב). אחרי שהמדפסת רצה — ביטול עם החזר חלקי.",
    next: ["warranty", "contact"],
  },
  {
    id: "payment",
    keys: ["תשלום", "לשלם", "משלמים", "משלם", "תשלומים", "אשראי", "ביט", "פייבוקס", "העברה", "חשבונית"],
    text:
      "התשלום נסגר מולנו אחרי שמאשרים את ההזמנה — ביט, פייבוקס או העברה בנקאית (אשראי עדיין לא). באתר עצמו לא נשמרים פרטי תשלום.",
    next: ["shipping", "contact"],
  },
  {
    id: "rush",
    keys: ["דחוף", "מחר", "היום", "אקספרס"],
    text:
      "יש דברים שאפשר לדחוף. תכתוב לנו בוואטסאפ מה ומתי, ונגיד לך ישר אם זה מציאותי — בלי להבטיח תאריך שלא נעמוד בו.",
    links: [{ label: "וואטסאפ", href: CONTACT.whatsapp }],
    next: ["time", "contact"],
  },
  {
    id: "order",
    chip: "איך מזמינים?",
    keys: ["להזמין", "מזמינים", "מזמין", "הזמנה", "סל", "עגלה", "לקנות", "רכישה", "איך קונים"],
    text:
      "בוחרים מוצר, מגדירים צבע/חומר/טקסט, ומוסיפים לסל. בסל אפשר לשנות כמות ולמחוק. בסוף שולחים את הסל דרך טופס יצירת הקשר, ואנחנו חוזרים אליך לאישור סופי ותשלום.",
    links: [{ label: "לסל / יצירת קשר", href: "/contact" }],
    next: ["payment", "shipping"],
  },
  {
    id: "track",
    keys: ["מעקב", "איפה ההזמנה", "סטטוס", "מספר הזמנה", "לא הגיע", "לא קיבלתי", "עוד לא הגיע", "הזמנתי לפני"],
    text: "בעמוד מעקב ההזמנה אפשר לראות באיזה שלב אתה. אם אין שם עדכון — תכתוב לנו בוואטסאפ ונבדוק ידנית.",
    links: [{ label: "מעקב הזמנה", href: "/tracking" }],
    next: ["time", "contact"],
  },
  {
    id: "contact",
    chip: "לדבר עם בן אדם",
    keys: ["בן אדם", "לדבר", "מספר טלפון", "הטלפון שלכם", "טלפון שלכם", "להתקשר", "וואטסאפ", "whatsapp", "נציג", "ארז"],
    text: "בשמחה. הכי מהר זה וואטסאפ, ואפשר גם דרך טופס יצירת הקשר.",
    links: [
      { label: "וואטסאפ", href: CONTACT.whatsapp },
      { label: "טופס יצירת קשר", href: "/contact" },
    ],
  },
];

const BOT_BY_ID: Record<string, BotAnswer> = Object.fromEntries(BOT_ANSWERS.map((a) => [a.id, a]));

export const getAnswer = (id: string): BotAnswer | undefined => BOT_BY_ID[id];

/** Chips shown when the conversation starts. */
export const BOT_STARTERS = ["price", "time", "materials", "designer", "fidgets", "statues", "contact"];

// One folding for the whole bot: final letters normalised, niqqud and
// punctuation dropped. "דרקונים" and "דרקון" have to be able to meet.
const fold = foldHe;

const ils = (n: number) => `\u20aa${Math.round(n)}`;

/** Openings, already folded (final letters normalised) as `fold` leaves them. */
const GREETINGS = [
  "היי", "הי", "שלומ", "אהלנ", "מה נשמע", "מה קורה", "בוקר טוב", "צהריימ טוב", "ערב טוב",
  "hi", "hello", "hey", "yo",
];

/** An answer built from the catalogue, in the shape the bot already speaks. */
function productAnswer(found: Found[], asked: string): BotAnswer {
  const one = found[0];
  const priced = found.map((f) => `${f.name} — ${ils(f.price)}`).join(" · ");
  const text =
    found.length === 1
      ? `כן — ${one.name}, ${ils(one.price)}, על מדף ${one.shelfLabel}. זמן הדפסה בערך ${one.hours < 1 ? "פחות משעה" : `${Math.round(one.hours)} שעות`}. אפשר לבחור צבע וחומר בעמוד המוצר.`
      : `יש כמה שמתאימים: ${priced}. כולם על האתר עם צבע, חומר וזמן הדפסה.`;
  return {
    id: `catalog-${fold(asked).slice(0, 24)}`,
    keys: [],
    text,
    links: [
      ...found.map((f) => ({ label: f.name, href: f.href })),
      { label: `כל ה${one.shelfLabel}`, href: SHELF_ROUTE[one.shelf] },
    ].slice(0, 4),
    next: ["price", "time", "materials"],
  };
}

/**
 * A shelf was named rather than a product: say what is on it — and name a few,
 * because "יש 27 דגמים" is a fact and "יש 27, למשל אלה" is an answer.
 */
function shelfAnswer(shelf: { shelf: ImportedShelf; label: string }, examples: Found[] = []): BotAnswer {
  const n = shelfCount(shelf.shelf);
  const onShelf = examples.filter((f) => f.shelf === shelf.shelf).slice(0, 3);
  const sample = onShelf.length
    ? ` למשל: ${onShelf.map((f) => `${f.name} — ${ils(f.price)}`).join(" · ")}.`
    : "";
  return {
    id: `shelf-${shelf.shelf}`,
    keys: [],
    text: `יש ${n} דגמים על מדף ${shelf.label}.${sample} כל אחד עם מחיר, חומר וזמן הדפסה — ואפשר לשנות צבע לפני ההזמנה.`,
    links: [
      { label: `פתח ${shelf.label}`, href: SHELF_ROUTE[shelf.shelf] },
      ...onShelf.map((f) => ({ label: f.name, href: f.href })),
    ].slice(0, 4),
    next: ["price", "materials", "shipping"],
  };
}

/**
 * Gifts: the things people actually give — personal ones first, because a
 * name on it is what turns an object into a present. Prices come from the
 * same catalogue the shelves price from.
 */
/** "מה הכי נמכר" — the trending shelf's own picks, in its order, at today's price. */
function popularAnswer(): BotAnswer {
  const all = allProducts();
  const picks = TRENDING.map((t) => all.find((f) => f.id === t.id || f.id === `cfg-${t.id}`))
    .filter((f): f is Found => !!f && f.price > 0)
    .slice(0, 4);
  return {
    id: "popular",
    keys: [],
    text: `הכי מבוקשים אצלנו עכשיו: ${picks.map((f) => `${f.name} — ${ils(f.price)}`).join(" · ")}. כל השאר במדף הטרנדי.`,
    links: [...picks.slice(0, 3).map((f) => ({ label: f.name, href: f.href })), { label: "טרנדי כרגע", href: "/trendy" }],
    next: ["gift", "shipping"],
  };
}

const GIFT_IDS = ["cfg-name_keychain", "home-door-sign-custom", "mystery-box", "cfg-keychain"];
function giftAnswer(): BotAnswer {
  const all = allProducts();
  const picks = GIFT_IDS.map((id) => all.find((f) => f.id === id)).filter((f): f is Found => !!f && f.price > 0);
  const list = picks.map((f) => `${f.name} — ${ils(f.price)}`).join(" · ");
  return {
    id: "gift",
    keys: [],
    text:
      `מתנה עם שם עליה תמיד עובדת: ${list}. לחיילים — סמל היחידה שלו, ולילדים — פידג'ט או דרקון גמיש. בקנייה מעל ₪${GIFT.threshold} מצרפים ${GIFT.title} מאיתנו. ספר לי למי ובאיזה תקציב ("עד 50 שקל") ואמצא משהו מדויק.`,
    links: picks.slice(0, 3).map((f) => ({ label: f.name, href: f.href })),
    next: ["designer", "units"],
  };
}

/**
 * "משהו עד 30 שקל" — a budget, not a product name. The number used to be
 * searched as a word and matched a cigarette case for 20 cigarettes.
 */
function budgetAnswer(input: string): BotAnswer | null {
  const m = input.match(/(?:עד|מתחת ל-?|פחות מ-?|ב-?|תקציב(?: של)?)\s*(?:₪\s*)?(\d{1,4})\s*(?:₪|ש"ח|שח|שקל|שקלים|nis)?/i);
  if (!m) return null;
  const cap = Number(m[1]);
  if (!cap || !/(שקל|₪|ש"ח|שח|תקציב|עד|מתחת|פחות)/.test(input)) return null;
  // Narrow by the rest of the sentence when it names something ("מתנה לכלב עד 40").
  const rest = input.replace(m[0], " ");
  const named = findProducts(rest, 40).filter((f) => f.price > 0 && f.price <= cap);
  const pool = named.length
    ? named
    : allProducts()
        .filter((f) => f.price > 0 && f.price <= cap && !f.id.startsWith("mw-"))
        .sort((a, b) => b.price - a.price);
  if (!pool.length) {
    const cheapest = Math.min(...allProducts().map((f) => f.price).filter((p) => p > 0));
    return { id: "budget", keys: [], text: `עד ₪${cap} אין לנו כרגע מוצר מוכן — הזול ביותר בחנות מתחיל ב-₪${cheapest}. אפשר לכתוב לנו ונראה מה אפשר לעשות.`, links: [{ label: "וואטסאפ", href: CONTACT.whatsapp }] };
  }
  // A spread rather than five of the same: one per shelf first.
  const seen = new Set<string>();
  const picks: Found[] = [];
  for (const f of pool) if (!seen.has(f.shelfLabel) && picks.length < 4) { seen.add(f.shelfLabel); picks.push(f); }
  for (const f of pool) if (picks.length < 4 && !picks.includes(f)) picks.push(f);
  return {
    id: "budget",
    keys: [],
    text: `עד ₪${cap} יש לנו למשל: ${picks.map((f) => `${f.name} — ${ils(f.price)}`).join(" · ")}.`,
    links: picks.slice(0, 3).map((f) => ({ label: f.name, href: f.href })),
    next: ["gift", "shipping"],
  };
}

/**
 * Route free text to an intent: the answer whose keywords match the most
 * characters wins, so "כמה זמן לוקח משלוח" prefers the shipping answer over a
 * bare "כמה" match. Returns null when nothing is close enough — the caller
 * then falls back to a human.
 */
export function matchAnswer(input: string): BotAnswer | null {
  const q = fold(input);
  if (!q) return null;

  // A greeting is not a question, and handing "היי" to a human is a strange
  // way to say hello back. Only a short sentence counts — "היי, יש לכם דרקון?"
  // is a question with a greeting attached to it.
  if (q.split(" ").length <= 3 && GREETINGS.some((g) => q.startsWith(g))) {
    return { id: "hello", keys: [], text: BOT_GREETING, next: BOT_STARTERS.slice(0, 4) };
  }

  const best = (pick: (a: BotAnswer) => string[]) => {
    let winner: BotAnswer | null = null;
    let score = 0;
    for (const a of BOT_ANSWERS) {
      let s = 0;
      for (const k of pick(a)) {
        const key = fold(k);
        if (key && q.includes(key)) s = Math.max(s, key.length);
      }
      if (s > score) {
        score = s;
        winner = a;
      }
    }
    return winner;
  };

  const budget = budgetAnswer(input);
  if (budget) return budget;

  // A topic word always beats a bare question wrapper.
  const picked = best((a) => a.keys);
  const topic = picked?.id === "gift" ? giftAnswer() : picked?.id === "popular" ? popularAnswer() : picked;

  /**
   * A named product beats a prepared answer.
   *
   * "כמה עולה תג לכלב" used to return the general pricing paragraph, which is
   * true and useless — the shop knows that exact product's exact price. When
   * the question names something the shop actually sells, the specific answer
   * wins; when it does not, the prepared one still does its job.
   */
  const found = findProducts(input);
  const shelf = findShelf(input);

  /**
   * Which prepared answers a product cannot improve on.
   *
   * A concrete product beats the generic paragraph about price, colour or a
   * category — it says the actual number. It must NOT beat an answer about how
   * the shop works: "מתי יגיע הדרקון" is a shipping question that happens to
   * name a dragon, and "מתנה לעובדים בכמות" is a B2B question that happens to
   * contain the word gift.
   */
  const PRODUCT_BEATS = new Set(["price", "pets", "fidgets", "statues", "gift"]);
  // And only when the product's own NAME was typed. "באיזה חומר אתם מדפיסים"
  // is a question about materials, not about the one ashtray whose description
  // happens to mention them.
  const named = found.some((f) => f.nameHit);
  const explain = /^(מה זה|מה זאת|מה ההבדל|מה עדיף|מה זה אומר)/.test(q);
  const topicWins = topic !== null && (!PRODUCT_BEATS.has(topic.id) || !named || explain);

  // A browse question — the words typed name a shelf, not any product's name —
  // is answered by the shelf, with those products as the examples.
  const browsing = shelf !== null && !found.some((f) => f.nameHit);

  if (found.length && !topicWins && !browsing) return productAnswer(found, input);
  if (topic) return topic;
  // A shelf named on its own — "יש לכם משהו לחיות?" — is worth a real count
  // rather than a shrug.
  if (shelf) return shelfAnswer(shelf, found);

  const frame = best((a) => a.frames ?? []);
  if (frame) return frame;

  // Nothing matched an intent — try the published FAQ as a second pass.
  const faq = FAQS.find((f) => {
    const words = fold(f.q).split(/\s+/).filter((w) => w.length >= 4);
    return words.some((w) => q.includes(w));
  });
  if (faq) {
    return { id: `faq-${faq.q}`, keys: [], text: faq.a, links: [{ label: "עוד שאלות נפוצות", href: "/faq" }] };
  }
  return null;
}

export const BOT_FALLBACK: BotAnswer = {
  id: "fallback",
  keys: [],
  text:
    "על זה אני לא יודע לענות בוודאות, ואני מעדיף לא לנחש. נענה לך על זה בדיוק בוואטסאפ — שם הכי מהר.",
  links: [
    { label: "וואטסאפ", href: CONTACT.whatsapp },
    { label: "טופס יצירת קשר", href: "/contact" },
    { label: "שאלות נפוצות", href: "/faq" },
  ],
};
