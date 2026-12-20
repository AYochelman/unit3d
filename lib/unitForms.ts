import { CONFIG_PRODUCT_BY_ID, PRODUCT_BY_ID } from "./products";
import type { MaterialId, ProductArtId } from "./types";

/**
 * Where a unit emblem can go.
 *
 * The catalogue has always promised "מחזיק מפתחות, פסל שולחני, או במידה גדולה
 * לתלייה", but ordering one jumped straight to the contact form with a keychain
 * baked in — the customer was never asked. These are the five bodies the same
 * emblem is printed on, with the weight and time each really takes, so the live
 * pricer quotes them on the shop's own cost model rather than from a guess.
 *
 * The wall piece crosses the made-to-order line on purpose: 190g and twelve
 * hours is a conversation, not a tap-to-buy price (see MADE_TO_ORDER_FROM).
 */
export type UnitFormId =
  | "keychain"
  | "dogtag"
  | "magnet"
  | "pokerchip"
  | "desk"
  | "wall"
  | "lighter"
  | "cigcase"
  | "ashtray"
  | "grinder"
  | "phonecase"
  | "airpods"
  | "opener"
  | "toothbrush";

/** The two questions are different: is this the emblem, or a thing wearing it. */
export type UnitFormGroup = "emblem" | "everyday";

export const UNIT_FORM_GROUP: Record<UnitFormGroup, string> = {
  emblem: "הסמל עצמו",
  everyday: "על משהו שאתה משתמש בו",
};

export type UnitForm = {
  id: UnitFormId;
  label: string;
  desc: string;
  dim: string;
  grams: number;
  hours: number;
  material: MaterialId;
  /** Filament colours on the print (1 when absent); each extra one adds AMS purge to the cost. */
  colors?: number;
  group: UnitFormGroup;
  /** The line drawing on the row — recoloured live with the chosen filament. */
  art: ProductArtId;
  /**
   * A photograph of the real thing, when the shop already has one.
   *
   * Already resolved to a local copy: lib/imported.ts runs every row's image
   * through photoSrc when it builds IMPORTED. Passing it through a second time
   * prepends the /unit3d base path twice, which is a 404 on the published site
   * and invisible in dev, where the base path is empty.
   *
   * A drawing says what the body IS; a photograph says what it looks like
   * printed, which is the question someone choosing between five of them is
   * actually asking. Two sources: a shelf product's own catalogue image, and a
   * path under public/studio for the bodies Erez has printed and photographed
   * himself — those are the better ones, because they show the emblem ON the
   * body, which is what this screen is for. The drawing stays as the fallback.
   */
  photo?: string;
  /**
   * A filament that suits this body better than the one it prints in.
   *
   * The ashtray is the case: it holds a lit cigarette, so PETG is the right
   * plastic for it, and PLA is what is on the shelf. Saying so is better than
   * either silently printing the weaker one or refusing the order — the
   * customer decides, and can ask for the other.
   */
  recommends?: { material: MaterialId; why: string };
  /** Catalogue price — the fallback when automatic pricing is off. */
  price: number;
};

export const UNIT_FORMS: UnitForm[] = [
  {
    id: "keychain",
    label: "מחזיק מפתחות",
    desc: "הסמל על מחזיק מפתחות.",
    dim: "47×40mm",
    grams: 12,
    hours: 1.5,
    material: "pla",
    group: "emblem",
    art: "keychain",
    // The owner's wolf-shield keychain (4.12): an emblem on the body, which is
    // what this screen is choosing, rather than the designer's plain keychain.
    photo: "/studio/keychain-emblem.webp",
    price: 65,
  },
  {
    id: "dogtag",
    label: "דיסקית עם שרשרת",
    desc: "דיסקית צבאית, הסמל בולט מלפנים.",
    dim: "50×28mm",
    grams: 10,
    hours: 1,
    material: "pla",
    group: "emblem",
    art: "dogtag",
    photo: CONFIG_PRODUCT_BY_ID.dog_tag.image,
    price: 55,
  },
  {
    id: "magnet",
    label: "מגנט למקרר",
    desc: "מגנט שטוח עם מגנט נאודימיום מוטמע.",
    dim: "60×55mm",
    grams: 20,
    hours: 2,
    material: "pla",
    group: "emblem",
    art: "coaster",
    price: 75,
  },
  {
    // The shop's own poker-chip model (mw-741443). 3.1 g at 10% infill is the
    // owner's latest model (20.12; 13 chips ≈ 40 g before purge); 0.24 h is the
    // plate figure. The photo is its shelf picture. A unit's emblem on a
    // chip is a natural set for a company's poker night or a release gift.
    id: "pokerchip",
    label: "ז'יטון פוקר",
    desc: "ז'יטון עם הסמל במרכז. סטים לפלוגה לפי הזמנה.",
    dim: "Ø39mm",
    grams: 3.1,
    hours: 0.24,
    material: "pla",
    colors: 3, // two colour changes (owner, 20.12)
    group: "emblem",
    art: "pokerchip",
    // The owner's own support-company chip (4.12), not the generic designer art.
    photo: "/studio/pokerchip-emblem.webp",
    price: 12,
  },
  {
    id: "desk",
    label: "סמל שולחני על מעמד",
    desc: "הסמל עומד על בסיס, ועל הבסיס שם וציטוט לבחירה. למדף, למשרד או כמתנת שחרור.",
    dim: "90×80mm",
    grams: 60,
    hours: 5,
    material: "pla",
    group: "emblem",
    art: "trophy",
    photo: "/studio/desk-emblem.webp",
    price: 140,
  },
  {
    id: "wall",
    label: "סמל גדול לתלייה",
    desc: "מידה גדולה לקיר, עם תלייה מאחור.",
    // Erez's own photograph of one on a wall. It arrived named .jpg and is
    // actually a WebP — browsers sniff the bytes and render it either way, but
    // the server still labels it image/jpeg from the extension, and anything
    // that trusts that label rather than the content is then simply wrong.
    // The extension says what the file is.
    photo: "/studio/wall-emblem.webp",
    dim: "200×180mm",
    grams: 190,
    hours: 12,
    material: "pla",
    group: "emblem",
    art: "doorsign",
    price: 320,
  },
  {
    id: "lighter",
    label: "קייס למצית",
    desc: "נרתיק ל-BIC, הסמל בחזית.",
    dim: "24×60mm",
    grams: 14,
    hours: 1.2,
    material: "pla",
    group: "everyday",
    art: "lighter",
    // The owner's photograph of two printed cases, an emblem on each.
    photo: "/studio/lighter-emblem.webp",
    price: 45,
  },
  {
    id: "cigcase",
    label: "מגן לחפיסת סיגריות",
    desc: "נרתיק קשיח שהחפיסה נכנסת אליו, הסמל בחזית.",
    // A standard 20-pack is 88x58x23mm; the sleeve is that plus wall and clearance.
    dim: "92×62×27mm",
    // The shop already sells this exact body on the smoking shelf, and the card
    // below now shows THAT print. So the weight and the time are its real
    // published figures rather than my estimate — a card that shows one object
    // and prices another is the kind of thing a customer notices at the door.
    grams: 64,
    hours: 1.33,
    // PLA like the rest of the bodies, so the colour list stays one list — but
    // this one lives in a pocket and in a car, and PLA is the plastic that
    // softens on a dashboard in the sun. Named, not silently swapped.
    material: "pla",
    recommends: { material: "petg", why: "לא מתעוות ברכב בשמש" },
    group: "everyday",
    art: "cigcase",
    // Erez's own print, and the only photo on this screen that answers the
    // question the screen is asking: the designer's catalogue shot is a bare
    // sleeve, and someone choosing a body for their unit emblem wants to see
    // the emblem ON it. Stored as shot, 3:4 — the tile is aspect-[4/3] with
    // object-cover, which lands on the front face, the emblem and the open lid.
    photo: "/studio/cigcase-emblem.webp",
    price: 60,
  },
  {
    id: "ashtray",
    label: "מאפרה",
    desc: "מאפרה שולחנית, הסמל בתחתית.",
    dim: "70×70mm",
    grams: 20,
    hours: 0.6,
    // PLA at the owner's decision: it is what is on the shelf, and one filament
    // across every body means one colour list on the screen. The better plastic
    // for the job is named rather than dropped — see `recommends`.
    material: "pla",
    recommends: { material: "petg", why: "עומד בחום" },
    group: "everyday",
    art: "ashtray",
    // The owner's own print: a unit emblem in the base, which is what this
    // screen is choosing. Padded to 4:3 so the tile's object-cover keeps the
    // whole ashtray in frame.
    photo: "/studio/ashtray-emblem.webp",
    price: 40,
  },
  {
    id: "grinder",
    label: "גריינדר",
    // Both marks, and which is where: the photograph shows the unit's name
    // raised on the lid and the emblem in the base, and the old line said only
    // "הסמל על המכסה" — a card whose words and picture disagree. Measured in
    // every font the build ships, at 11px in the 176px column: two lines, 30px,
    // inside the 32px the desc box gives it.
    desc: "דו-חלקי עם שיניים מודפסות. השם על המכסה, הסמל בפנים.",
    dim: "Ø60mm",
    grams: 67,
    hours: 2.2,
    material: "pla",
    group: "everyday",
    art: "round",
    // Erez's own print, like the case above: the designer's catalogue shot is
    // a plain grinder, and this screen exists to show the emblem ON the body.
    // Native 4:3, so the aspect-[4/3] tile crops nothing.
    photo: "/studio/grinder-emblem.webp",
    price: 55,
  },
  // Both cases print in PLA. The designer's cases are TPU, but TPU is what
  // the shop is out of, and a form whose only filament is out of stock reads
  // "בהזמנה · הגליל אינו במלאי" on every card. The phone case is the shop's
  // own catalogue model, mw-1835046 -- a rigid, modular PLA case -- with its
  // real weight and time; that is also where the photograph comes from.
  {
    id: "phonecase",
    label: "קייס לטלפון",
    desc: "קייס קשיח מודולרי, הסמל על הגב. את דגם הטלפון כותבים בטופס.",
    dim: "70×145mm",
    grams: 91,
    hours: 4,
    material: "pla",
    group: "everyday",
    art: "phonecase",
    // The owner's photograph of the real case with an emblem on the back.
    photo: "/studio/phonecase-emblem.webp",
    price: 120,
  },
  {
    // MakerWorld 2699477 ("AirPods Pro 2 Case - Crystal Pattern"), the model
    // the owner chose: 24 g and 2.06 h are its own plate figures. In the
    // approval queue until he rules on it; the body is offered meanwhile.
    id: "airpods",
    label: "קייס לאיירפודס",
    desc: "נרתיק קשיח לנרתיק הטעינה של AirPods Pro 2, הסמל על המכסה.",
    dim: "62×48mm",
    grams: 24,
    hours: 2.1,
    material: "pla",
    group: "everyday",
    art: "headphones",
    price: 60,
  },
  {
    // The soldier kit's opener (mw-2968430), offered on its own too (owner, 7.12):
    // 11 g and 0.8 h are its plate figures. The photo is the owner's render
    // of it with a unit emblem on top (7.12), title cropped, padded to 4:3.
    id: "opener",
    label: "פותחן בקבוקים למחזיק",
    desc: "פותחן לבקבוקים ולפחיות שנתלה על המפתחות, הסמל בחזית.",
    dim: "~60mm",
    grams: 11,
    hours: 0.8,
    material: "pla",
    group: "everyday",
    art: "keychain",
    photo: "/studio/opener-emblem.webp",
    price: PRODUCT_BY_ID["mw-2968430"]?.price ?? 25,
  },
  {
    // Owner's request (16.12): a travel toothbrush case for soldiers. 9 g and
    // 0.5 h are the plate figures of MakerWorld 32077, which is in the approval
    // queue for the home shelf. Approved for home (16.12); the photo is the
    // designer's own until the owner prints one with an emblem.
    id: "toothbrush",
    label: "קייס למברשת שיניים",
    // Measured from the 3MF (16.12): two halves, 34×42mm, that close over the head.
    desc: "כיסוי סגור לראש מברשת השיניים, לתיק או לשטח. הסמל על המכסה.",
    dim: "34×42×25mm",
    grams: 9,
    hours: 0.5,
    material: "pla",
    group: "everyday",
    art: "brushcase",
    photo: "/studio/toothbrush-case.webp",
    price: 35,
  },
];

export const UNIT_FORM_BY_ID: Record<UnitFormId, UnitForm> = Object.fromEntries(
  UNIT_FORMS.map((f) => [f.id, f]),
) as Record<UnitFormId, UnitForm>;

/** The admin price key for a form, so /admin can override it like any product. */
export const unitFormItemId = (id: UnitFormId) => `unit-${id}`;
