/**
 * Products that sat on the wrong shelf (5.12 audit). The owner's call: off the
 * shop now, back in /admin → "מודלים לאישור" so he picks the shelf again.
 *
 * Hidden from every shelf by lib/imported.ts while listed here. Approving one
 * in the tab moves it to the chosen shelf and `npm run apply:approvals` drops
 * its line; rejecting it keeps it hidden for good.
 */
export const REQUEUED: Record<string, string> = {
  "mw-2284644": "מוצר עונתי היה במדף משרד",
};
