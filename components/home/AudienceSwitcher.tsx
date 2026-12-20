"use client";
import Link from "next/link";
import { useLivePricer } from "@/lib/live-price";
import { CONFIG_PRODUCT_BY_ID } from "@/lib/products";
import { UNIT_FORMS, unitFormItemId } from "@/lib/unitForms";
import SectionHead from "@/components/ui/SectionHead";
import Icon from "@/components/ui/Icon";
import { cn } from "@/lib/cn";
import type { IconName } from "@/components/ui/Icon";

type Card = {
  lane: string;
  iconKey: IconName;
  title: string;
  desc: string;
  tags: string[];
  cta: string;
  href: string;
  highlight?: boolean;
};

const B2B_FROM = 36;

const CARDS: Card[] = [
  {
    lane: "מסלול 01 · פרטי",
    iconKey: "sparkles",
    title: "אני מזמין בשבילי",
    desc: "מתנה, פיגורה, חלק חילוף, פידג'ט, או כל רעיון שיש לך בראש.",
    tags: ["טרנדי כרגע", "פידג'טים", "מתנות", "לבית"],
    cta: "מה חם עכשיו",
    href: "/trendy",
  },
  {
    lane: "מסלול 02 · חיילים",
    iconKey: "shieldMini",
    title: "אני חייל/ת",
    desc: "סמל היחידה שלך כמחזיק מפתחות, פסל, או מתנה לטקס.",
    tags: ["סמלי יחידה", "מתנות לטקס", "כמויות פלוגה"],
    cta: "ראה סמלי יחידות",
    href: "/catalog",
    highlight: true,
  },
  {
    lane: "מסלול 03 · עסקים",
    iconKey: "building",
    title: "אני מזמין לחברה",
    desc: "מתנות לעובדים, פרסים פנימיים, ערכות קליטה. מ-10 יחידות ומעלה.",
    tags: ["ערכות קליטה", "פרסים", "מחירון מדורג", "חשבונית מס"],
    cta: "קבל הצעת מחיר",
    href: "/b2b",
  },
];

export default function AudienceSwitcher() {
  // Live prices (owner, 20.12: "from" price on each card), so a price change in /admin moves these too.
  const priceOf = useLivePricer();
  const k = CONFIG_PRODUCT_BY_ID.name_keychain;
  const keychain = priceOf({ id: "cfg-name_keychain", price: k.basePrice, grams: k.grams, hours: k.hours, material: k.material });
  const soldier = Math.min(...UNIT_FORMS.map((f) => priceOf({ id: unitFormItemId(f.id), price: f.price, grams: f.grams, hours: f.hours, material: f.material, colors: f.colors })));
  // B2B_FROM mirrors the 50-200 tier on /b2b.
  const fromPrice: Record<string, string> = {
    "מסלול 01 · פרטי": `מחזיק עם שם החל מ־${keychain} ש״ח`,
    "מסלול 02 · חיילים": `החל מ־${soldier} ש״ח`,
    "מסלול 03 · עסקים": `החל מ־${B2B_FROM} ש״ח ליחידה, מ־50 יחידות`,
  };
  return (
    <section className="py-12 md:py-16">
      <div className="max-w-7xl mx-auto px-6 md:px-10">
        <SectionHead
          eyebrow="בשבילך · בשביל היחידה · בשביל החברה"
          title="מי שולח את הבקשה?"
        />
        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-5">
          {CARDS.map((c) => (
            <Link
              key={c.lane}
              href={c.href}
              className={cn(
                "group relative flex flex-col gap-4 p-7 rounded-2xl border transition-colors duration-200 ease-smooth",
                c.highlight
                  ? "bg-gradient-to-bl from-flame/10 via-ink-900 to-ink-900 border-flame/30 hover:shadow-glow"
                  : "bg-ink-900 border-ink-800 hover:border-ink-700 hover:shadow-soft",
              )}
            >
              <div className="font-mono text-[10px] tracking-widest uppercase text-ink-400">
                {c.lane}
              </div>
              <div
                className={cn(
                  "inline-flex items-center justify-center h-14 w-14 rounded-xl border",
                  c.highlight
                    ? "bg-flame/15 border-flame/30 text-flame"
                    : "bg-ink-800 border-ink-700 text-ink-200",
                )}
              >
                <Icon name={c.iconKey} size={26} />
              </div>
              <h3 className="text-xl md:text-2xl font-extrabold tracking-tight">
                {c.title}
              </h3>
              <p className="text-ink-300 text-sm leading-relaxed">{c.desc}</p>
              <div className="text-base font-bold text-ink-50">{fromPrice[c.lane]}</div>
              <div className="flex flex-wrap gap-1.5">
                {c.tags.map((t) => (
                  <span
                    key={t}
                    className="text-[11px] px-2 py-1 rounded-full bg-ink-800/80 border border-ink-700 text-ink-300"
                  >
                    {t}
                  </span>
                ))}
              </div>
              <div className="mt-auto inline-flex items-center gap-2 text-flame font-semibold text-sm pt-2">
                <span>{c.cta}</span>
                <Icon
                  name="arrowLeft"
                  size={16}
                  className="transition-transform group-hover:-translate-x-1"
                />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
