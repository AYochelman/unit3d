"use client";
import { cn } from "@/lib/cn";
import { fmtILS } from "@/lib/format";
import type { ModelVariant } from "@/lib/variants.generated";

const fmtH = (h: number) => {
  const m = Math.round(h * 60);
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}`;
};

/**
 * The print profiles the designer published, as MakerWorld shows them: each with
 * its own photo, name, weight and time. The first is the one the shelf price is
 * quoted on; the others show what they add (or save).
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
        גרסה: <span className="text-ink-100 font-normal">{index === 0 ? "כמו בתמונה" : `גרסה ${index + 1}`}</span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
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
                  {i === 0 ? "כמו בתמונה" : `גרסה ${i + 1}`}
                </div>
              )}
              {v.name && (
                <bdi dir="ltr" className="block text-[10px] leading-tight text-ink-300 line-clamp-2 text-left">{v.name}</bdi>
              )}
              <div className="text-[10px] text-ink-400">
                {v.colors > 1 ? `${v.colors} צבעים` : "צבע אחד"}
                {" · "}
                <bdi dir="ltr" className="font-mono">{v.g}g · {fmtH(v.h)}</bdi>
              </div>
              {d !== 0 && (
                <div className={cn("text-[11px] font-mono font-semibold", d > 0 ? "text-flame" : "text-good")}>
                  <bdi dir="ltr">{d > 0 ? `+${fmtILS(d)}` : `-${fmtILS(-d)}`}</bdi>
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
