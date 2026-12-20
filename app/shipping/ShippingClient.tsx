"use client";
import Link from "next/link";
import Pill from "@/components/ui/Pill";
import { DELIVERY, FREE_SHIP_OVER } from "@/lib/orders";
import { fmtILS } from "@/lib/format";

// The customer's table (owner, 20.12). Prices come from DELIVERY, so the form and this page cannot disagree.
const ROWS: Record<string, string> = {
  pickup: "איסוף עצמי מגבעתיים, בתיאום מראש",
  post: "דואר רשום לפריט עד 5 ס״מ עובי · 3-5 ימי עסקים",
  parcel: "חבילה לאיסוף מסניף הדואר, לפריט גדול יותר",
  courier: "שליח עד הדלת, בהוד השרון, הרצליה, גבעתיים, תל אביב ורמת גן בלבד · המועד מתואם בוואטסאפ",
};

export default function ShippingClient() {
  return (
    <div className="max-w-3xl mx-auto px-6 md:px-10 py-12 md:py-16">
      <Pill tone="cyan" className="mb-4">משלוחים</Pill>
      <h1 className="text-4xl md:text-5xl font-semibold tracking-tightest leading-heading mb-8">משלוח ואיסוף</h1>

      <ul className="divide-y divide-ink-800 rounded-2xl border border-ink-800 bg-ink-900">
        {DELIVERY.filter((d) => !d.off).map((d) => (
          <li key={d.id} className="flex items-baseline justify-between gap-4 p-4">
            <span className="text-ink-100">{ROWS[d.id] ?? d.label}</span>
            <span className={d.price ? "font-bold text-ink-50 whitespace-nowrap" : "font-bold text-good whitespace-nowrap"}>
              {d.price ? fmtILS(d.price) : "חינם"}
            </span>
          </li>
        ))}
      </ul>

      <p className="mt-4 font-semibold text-ink-100">
        בהזמנה מעל {fmtILS(FREE_SHIP_OVER)}, המשלוח בדואר או בחבילה חינם. שליח עד הדלת נשאר בתשלום.
      </p>

      <div className="mt-8 space-y-4 text-ink-300 leading-relaxed">
        <p>
          זמן הייצור הוא בדרך כלל 3-5 ימי עסקים מרגע אישור ההזמנה והתשלום. מחזיק מפתחות פשוט מוכן לרוב תוך יומיים,
          ופסלים גדולים יכולים לקחת 7-10 ימים. זמן המשלוח מתווסף לזמן הייצור, ובדואר הזמן הכולל הוא בדרך כלל 4-10 ימי עסקים.
        </p>
        <p>כל המחירים כוללים מע״מ. אפשר לשלם בביט, פייבוקס, העברה בנקאית או כרטיס אשראי.</p>
      </div>

      <Link href="/contact" className="mt-8 inline-flex items-center h-11 px-5 rounded-xl bg-flame text-white font-semibold">
        להזמנה
      </Link>
    </div>
  );
}
