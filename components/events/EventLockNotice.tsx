"use client";
import Icon from "@/components/ui/Icon";
import { useNow } from "@/components/bf/BlackFridayBar";
import type { ShopEvent } from "@/lib/events";

const fmt = (d: Date) => d.toLocaleDateString("he-IL", { timeZone: "Asia/Jerusalem", day: "numeric", month: "numeric" });

/** Shown instead of "add to cart" on an event-only product outside its event. */
export default function EventLockNotice({ event: e }: { event: ShopEvent }) {
  const now = useNow(60_000);
  const coming = now != null && now < e.showFrom.getTime();
  return (
    <div className="p-3 rounded-xl border text-sm flex items-start gap-2" style={{ borderColor: `${e.colors.accent}66`, background: `${e.colors.accent}12` }}>
      <Icon name="clock" size={15} className="mt-0.5 shrink-0" />
      <span>
        מוצר מיוחד ל{e.name}.{" "}
        {coming ? <>אפשר להזמין אותו מ-<bdi dir="ltr">{fmt(e.showFrom)}</bdi>.</> : <>הוא יחזור בחג הבא.</>}
      </span>
    </div>
  );
}
