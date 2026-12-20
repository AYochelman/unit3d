"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ProximityH1 } from "@/components/ui/variable-font-cursor-proximity";
import Icon from "@/components/ui/Icon";
import { Field, Textarea } from "@/components/ui/Field";
import { useOrderStore } from "@/lib/order-store";
import { useLivePricer } from "@/lib/live-price";
import ProductArt from "@/components/ProductArt";
import { photoSrc } from "@/lib/assets";
import { fmtILS } from "@/lib/format";
import { GIFT } from "@/lib/promos";
import { KIT_OPTIONS, KIT_PICK, kitGifts, nextGiftAt } from "@/lib/soldier-kit";
import { cn } from "@/lib/cn";

/**
 * "ערכה לחייל": emblem or photo (optional), a description (optional), three
 * products at the soldier price, how many people — and a gift on us for every
 * ₪100. Goes to the cart as one line, which the order form carries as usual.
 */
export default function SoldierKitClient() {
  const priceOf = useLivePricer();
  const addItem = useOrderStore((s) => s.addItem);
  const [image, setImage] = useState<{ name: string; url: string } | null>(null);
  const [text, setText] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [people, setPeople] = useState(1);
  const [added, setAdded] = useState(false);

  const chosen = KIT_OPTIONS.filter((o) => picked.includes(o.id));
  const perKit = chosen.reduce((s, o) => s + o.kitPrice, 0);
  const total = perKit * people;
  const gifts = kitGifts(total);
  const full = chosen.length === KIT_PICK;
  const toNext = nextGiftAt(total) - total;

  // The phone bar below sits where the help bot and WhatsApp float; this
  // raises them above it (app/globals.css, the same class the product page uses).
  const barOn = picked.length > 0 && !added;
  useEffect(() => {
    document.body.classList.toggle("has-buy-bar", barOn);
    return () => document.body.classList.remove("has-buy-bar");
  }, [barOn]);

  const toggle = (id: string) => {
    setAdded(false);
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < KIT_PICK ? [...p, id] : p));
  };

  const add = () => {
    if (!full) return;
    addItem({
      title: `ערכה לחייל${people > 1 ? ` × ${people}` : ""}`,
      summary: [
        `מוצרים: ${chosen.map((o) => `${o.name} (₪${o.kitPrice})`).join(" · ")}`,
        `לכמה אנשים: ${people}`,
        `מחיר לערכה: ₪${perKit}`,
        image ? `סמל / תמונה: ${image.name} — נשלח בוואטסאפ` : "סמל / תמונה: לא צורף",
        ...(text.trim() ? [`תיאור: ${text.trim()}`] : []),
        ...(gifts ? [`מתנות מאיתנו: ${gifts} (${GIFT.title}, אחת על כל ₪${GIFT.threshold})`] : []),
      ],
      price: total,
      source: "catalog",
      // qty stays 1: the whole kit order is one line, priced by people above,
      // and kept out of the cart's own gift (lib/gift.ts).
      meta: { kit: true, kitItems: picked, people, perKit, kitGifts: gifts, qty: 1, baseUnitPrice: total },
    });
    setAdded(true);
  };

  return (
    <div className="max-w-6xl mx-auto px-5 md:px-10 py-10 md:py-14 pb-28 lg:pb-14">
      <Link href="/catalog" className="text-sm text-ink-400 hover:text-flame inline-flex items-center gap-1">
        <Icon name="arrowRight" size={14} /> לחיילים
      </Link>
      <ProximityH1 className="mt-3 text-4xl md:text-6xl font-semibold tracking-tightest leading-heading">ערכה לחייל</ProximityH1>
      <p className="mt-3 text-ink-300 md:text-lg max-w-2xl">
        הסמל שלכם על שלושה מוצרים, במחיר מיוחד לחיילים. לכל המחלקה או רק לכם — ועל כל ₪{GIFT.threshold} בהזמנה, מתנה מאיתנו.
      </p>

      <div className="mt-8 grid lg:grid-cols-[1fr_360px] gap-8 items-start">
        <div className="space-y-8">
          {/* 1. emblem / photo + description — both optional */}
          <section className="rounded-2xl border border-ink-800 bg-ink-900/60 p-5 space-y-4">
            <h2 className="font-semibold text-lg"><span className="text-flame">1.</span> הסמל או התמונה</h2>
            <div className="flex flex-wrap items-center gap-4">
              <label className="cursor-pointer inline-flex items-center gap-2 h-11 px-4 rounded-xl border border-ink-700 hover:border-flame text-sm font-semibold">
                <Icon name="upload" size={16} />
                {image ? "החלפת תמונה" : "העלאת סמל או תמונה"}
                <input
                  type="file"
                  accept="image/*,.pdf,.svg"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    if (image) URL.revokeObjectURL(image.url);
                    setImage({ name: f.name, url: URL.createObjectURL(f) });
                  }}
                />
              </label>
              {image && (
                <span className="inline-flex items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image.url} alt="" className="h-14 w-14 rounded-lg object-cover border border-ink-700" />
                  <button type="button" onClick={() => { URL.revokeObjectURL(image.url); setImage(null); }} className="text-xs text-ink-400 hover:text-ink-100">הסרה</button>
                </span>
              )}
              <span className="text-xs text-ink-500">לא חובה — אפשר גם לבחור סמל אחר כך או לשלוח בוואטסאפ.</span>
            </div>
            <Field label="תיאור" optional hint="שם היחידה, טקסט שיופיע, שם או מספר אישי">
              <Textarea rows={2} value={text} onChange={(e) => setText(e.target.value.slice(0, 300))} placeholder="למשל: גדוד 51, עם השם של כל חייל" />
            </Field>
          </section>

          {/* 2. three products */}
          <section className="space-y-4">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-semibold text-lg"><span className="text-flame">2.</span> בחרו {KIT_PICK} מוצרים</h2>
              <span className={cn("text-sm font-bold", full ? "text-good" : "text-ink-400")}>נבחרו {picked.length}/{KIT_PICK}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {KIT_OPTIONS.map((o) => {
                const on = picked.includes(o.id);
                const locked = !on && full;
                const regular = priceOf({ id: o.productId, price: o.price, grams: o.grams, hours: o.hours, material: o.material, colors: o.colors ?? 1 });
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => toggle(o.id)}
                    aria-pressed={on}
                    disabled={locked}
                    className={cn(
                      "relative text-start rounded-2xl border overflow-hidden bg-ink-900 transition-all",
                      on ? "border-flame ring-2 ring-flame/40" : "border-ink-800 hover:border-ink-600",
                      locked && "opacity-40 cursor-not-allowed",
                    )}
                  >
                    {on && <span className="absolute top-2 left-2 z-10 h-7 w-7 rounded-full bg-flame text-white grid place-items-center"><Icon name="check" size={15} strokeWidth={3} /></span>}
                    {o.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={photoSrc(o.image)} alt={o.name} className="w-full aspect-square object-cover bg-ink-800" loading="lazy" />
                    ) : (
                      <div className="w-full aspect-square bg-ink-800 grid place-items-center">
                        {o.art && <ProductArt art={o.art} color="#9fe3b8" size={96} />}
                      </div>
                    )}
                    <div className="p-3">
                      <div className="font-bold text-sm leading-snug">{o.name}</div>
                      <div className="mt-1 flex items-baseline gap-2">
                        <span className="font-mono font-black text-flame text-lg"><bdi dir="ltr">{fmtILS(o.kitPrice)}</bdi></span>
                        {regular > o.kitPrice && <span className="font-mono text-xs text-ink-500 line-through"><bdi dir="ltr">{fmtILS(regular)}</bdi></span>}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* 3. people + summary */}
        <aside className="lg:sticky lg:top-24 rounded-2xl border border-ink-800 bg-ink-900 p-5 space-y-5">
          <div>
            <h2 className="font-semibold text-lg"><span className="text-flame">3.</span> לכמה אנשים?</h2>
            <div className="mt-3 flex items-center gap-3" dir="ltr">
              <button type="button" aria-label="פחות" onClick={() => { setAdded(false); setPeople((n) => Math.max(1, n - 1)); }} className="h-11 w-11 rounded-xl border border-ink-700 grid place-items-center hover:border-ink-500"><Icon name="minus" size={16} /></button>
              <input
                type="number"
                min={1}
                max={300}
                value={people}
                onChange={(e) => { setAdded(false); setPeople(Math.max(1, Math.min(300, Number(e.target.value) || 1))); }}
                className="h-11 w-20 text-center rounded-xl bg-ink-950 border border-ink-700 font-mono font-bold text-lg"
                aria-label="מספר אנשים"
              />
              <button type="button" aria-label="יותר" onClick={() => { setAdded(false); setPeople((n) => Math.min(300, n + 1)); }} className="h-11 w-11 rounded-xl border border-ink-700 grid place-items-center hover:border-ink-500"><Icon name="plus" size={16} /></button>
            </div>
          </div>

          <dl className="text-sm space-y-1.5">
            <div className="flex justify-between"><dt className="text-ink-400">ערכה אחת</dt><dd className="font-mono"><bdi dir="ltr">{fmtILS(perKit)}</bdi></dd></div>
            <div className="flex justify-between"><dt className="text-ink-400">× אנשים</dt><dd className="font-mono">{people}</dd></div>
            <div className="flex justify-between items-baseline pt-2 border-t border-ink-800">
              <dt className="font-bold">סה״כ</dt>
              <dd className="font-mono font-black text-2xl text-flame"><bdi dir="ltr">{fmtILS(total)}</bdi></dd>
            </div>
          </dl>

          {/* Gifts: one per ₪100, with the next one in sight. */}
          <div className="rounded-xl border border-[#6aa8ff]/40 bg-[#6aa8ff]/10 p-3 space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-[#9cc5ff]">
              <Icon name="gift" size={16} />
              {gifts ? `${gifts} ${gifts === 1 ? "מתנה" : "מתנות"} מאיתנו` : "מתנה מאיתנו על כל ₪100"}
            </div>
            <div className="h-2 rounded-full bg-ink-800 overflow-hidden">
              <div className="h-full bg-[#6aa8ff] transition-[width] duration-300" style={{ width: `${Math.min(100, ((total % GIFT.threshold) / GIFT.threshold) * 100)}%` }} />
            </div>
            <div className="text-xs text-ink-300">
              {total ? <>עוד <bdi dir="ltr">{fmtILS(toNext)}</bdi> למתנה {gifts ? "הבאה" : "הראשונה"} — {GIFT.title}</> : "בחרו מוצרים כדי להתחיל"}
            </div>
          </div>

          <button
            type="button"
            onClick={add}
            disabled={!full}
            className={cn("w-full h-12 rounded-xl font-black text-base flex items-center justify-center gap-2 transition-colors", added ? "bg-good text-ink-950" : "btn-shiny disabled:opacity-40 disabled:cursor-not-allowed")}
          >
            {added ? <><Icon name="check" size={18} strokeWidth={3} /> נוסף לסל</> : full ? <><Icon name="plus" size={18} /> הוספה לסל</> : `בחרו עוד ${KIT_PICK - picked.length}`}
          </button>
          {added && (
            <Link href="/contact" className="block text-center text-sm font-bold text-flame hover:underline">להמשך ההזמנה ←</Link>
          )}
        </aside>
      </div>

      {/* Phone: the total and the button stay in reach while choosing. */}
      {barOn && (
        <div className="lg:hidden fixed inset-x-0 bottom-0 z-30 border-t border-ink-800 bg-ink-950/95 backdrop-blur px-4 py-3 flex items-center gap-3">
          <div className="flex-1 min-w-0">
            <div className="font-mono font-black text-flame text-lg leading-none"><bdi dir="ltr">{fmtILS(total)}</bdi></div>
            <div className="text-[11px] text-ink-400 mt-1">
              {people} {people === 1 ? "ערכה" : "ערכות"}{gifts ? ` · ${gifts} ${gifts === 1 ? "מתנה" : "מתנות"}` : ""}
            </div>
          </div>
          <button type="button" onClick={add} disabled={!full} className="h-11 px-5 rounded-xl font-black btn-shiny disabled:opacity-40">
            {full ? "הוספה לסל" : `בחרו עוד ${KIT_PICK - picked.length}`}
          </button>
        </div>
      )}
    </div>
  );
}
