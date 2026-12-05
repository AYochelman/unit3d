"use client";
import { cn } from "@/lib/cn";
import { fmtILS } from "@/lib/format";
import type { ModelVariant } from "@/lib/variants.generated";

const label = (i: number) => (i === 0 ? "כמו בתמונה" : `אפשרות ${i + 1}`);

/**
 * The print profiles the designer published, in plain words: photo, colours and
 * price. The first is the one the shelf price is quoted on; the others show what
 * they add (or save). Profile names and grams stay in the order text for the shop.
 */
export default function VariantPicker({
  variants, index, onPick, delta,
}: {
  variants: ModelVariant[];
  index: number;
  onPick: (i: number) => void;
  delta: (v: ModelVariant) => number;
}) {
  return (
    <div>
      <div className="text-xs font-bold text-ink-300 mb-2">
        בחרו גרסה: <span className="text-ink-100 font-normal">{label(index)}</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {variants.map((v, i) => {
          const d = i === 0 ? 0 : delta(v);
          return (
            <button
              key={`${v.id}-${i}`}
              type="button"
              aria-pressed={index === i}
              onClick={() => onPick(i)}
              className={cn(
                "rounded-xl border p-1.5 text-right transition-colors flex flex-col gap-1",
                index === i ? "border-flame bg-flame/10" : "border-ink-700 hover:border-ink-500",
              )}
            >
              {v.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`${v.image}?x-oss-process=image/resize,w_240/format,webp`}
                  alt=""
                  loading="lazy"
                  className="w-full aspect-square object-cover rounded-lg bg-ink-900"
                />
              ) : (
                <div className="w-full aspect-square rounded-lg bg-ink-900 flex items-center justify-center text-[10px] text-ink-500">
                  {label(i)}
                </div>
              )}
              <div className="text-xs font-semibold text-ink-100">{label(i)}</div>
              <div className="text-[11px] text-ink-400">{v.colors > 1 ? `${v.colors} צבעים` : "צבע אחד"}</div>
              <div className={cn("text-[11px] font-semibold", d > 0 ? "text-flame" : d < 0 ? "text-good" : "text-ink-400")}>
                {d === 0 ? (i === 0 ? "מחיר בסיס" : "אותו מחיר") : <bdi dir="ltr" className="font-mono">{d > 0 ? `+${fmtILS(d)}` : `-${fmtILS(-d)}`}</bdi>}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
