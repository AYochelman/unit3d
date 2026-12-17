"use client";
import { create } from "zustand";

/**
 * Design directions the owner can try on the REAL site, in his own browser only.
 *
 * Nothing here changes what a visitor sees. A preview is a value in memory
 * (no localStorage — project rule), set from /admin → "תצוגת עיצוב", and it
 * lasts until he turns it off or reloads the page. While it is on,
 * components/DesignPreview.tsx re-colours the site's own stylesheet in place:
 * every rule that uses one of the site's colours is copied with the new colour
 * under html[data-design="…"], so the actual pages, products and layout are
 * what he looks at — not a mock-up of them.
 *
 * What a preview can change: colours, the body face, heading weight and corner
 * radii. What it cannot: layout, copy, or a single word set in another face —
 * those need real component work if a direction is chosen.
 */

export type DesignId = "unslop-accent" | "unslop-clean" | "qclay-a" | "qclay-b" | "qclay-c" | "island-a" | "island-b" | "island-c" | "ovia-a" | "ovia-b" | "ovia-c" | "zajno-a" | "zajno-b" | "zajno-c";

export type DesignTheme = {
  id: DesignId;
  brief: "Unslop" | "QClay" | "Island" | "Ovia" | "Zajno";
  label: string;
  note: string;
  /** Page background and text, for html/body. */
  bg: string;
  fg: string;
  /** The site's colour (hex, lowercase) → the direction's colour. */
  map: Record<string, string>;
  font: string;
  headingWeight: number;
  headingTracking: string;
  /** Radii for the site's rounded-lg / xl / 2xl / 3xl, and for buttons. */
  radius: { lg: string; xl: string; xxl: string; xxxl: string; button: string };
  swatch: string[];
  /** Leave the site as it is and add only `extraCss` (scoped to the preview). */
  only?: boolean;
  extraCss?: string;
};

// The site's palette as tailwind.config.ts defines it (QClay ג + Island ג since 4.10). `flame` and `brand`
// share these values, so one entry covers both.
const INK = ["#04110b", "#06150e", "#0d2117", "#16402a", "#1d5236", "#8fa598", "#a8b8ae", "#c9d6ce", "#e2ebe5", "#eef4f0", "#f7faf8"] as const;
const BODY_FG = "#eef4f0";
const FLAME = { base: "#089a47", d600: "#067138", d700: "#055a2d", l300: "#5fe39a", soft: "#e8f6ee" };

const inkMap = (to: readonly string[]) => Object.fromEntries(INK.map((c, i) => [c, to[i]]));
const flameMap = (base: string, d600: string, d700: string, l300: string, soft: string) => ({
  [FLAME.base]: base, [FLAME.d600]: d600, [FLAME.d700]: d700, [FLAME.l300]: l300, [FLAME.soft]: soft,
  // The hero's glow is a lighter green written inline; it follows the accent.
  "#11b859": l300,
});

const PILL = { lg: "9999px", xl: "9999px", xxl: "40px", xxxl: "50px", button: "9999px" };
const OVIA = { lg: "10px", xl: "12px", xxl: "16px", xxxl: "20px", button: "9999px" };
// Zajno: square everything except what is round on purpose.
const SQUARE = { lg: "0px", xl: "0px", xxl: "0px", xxxl: "0px", button: "0px" };
const CALM = { lg: "8px", xl: "8px", xxl: "16px", xxxl: "20px", button: "8px" };

export const DESIGNS: DesignTheme[] = [
  {
    // The "10 underrated tips to unslop your website" reel (owner sent it 17.12):
    // the tells it names that this site has, switched off. Colours stay; every
    // rule is one selector per line, because each line gets the preview scope
    // prefixed and a comma would leak the rest onto the live site.
    id: "unslop-clean", brief: "Unslop", label: "ניקוי סימני בינה מלאכותית",
    note: "בלי נקודות מהבהבות, בלי זוהר סביב כרטיסים ולוגו, כותרות-על רגילות במקום אותיות מרווחות בגופן מכונה, מסגרות שקטות יותר ושורות מרווחות יותר בפסקאות. הצבעים לא משתנים.",
    bg: "#04110b", fg: BODY_FG, map: {},
    font: "", headingWeight: 600, headingTracking: "0", radius: CALM,
    swatch: ["#04110b", "#0d2117", "#a8b8ae", "#089a47"],
    only: true,
    extraCss: `
.tracking-widest { letter-spacing: 0.01em !important; text-transform: none !important; font-family: inherit !important; font-size: 13px !important; }
.animate-ping { display: none !important; }
.animate-pulse { animation: none !important; }
[class*="shadow-glow"] { box-shadow: none !important; }
:is(.blur-2xl, .blur-3xl).rounded-full { opacity: 0.35 !important; }
[filter="url(#u3d-glow)"] { filter: none !important; }
.border-ink-800 { border-color: rgb(238 244 240 / 0.07) !important; }
p.leading-relaxed { line-height: 1.75 !important; }`,
  },
  {
    // unslop (heydamir) colour pass, held back by the no-colour-changes rule:
    // the green stays only on the main action and live status; eyebrows, chips,
    // outlines and secondary buttons go neutral.
    id: "unslop-accent", brief: "Unslop", label: "ירוק רק על הפעולה הראשית",
    note: "הירוק נשאר על הכפתור הראשי ועל נקודת השידור החי. כותרות-על, תגיות, מסגרות וכפתורים משניים עוברים לאפור-ירקרק שקט, כך שהעין הולכת ישר לפעולה.",
    bg: "#04110b", fg: BODY_FG, map: {},
    font: "", headingWeight: 600, headingTracking: "0", radius: CALM,
    swatch: ["#04110b", "#0d2117", "#c9d6ce", "#089a47"],
    only: true,
    extraCss: `
:is(.text-flame, .text-brand, .text-flame-300, .text-brand-300) { color: #c9d6ce !important; }
:is(.border-flame, .border-brand) { border-color: rgb(238 244 240 / 0.14) !important; }
:is([class*="border-flame/"], [class*="border-brand/"]) { border-color: rgb(238 244 240 / 0.1) !important; }
:is([class*="bg-flame/"], [class*="bg-brand/"]) { background-color: rgb(238 244 240 / 0.06) !important; }
.h-px:is(.bg-flame, .bg-brand) { background-color: rgb(238 244 240 / 0.24) !important; }`,
  },
  {
    id: "qclay-a", brief: "QClay", label: "א · שחור מונוכרום",
    note: "שחור מלא, לבנדר במקום הירוק, כפתורי גלולה ופינות של 40-50px.",
    bg: "#000000", fg: "#ffffff",
    map: {
      ...inkMap(["#000000", "#0b0b0d", "#121212", "#282643", "#36344f", "#8f8da8", "#b3b1c7", "#c7bfcf", "#e6e1f2", "#f2edf4", "#ffffff"]),
      [BODY_FG]: "#ffffff",
      ...flameMap("#6b5fd3", "#5548b8", "#45399b", "#dad2f4", "#f2edf4"),
    },
    font: '"Rubik", "Heebo", system-ui, sans-serif', headingWeight: 800, headingTracking: "-0.03em",
    radius: PILL, swatch: ["#000000", "#dad2f4", "#6b5fd3", "#ffffff"],
  },
  {
    id: "qclay-b", brief: "QClay", label: "ב · גלריה בהירה",
    note: "רקע בהיר, טקסט שחור, כרטיסים בגווני פסטל וכפתורים שחורים עגולים.",
    bg: "#f7f4f4", fg: "#000000",
    map: {
      ...inkMap(["#f7f4f4", "#ffffff", "#f2edf4", "#dad2f4", "#c7bfcf", "#5d5b7e", "#3d3b58", "#282643", "#121212", "#000000", "#000000"]),
      [BODY_FG]: "#000000",
      ...flameMap("#000000", "#282643", "#121212", "#71709f", "#f2edf4"),
    },
    font: '"Rubik", "Heebo", system-ui, sans-serif', headingWeight: 700, headingTracking: "-0.02em",
    radius: { ...PILL, xxl: "60px", xxxl: "60px" }, swatch: ["#f7f4f4", "#dad2f4", "#effbf9", "#000000"],
  },
  {
    id: "qclay-c", brief: "QClay", label: "ג · היברידי עם הירוק (חלקית באתר)",
    note: "הרקע הכהה והירוק נשארים; מ-QClay נלקחים כפתורי הגלולה, הפינות הגדולות והכותרות הכבדות.",
    bg: "#0b0d0c", fg: "#f2f5f3",
    map: {
      ...inkMap(["#0b0d0c", "#121614", "#1a201d", "#26302b", "#34413a", "#7f8f86", "#a9b5ae", "#c9d3cd", "#e3e9e5", "#f2f5f3", "#fafcfb"]),
      [BODY_FG]: "#f2f5f3",
    },
    font: '"Rubik", "Heebo", system-ui, sans-serif', headingWeight: 800, headingTracking: "-0.025em",
    radius: PILL, swatch: ["#0b0d0c", "#089a47", "#1a201d", "#f2f5f3"],
  },
  {
    id: "island-a", brief: "Island", label: "א · טורקיז עמוק",
    note: "רקע טורקיז כהה, מנטה לכפתורים ולהדגשות, טקסט במשקל אחד ופינות מתונות.",
    bg: "#0a332c", fg: "#ffffff",
    map: {
      ...inkMap(["#0a332c", "#0d3b33", "#124a40", "#1b5a4e", "#2a6b5e", "#9fbdb5", "#bcd3cd", "#d9e7e3", "#eef5f3", "#f6faf9", "#ffffff"]),
      [BODY_FG]: "#ffffff",
      ...flameMap("#138a5e", "#0f7550", "#0b5f41", "#50e8a8", "#dff8ee"),
    },
    font: '"Heebo", system-ui, sans-serif', headingWeight: 500, headingTracking: "-0.02em",
    radius: CALM, swatch: ["#0a332c", "#50e8a8", "#124a40", "#ffffff"],
  },
  {
    id: "island-b", brief: "Island", label: "ב · נייר חם",
    note: "רקע בגוון נייר, טורקיז כצבע טקסט וכפתורים, כרטיסים בגוון חם.",
    bg: "#fcf9f7", fg: "#343434",
    map: {
      ...inkMap(["#fcf9f7", "#f0edea", "#e6e2dd", "#d6d1ca", "#bdb6ad", "#6d6a65", "#4d4b47", "#343434", "#1f2a27", "#0a332c", "#0a332c"]),
      [BODY_FG]: "#343434",
      ...flameMap("#0a332c", "#082923", "#061f1a", "#1f8a6a", "#e3efe9"),
    },
    font: '"Heebo", system-ui, sans-serif', headingWeight: 500, headingTracking: "-0.02em",
    radius: { ...CALM, xxxl: "20px" }, swatch: ["#fcf9f7", "#f0edea", "#0a332c", "#50e8a8"],
  },
  {
    id: "island-c", brief: "Island", label: "ג · היברידי עם הירוק (חלקית באתר)",
    note: "הירוק של המותג על רקע ירוק-כהה, טקסט רגוע במשקל 500 ופינות של 8-20px.",
    bg: "#04110b", fg: "#eef4f0",
    map: {
      ...inkMap(["#04110b", "#06150e", "#0c2619", "#16402a", "#1d5236", "#8fa598", "#a8b8ae", "#c9d6ce", "#e2ebe5", "#eef4f0", "#f7faf8"]),
      [BODY_FG]: "#eef4f0",
      ...flameMap("#089a47", "#067138", "#055a2d", "#5fe39a", "#e3f6ea"),
    },
    font: '"Heebo", system-ui, sans-serif', headingWeight: 500, headingTracking: "-0.02em",
    radius: CALM, swatch: ["#04110b", "#089a47", "#5fe39a", "#eef4f0"],
  },
  // Ovia, read from the shot itself (4.10): near-black, electric-blue glass
  // spheres, hairline geometry, thin two-tone headlines, pill buttons. The
  // first Ovia directions were built from the Dribbble page's own interface
  // colours (white, pale magenta) and did not describe the work at all.
  {
    id: "ovia-a", brief: "Ovia", label: "א · שחור-כחול נאמן",
    note: "שחור כמעט מלא, כחול חשמלי לכפתורים, תכלת-לילך להדגשות, כותרות דקות וכפתורי גלולה.",
    bg: "#05060b", fg: "#e8eaf5",
    map: {
      ...inkMap(["#05060b", "#090b14", "#0d1020", "#1c2038", "#272c4a", "#8a8fae", "#a9aed0", "#c9cde6", "#e1e3f2", "#e8eaf5", "#f4f5fb"]),
      [BODY_FG]: "#e8eaf5",
      ...flameMap("#4f60ff", "#3b4bff", "#2f3cd6", "#8b9cff", "#1a1f4d"),
    },
    font: '"Assistant", system-ui, sans-serif', headingWeight: 300, headingTracking: "0em",
    radius: OVIA, swatch: ["#05060b", "#0d1020", "#4f60ff", "#8b9cff"],
  },
  {
    id: "ovia-b", brief: "Ovia", label: "ב · שחור עם הירוק",
    note: "המבנה של Ovia (שחור, קווים דקים, כותרות דקות, גלולות) עם הירוק של המותג במקום הכחול.",
    bg: "#04070a", fg: "#e8f0ec",
    map: {
      ...inkMap(["#04070a", "#080d10", "#0d1418", "#1b2a2a", "#26383a", "#8a9a98", "#a9b9b6", "#c9d6d3", "#e1ebe8", "#e8f0ec", "#f4f8f6"]),
      [BODY_FG]: "#e8f0ec",
    },
    font: '"Assistant", system-ui, sans-serif', headingWeight: 300, headingTracking: "0em",
    radius: OVIA, swatch: ["#04070a", "#0d1418", "#089a47", "#5fe39a"],
  },
  {
    id: "ovia-c", brief: "Ovia", label: "ג · היברידי",
    note: "הצבעים של האתר נשארים; מ-Ovia נלקחים הכותרות הדקות, כפתורי הגלולה ותכלת-לילך כצבע הדגשה שני.",
    bg: "#04110b", fg: "#eef4f0",
    map: {
      ...inkMap(["#04110b", "#06150e", "#0d2117", "#16402a", "#1d5236", "#8fa598", "#a8b8ae", "#c9d6ce", "#e2ebe5", "#eef4f0", "#f7faf8"]),
      [BODY_FG]: "#eef4f0",
      ...flameMap("#089a47", "#067138", "#055a2d", "#8b9cff", "#1a1f4d"),
    },
    font: '"Assistant", system-ui, sans-serif', headingWeight: 300, headingTracking: "0em",
    radius: OVIA, swatch: ["#04110b", "#089a47", "#8b9cff", "#eef4f0"],
  },
  {
    id: "zajno-a", brief: "Zajno", label: "א · אפור גלריה",
    note: "רקע אפור בהיר, כרטיסים עם קו מתאר בלי מילוי, טקסט שחור במשקל רגיל, פינות ישרות ואדום כהדגשה.",
    bg: "#ebebeb", fg: "#1a1a1a",
    map: {
      ...inkMap(["#ebebeb", "#ebebeb", "#cfcfcf", "#b2b2b2", "#9a9a9a", "#5f5f5f", "#444444", "#2e2e2e", "#1a1a1a", "#1a1a1a", "#000000"]),
      [BODY_FG]: "#1a1a1a",
      ...flameMap("#c8281a", "#b8241a", "#9e1f16", "#b8241a", "#f6dcd9"),
    },
    font: '"Heebo", system-ui, sans-serif', headingWeight: 400, headingTracking: "-0.01em",
    radius: SQUARE, swatch: ["#ebebeb", "#ffffff", "#c8281a", "#1a1a1a"],
  },
  {
    id: "zajno-b", brief: "Zajno", label: "ב · שחור",
    note: "רקע שחור מלא, כרטיסים עם קו מתאר, טקסט אפור בהיר, פינות ישרות ואדום בוהק כהדגשה.",
    bg: "#000000", fg: "#ebebeb",
    map: {
      ...inkMap(["#000000", "#000000", "#2b2b2b", "#3a3a3a", "#4a4a4a", "#8a8a8a", "#b2b2b2", "#cfcfcf", "#e2e2e2", "#ebebeb", "#ffffff"]),
      [BODY_FG]: "#ebebeb",
      ...flameMap("#e0301f", "#c8281a", "#b8241a", "#ff3928", "#2a0d0a"),
    },
    font: '"Heebo", system-ui, sans-serif', headingWeight: 400, headingTracking: "-0.01em",
    radius: SQUARE, swatch: ["#000000", "#1a1a1a", "#ff3928", "#ebebeb"],
  },
  {
    id: "zajno-c", brief: "Zajno", label: "ג · היברידי עם הירוק",
    note: "הצבעים של האתר נשארים. מ-Zajno נלקחים הכרטיסים עם קו מתאר בלי מילוי, כותרות במשקל רגיל ופינות ישרות.",
    bg: "#04110b", fg: "#eef4f0",
    map: {
      ...inkMap(["#04110b", "#04110b", "#16402a", "#1d5236", "#256644", "#8fa598", "#a8b8ae", "#c9d6ce", "#e2ebe5", "#eef4f0", "#f7faf8"]),
      [BODY_FG]: "#eef4f0",
    },
    font: '"Heebo", system-ui, sans-serif', headingWeight: 400, headingTracking: "-0.01em",
    radius: SQUARE, swatch: ["#04110b", "#16402a", "#089a47", "#eef4f0"],
  },
];

export const DESIGN_BY_ID = Object.fromEntries(DESIGNS.map((d) => [d.id, d])) as Record<DesignId, DesignTheme>;

/**
 * Product-page treatments after the "Product Page - Gift Shop" shot (Adrian
 * Kuleszo, Dribbble): soft rounded image tile, pill option chips with a soft
 * fill when chosen, round quantity buttons, a large price with its note, a
 * full-width dark add-to-cart pill and a short list of true facts with icons.
 * Not its invented social proof ("Janet just bought…", "13 people today"):
 * the shop has no such data, and making it up would mislead buyers.
 * Set from /admin, shown only in the owner's browser (components/DesignPreview).
 */
export type ProductLook = "gift-a" | "gift-b" | "gift-c";
export const PRODUCT_LOOKS: { id: ProductLook; label: string; note: string; swatch: string[] }[] = [
  { id: "gift-a", label: "א · נאמן לעיצוב", note: "רקע בהיר, צ'יפים עם מילוי צהוב רך, כפתור הוספה שחור ועגול, אריח תמונה בגוון חם.", swatch: ["#f6f6f6", "#ffffff", "#f3dc8f", "#1a1a1a"] },
  { id: "gift-b", label: "ב · כהה עם הירוק (באתר)", note: "אותם רכיבים בצבעי האתר: צ'יפים עם מילוי ירוק רך, כפתור הוספה בהיר, אריח תמונה ירוק-כהה.", swatch: ["#04110b", "#0d2117", "#5fe39a", "#eef4f0"] },
  { id: "gift-c", label: "ג · בהיר עם הירוק", note: "רקע בהיר כמו בעיצוב, והירוק של המותג לבחירות ולכפתור ההוספה.", swatch: ["#f6f6f6", "#ffffff", "#e8f6ee", "#089a47"] },
];

/** How the owner's signature sits in the footer (components/OwnerSignature.tsx). */
export type SignatureId = "text" | "script" | "seal" | "monogram";
export const SIGNATURES: { id: SignatureId; label: string; note: string }[] = [
  { id: "text", label: "א · שורת טקסט", note: "משפט אחד ליד זכויות היוצרים, השם מודגש." },
  { id: "script", label: "ב · חתימה", note: "השם בגופן סריף עדין וגדול יותר, עם קו חתימה ירוק מתחתיו. נראה כמו חתימה על יצירה." },
  { id: "seal", label: "ג · חותמת", note: "חותמת עגולה עם ראשי התיבות במרכז והשם מסביב, כמו חותמת של בעל מקצוע." },
  { id: "monogram", label: "ד · מונוגרמה", note: "ריבוע קטן עם ראשי התיבות, ולידו \"עוצב ונבנה ע״י\" בכתב טכני, בסגנון של האתר." },
];

type PreviewState = {
  design: DesignId | null;
  setDesign: (d: DesignId | null) => void;
  productLook: ProductLook | null;
  setProductLook: (l: ProductLook | null) => void;
  signature: SignatureId | null;
  setSignature: (s: SignatureId | null) => void;
};
export const useDesignPreview = create<PreviewState>((set) => ({
  design: null,
  setDesign: (design) => set({ design }),
  productLook: null,
  setProductLook: (productLook) => set({ productLook }),
  signature: null,
  setSignature: (signature) => set({ signature }),
}));


const toRgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(" ");

/**
 * Every colour rule of the site's stylesheet, recoloured for one direction.
 *
 * Tailwind writes a colour two ways: `rgb(10 10 11/var(--tw-bg-opacity,1))`
 * and `#0a0a0b66` (opacity modifiers). Both are matched; the alpha is kept.
 * Each matching rule is copied under html[data-design] with its selector list
 * wrapped in :is(), which out-ranks the original without editing it.
 */
/** Swaps the site's colours for a direction's in any CSS text; null when nothing matched. */
export function makeRecolor(theme: DesignTheme): (text: string) => string | null {
  // The logo and a few drawings are painted in the old near-white #F5F5F7;
  // it follows the direction's text colour, or the logo vanishes on a light page.
  const map: Record<string, string> = { "#f5f5f7": theme.fg, ...theme.map };
  const fromRgb = new Map(Object.entries(map).map(([from, to]) => [toRgb(from), toRgb(to)]));
  const hexRe = new RegExp(`#(${Object.keys(map).map((k) => k.slice(1)).join("|")})([0-9a-f]{2})?\\b`, "gi");
  // The CSSOM hands colours back as rgb(10, 10, 11), rgba(10, 10, 11, 0.4)
  // or rgb(10 10 11 / var(--tw-bg-opacity, 1)); only the triple is swapped.
  const rgbRe = /(rgba?\(\s*)(\d+)([,\s]+)(\d+)([,\s]+)(\d+)/g;
  return (text) => {
    let hit = false;
    const out = text
      .replace(hexRe, (_m, h: string, a?: string) => { hit = true; return map[`#${h.toLowerCase()}`] + (a ?? ""); })
      .replace(rgbRe, (m, open: string, r: string, s1: string, g: string, s2: string, b: string) => {
        const to = fromRgb.get(`${r} ${g} ${b}`);
        if (!to) return m;
        hit = true;
        const [nr, ng, nb] = to.split(" ");
        return `${open}${nr}${s1}${ng}${s2}${nb}`;
      });
    return hit ? out : null;
  };
}

/**
 * Colours written straight on an element (a style="" gradient, an SVG fill)
 * never pass through the stylesheet, so they are swapped on the element
 * itself. The original is kept in data-dp-* and put back by restoreInline().
 */
const INLINE_ATTRS = ["style", "fill", "stroke", "stop-color"] as const;
export function recolorInline(theme: DesignTheme, root: ParentNode = document.body): void {
  if (theme.only) return;
  const recolor = makeRecolor(theme);
  const sel = INLINE_ATTRS.map((a) => `[${a}]`).join(",");
  for (const el of Array.from(root.querySelectorAll<HTMLElement>(sel))) {
    if (el.closest("[data-design-bar]")) continue;
    for (const a of INLINE_ATTRS) {
      const keep = `data-dp-${a}`;
      const orig = el.getAttribute(keep) ?? el.getAttribute(a);
      if (orig == null) continue;
      const next = recolor(orig);
      if (next == null) continue;
      if (!el.hasAttribute(keep)) el.setAttribute(keep, orig);
      el.setAttribute(a, next);
    }
  }
}
export function restoreInline(root: ParentNode = document.body): void {
  for (const a of INLINE_ATTRS) {
    for (const el of Array.from(root.querySelectorAll(`[data-dp-${a}]`))) {
      el.setAttribute(a, el.getAttribute(`data-dp-${a}`) ?? "");
      el.removeAttribute(`data-dp-${a}`);
    }
  }
}

export function buildPreviewCss(theme: DesignTheme): string {
  const map = theme.map;
  const scope = `html[data-design="${theme.id}"]`;
  if (theme.only) {
    return (theme.extraCss ?? "").split("\n").filter((l) => l.trim()).map((l) => `${scope} ${l.trim()}`).join("\n");
  }
  const recolor = makeRecolor(theme);

  const walk = (rules: CSSRuleList): string => {
    let css = "";
    for (const rule of Array.from(rules)) {
      if (rule instanceof CSSStyleRule) {
        const sel = rule.selectorText;
        // html/body get their own rule below.
        if (/(^|[\s,>+~])(html|body)\b|:root/.test(sel)) continue;
        const body = recolor(rule.style.cssText);
        if (!body) continue;
        // A pseudo-element cannot sit inside :is() — the action buttons' edge
        // light is drawn by ::before/::after — so those are scoped one by one.
        if (sel.includes("::")) css += `${sel.split(",").map((part) => `${scope} ${part.trim()}`).join(", ")}{${body}}\n`;
        else css += `${scope} :is(${sel}){${body}}\n`;
      } else if (rule instanceof CSSMediaRule) {
        const inner = walk(rule.cssRules);
        if (inner) css += `@media ${rule.conditionText}{${inner}}\n`;
      } else if (rule instanceof CSSSupportsRule) {
        const inner = walk(rule.cssRules);
        if (inner) css += `@supports ${rule.conditionText}{${inner}}\n`;
      } else if ("cssRules" in rule && (rule as CSSGroupingRule).cssRules) {
        css += walk((rule as CSSGroupingRule).cssRules);   // @layer blocks
      }
    }
    return css;
  };

  let css = "";
  for (const sheet of Array.from(document.styleSheets)) {
    if (sheet.ownerNode instanceof HTMLStyleElement && sheet.ownerNode.id === "design-preview") continue;
    try { css += walk(sheet.cssRules); } catch { /* a cross-origin sheet cannot be read; nothing of ours lives there */ }
  }

  const r = theme.radius;
  css += `
${scope}, ${scope} body { background: ${theme.bg} !important; color: ${theme.fg} !important; }
${scope} { --font-sans: ${theme.font}; }
${scope} body { font-family: ${theme.font}; }
${scope} :is(h1, h2, h3) { font-weight: ${theme.headingWeight} !important; letter-spacing: ${theme.headingTracking}; }
${scope} .rounded-lg { border-radius: ${r.lg}; }
${scope} .rounded-xl { border-radius: ${r.xl}; }
${scope} .rounded-2xl { border-radius: ${r.xxl}; }
${scope} .rounded-3xl { border-radius: ${r.xxxl}; }
${scope} :is(a, button):is(.rounded-lg, .rounded-xl, .rounded-2xl, .rounded-md) { border-radius: ${r.button}; }
${scope} :is(.btn-primary, .btn-shiny, a.rounded-full.font-semibold, button.rounded-full.font-semibold) { border-radius: ${r.button}; }
${scope} ::selection { background: ${map[FLAME.base] ?? FLAME.base}; color: #fff; }
`;
  return css;
}

/** Used by the swatches in the admin tab: a readable label colour for a hex. */
export const inkOn = (h: string): string => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 150 ? "#000000" : "#ffffff";
};
