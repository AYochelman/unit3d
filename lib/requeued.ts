/**
 * Products that sat on the wrong shelf (5.12 audit). The owner's call: off the
 * shop now, back in /admin → "מודלים לאישור" so he picks the shelf again.
 *
 * Hidden from every shelf by lib/imported.ts while listed here. Approving one
 * in the tab moves it to the chosen shelf and `npm run apply:approvals` drops
 * its line; rejecting it keeps it hidden for good.
 */
export const REQUEUED: Record<string, string> = {
  "mw-2633270": "פח לרכב היה במדף משרד",
  "mw-844346": "כיסוי למברשת שיניים היה במדף משרד",
  "mw-1176767": "מגרד גב היה במדף משרד",
  "mw-1522307": "מחזיק מברשות שיניים היה במדף משרד",
  "mw-138706": "מחזיק מפתחות היה במדף משרד",
  "mw-3694852": "מחזיק איפור היה במדף משרד",
  "mw-1298742": "מחזיק מברשות איפור היה במדף משרד",
  "mw-1209712": "מוצר לבית היה במדף משרד",
  "mw-2284644": "מוצר עונתי היה במדף משרד",
  "mw-2914435": "כיסוי קליפר לרכב היה במדף לבית",
  "mw-3683343": "מחזיק מפתחות לרכב היה במדף לבית",
  "mw-1259184": "אביזר לרכב היה במדף לבית",
  "mw-2927689": "אביזר לרכב היה במדף לבית",
  "mw-1842643": "משרוקית הייתה במדף פסלים",
  "mw-3229032": "מכסה פחית היה במדף פסלים",
  "mw-2944469": "תבליט לקיר היה במדף פסלים",
  "mw-638587": "דמות פלקסי לצביעה הייתה במדף פסלים",
  "mw-3286307": "דגם נשק היה במדף פסלים",
};
