/**
 * The two warnings a shop selling small prints and smoking accessories owes
 * its buyers (owner, 5.12): adults only on the smoke shelf, and a choking
 * warning on anything small enough to swallow. Rendered on the product page
 * itself, so no description has to remember to say it.
 */
const SMALL_WORDS = /magnet|מגנט|ball|כדור|dice|קובי|bead|חרוז|chain|שרשר|mini|מיני|keychain|מחזיק/i;

export const isSmallParts = (title: string, grams: number, fidget = false) =>
  fidget || grams <= 15 || SMALL_WORDS.test(title);

export default function SafetyNote({ adult, small }: { adult?: boolean; small?: boolean }) {
  if (!adult && !small) return null;
  return (
    <div className="grid gap-1.5 text-xs leading-relaxed">
      {adult && (
        <p className="rounded-lg border border-bad/40 bg-bad/5 px-3 py-2 text-ink-200">
          <b>לבגירים בלבד (18+).</b> מוצר עישון — לא נמכר לקטינים.
        </p>
      )}
      {small && (
        <p className="rounded-lg border border-ink-700 bg-ink-900/60 px-3 py-2 text-ink-300">
          אזהרה: חלקים קטנים — לא מתאים לילדים מתחת לגיל 3.
        </p>
      )}
    </div>
  );
}
