"use client";
import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import ProductArt from "@/components/ProductArt";
import Pill from "@/components/ui/Pill";
import Icon from "@/components/ui/Icon";
import { fmtILS } from "@/lib/format";
import { MATERIAL_BY_ID } from "@/lib/materials";
import { CATEGORY_LABEL } from "@/lib/products";
import { cn } from "@/lib/cn";
import { useAdminStore } from "@/lib/admin-store";
import { DEFAULT_MATERIAL } from "@/lib/inventory";
import { canPrint, startingMaterial } from "@/lib/offer";
import { useFilaments, useMaterials } from "@/lib/palette";
import { useLivePrice, useQuoteOnly } from "@/lib/live-price";
import { track } from "@/lib/analytics";
import { tilt } from "@/lib/pointer-motion";
import { clipSrc } from "@/lib/assets";
import { designHref, isPersonalizable } from "@/lib/designable";
import RestockModal from "@/components/RestockModal";
import Pager, { usePaged } from "@/components/Pager";
import { useEventOnlyIds } from "@/lib/use-events";
import type { MaterialId, Product, ProductArtId } from "@/lib/types";

/** One card in any listing. Products, fidgets and configurator picks all map onto this. */
export type ListingCard = {
  id: string;
  /** The catalogue id used for admin overrides — `id` may be prefixed for React keys. */
  itemId?: string;
  href: string;
  name: string;
  desc: string;
  price: number;
  size: string;
  time: string;
  /** Print weight / time — needed so the card can follow automatic pricing. */
  grams: number;
  hours: number;
  hue: number;
  art?: ProductArtId;
  image?: string;
  tag?: string;
  category: string;
  materialShort?: string;
  /** Which filament family it needs — drives the out-of-stock state. */
  material?: MaterialId;
  /** Deep link into /configurator. Set on anything the customer personalises. */
  designHref?: string;
  /** true = the shop sells this with the customer's own text on it. */
  personalizable?: boolean;
  colors: number;
  /** Separate printed pieces in one product — scales the handling cost. */
  pieces?: number;
  rating: number;
  orders: number;
  /** Downloads on the source platform — one of the signals every shelf is ordered by. */
  downloads?: number;
  isNew?: boolean;
  /** The shelf it sits on, so the ranking can ask whether it belongs there. */
  shelf?: string;
  /** How many photographs the product page can show. */
  shots?: number;
};

export function productToCard(p: Product): ListingCard {
  return {
    id: p.id,
    href: `/products/${p.id}`,
    name: p.name,
    desc: p.desc,
    price: p.price,
    size: p.size,
    time: p.time,
    grams: p.grams,
    hours: p.hours,
    hue: p.hue,
    art: p.art,
    image: p.image,
    tag: p.tag,
    category: CATEGORY_LABEL[p.category],
    materialShort: p.material ? MATERIAL_BY_ID[p.material].short : undefined,
    material: p.material,
    designHref: designHref(p),
    personalizable: isPersonalizable(p),
    colors: p.colors ?? (p.ams ? 2 : 1),
    pieces: p.pieces,
    rating: p.rating ?? 4.8,
    orders: p.orders ?? 0,
    downloads: p.downloads,
    isNew: p.isNew,
    // The three the ranking needs and the card itself never shows: which
    // shelf it is on, how many photographs it has, and its name for matching
    // when the model carries no tags. Set here so every shelf gets them from
    // the one function they all build their cards with.
    shelf: p.category,
    shots: p.images?.length ?? (p.image ? 1 : 0),
  };
}

export function ListingCardView({ c }: { c: ListingCard }) {
  const stock = useAdminStore((s) => s.stock);
  const [askRestock, setAskRestock] = useState(false);
  // The designer's clip, where one exists. It plays while the pointer is on
  // the card and rewinds when it leaves — the way MakerWorld shows a fidget
  // actually clicking, which no still photograph manages.
  const clip = clipSrc(c.itemId ?? c.id);
  const clipEl = useRef<HTMLVideoElement>(null);
  const hover = clip
    ? {
        onMouseEnter: () => clipEl.current?.play().catch(() => {}),
        onMouseLeave: () => {
          const v = clipEl.current;
          if (!v) return;
          v.pause();
          v.currentTime = 0;
        },
      }
    : {};
  const materials = useMaterials();
  const palette = useFilaments();
  const material = c.material ?? DEFAULT_MATERIAL;
  // A silk model is not out of stock while plain PLA is on the shelf.
  const inStock = canPrint(materials, stock, palette, material);
  // What the waiting list should actually name if it IS out.
  const wouldUse = startingMaterial(materials, stock, palette, material);
  // The shelf price follows /admin, so a margin change moves every card at once.
  // Priced in ONE colour, like the product page opens. `c.colors` is what the
  // photograph shows; pricing the card by it put the multi-colour price on
  // the shelf and a lower one-colour price on the page behind it.
  const priceable = { id: c.itemId ?? c.id, price: c.price, grams: c.grams, hours: c.hours, material, colors: 1, pieces: c.pieces };
  const price = useLivePrice(priceable);
  // Heavy pieces are quoted, not priced — see MADE_TO_ORDER_FROM.
  const quoteOnly = useQuoteOnly(priceable);

  const shell =
    cn(
      "group flex flex-col rounded-2xl bg-ink-900 border border-ink-800 overflow-hidden text-right",
      "transition-[transform,border-color,box-shadow] duration-300 ease-smooth",
      "hover:border-ink-700 hover:-translate-y-1 hover:shadow-[0_10px_30px_-12px_rgba(8,154,71,0.35)]",
      // A keyboard user gets the same signal as a mouse user: the card lifts
      // when anything inside it takes focus, not only when a pointer is over it.
      "focus-within:border-flame/50 focus-within:-translate-y-1",
      // On a touch screen there is no hover at all, so the press IS the feedback.
      "active:translate-y-0 active:scale-[0.99]",
      "motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:focus-within:translate-y-0 motion-reduce:active:scale-100",
    );


  const body = (
    <>
      <div
        className="relative aspect-square flex items-center justify-center overflow-hidden"
        style={{
          background: `radial-gradient(circle at 50% 40%, hsla(${c.hue}, 70%, 50%, 0.22), transparent 60%), repeating-linear-gradient(45deg, rgba(255,255,255,0.04) 0 8px, rgba(255,255,255,0) 8px 16px)`,
        }}
      >
        {c.image ? (
          /* Full bleed. Letterboxed photos left the shop looking like a row of
             stamps on a striped board — the owner wants the picture and not
             its edges, so the image fills the square and is cropped from the
             centre, where the model sits in a product shot. */
          <>
            <Image src={c.image} alt={c.name} fill sizes="(max-width: 640px) 50vw, 25vw" className="object-cover object-center transition-transform duration-500 group-hover:scale-105" unoptimized />
            {clip && (
              <>
                <video
                  ref={clipEl}
                  className="absolute inset-0 h-full w-full object-cover opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                  src={clip}
                  muted
                  loop
                  playsInline
                  preload="none"
                  aria-hidden
                />
                {/* Says there is something to hover over, on a touch screen too. */}
                <span className="absolute bottom-2 left-2 z-[1] inline-flex items-center gap-1 rounded-md bg-ink-950/70 backdrop-blur px-1.5 py-0.5 text-[10px] font-semibold text-ink-100 group-hover:opacity-0 transition-opacity">
                  <Icon name="play" size={9} />
                  וידאו
                </span>
              </>
            )}
          </>
        ) : (
          <ProductArt art={c.art ?? "keychain"} hue={c.hue} size={150} className="transition-transform duration-500 group-hover:scale-105" />
        )}
        {c.tag && (
          <span className="absolute top-2 left-2">
            <Pill tone="flame" className="text-[10px] px-1.5 py-0.5">{c.tag}</Pill>
          </span>
        )}
        <span className="absolute top-2 right-2">
          <Pill tone="neutral" className="text-[10px] px-1.5 py-0.5">{c.category}</Pill>
        </span>
        {c.colors > 1 && (
          <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold border backdrop-blur bg-ink-950/75 text-ink-100 border-white/15">
            בתמונה <bdi dir="ltr" className="font-mono">{c.colors}</bdi> צבעים
          </span>
        )}
        {c.personalizable && (
          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-bold border backdrop-blur bg-flame/20 text-flame border-flame/50">
            <Icon name="sparkles" size={9} />
            עיצוב אישי
          </span>
        )}
      </div>
      <div className="p-3 flex flex-col flex-1">
        <h3 className="font-bold text-sm leading-tight" dir={/[א-ת]/.test(c.name) ? "rtl" : "ltr"}>{c.name}</h3>
        <p className="text-ink-400 text-xs leading-snug mt-1 line-clamp-2 min-h-[2.5rem]">{c.desc}</p>
        <div className="mt-2 flex items-center gap-2 font-mono text-[10px] text-ink-500" dir="ltr">
          <span>{c.size}</span>
          <span>·</span>
          <span>{c.time}</span>
          {c.materialShort && (
            <>
              <span>·</span>
              <span>{c.materialShort}</span>
            </>
          )}
        </div>
        <div className="mt-auto" />
      </div>
    </>
  );

  const priceRow = quoteOnly ? (
    <span className="text-flame text-sm font-bold">לפי הזמנה</span>
  ) : (
    <span className="inline-flex items-baseline gap-1">
      <span className="font-mono text-flame text-sm" dir="ltr">{fmtILS(price)}</span>
      {c.colors > 1 && <span className="text-[10px] text-ink-500">צבע אחד</span>}
    </span>
  );

  // Out of filament: the card greys out, says so, and opens the waiting list
  // instead of a product page you cannot order from.
  if (!inStock) {
    return (
      <>
        <button
          type="button"
          onClick={() => setAskRestock(true)}
          className={cn(shell, "h-full relative grayscale opacity-60 hover:opacity-90")}
        >
          {body}
          <div className="px-3 pb-3 flex items-center justify-between">
            {priceRow}
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink-400">
              <Icon name="clock" size={12} />
              עדכנו אותי
            </span>
          </div>
          <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center px-2">
            <span className="inline-block px-2.5 py-1 rounded-lg bg-ink-950/85 border border-ink-700 text-[11px] font-bold text-ink-100 backdrop-blur">
              המוצר אינו זמין כרגע
            </span>
          </span>
        </button>
        <RestockModal
          open={askRestock}
          onClose={() => setAskRestock(false)}
          itemId={c.itemId ?? c.id}
          itemName={c.name}
          material={wouldUse}
        />
      </>
    );
  }

  /*
   * Personalised products: the card opens the product page, the button opens
   * the designer.
   *
   * Tapping the photograph used to only mark the card as "picked" — no
   * navigation, and on a phone not even a visible change, because the label
   * that was supposed to swap to "המשך לעיצוב" is `hidden sm:inline`. On 55 of
   * the catalogue's products a tap therefore did nothing at all, which reads as
   * a broken card rather than as a question being asked.
   *
   * The original caution still stands and is still honoured: being dropped
   * inside an editor because you touched a picture IS a bigger jump than
   * opening a page. So the picture now does what it does on every other card —
   * opens the details — and the designer stays its own deliberate click.
   *
   * The two links are siblings, never nested: an <a> inside an <a> is invalid
   * and the inner one stops working.
   */
  if (c.personalizable && c.designHref) {
    return (
      <div className={cn(shell, "h-full")} {...hover} {...tilt()}>
        <Link href={c.href} className="flex flex-col flex-1" onClick={() => track("product_open", { id: c.id, name: c.name })}>
          {body}
        </Link>
        <div className="px-3 pb-3 flex items-center justify-between gap-1.5">
          {priceRow}
          <Link
            href={c.designHref}
            onClick={() => track("configurator_open", { id: c.id, name: c.name })}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold border transition-colors bg-flame/15 text-flame border-flame/40 hover:bg-flame-600 hover:text-white"
          >
            <span className="hidden sm:inline">עצב עכשיו</span>
            <span className="sm:hidden">עצב</span>
            <Icon name="arrowLeft" size={11} />
          </Link>
        </div>
      </div>
    );
  }

  // An ordinary product opens on one click. Only the designer asks first —
  // being dropped into an editor is a bigger jump than opening a page.
  return (
    <Link href={c.href} className={cn(shell, "h-full")} onClick={() => track("product_open", { id: c.id, name: c.name })} {...hover} {...tilt()}>
      {body}
      <div className="px-3 pb-3 flex items-center justify-between">
        {priceRow}
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink-300 group-hover:text-flame transition-colors">
          {quoteOnly ? "בקש הצעה" : "לפרטים"}
          <Icon name="arrowLeft" size={12} />
        </span>
      </div>
    </Link>
  );
}

/**
 * Out-of-stock products wait at the end of the shelf (owner, 30.11).
 *
 * A stable split, not a sort: everything keeps its order within the in-stock
 * part and within the out-of-stock part, so the moment a spool is back (the
 * stock map in /admin) the product is back in exactly the place the shelf's
 * own order gives it. Done here, before paging, so it applies to every shelf
 * that renders through ProductGrid.
 */
export function useInStockFirst<T>(items: T[], materialOf: (t: T) => MaterialId | undefined): T[] {
  const stock = useAdminStore((s) => s.stock);
  const materials = useMaterials();
  const palette = useFilaments();
  return useMemo(() => {
    const ok: T[] = [];
    const out: T[] = [];
    for (const it of items) (canPrint(materials, stock, palette, materialOf(it) ?? DEFAULT_MATERIAL) ? ok : out).push(it);
    return out.length ? [...ok, ...out] : items;
    // materialOf is a plain accessor; the inputs that change are the rest.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, stock, materials, palette]);
}

export default function ProductGrid({ cards, showEventOnly = false }: { cards: ListingCard[]; showEventOnly?: boolean }) {
  // Event-only products live on their event page and nowhere else (lib/events.ts).
  const eventOnly = useEventOnlyIds();
  const visible = useMemo(
    () => (showEventOnly || !eventOnly.size ? cards : cards.filter((c) => !eventOnly.has(c.itemId ?? c.id))),
    [cards, eventOnly, showEventOnly],
  );
  const ordered = useInStockFirst(visible, (c) => c.material);
  const { shown, at, pages, go } = usePaged(ordered);

  if (!visible.length) {
    // An empty shelf still leads somewhere: anything can be printed to order.
    return (
      <div className="text-center py-16 space-y-4">
        <p className="text-ink-400">אין מוצרים שמתאימים לסינון הזה.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/configurator" className="inline-flex items-center gap-2 rounded-xl bg-flame px-5 py-3 font-bold text-white hover:bg-flame-600 transition-colors">
            <Icon name="sparkles" size={18} />
            לעצב משהו משלך
          </Link>
          <Link href="/contact" className="inline-flex items-center gap-2 rounded-xl border border-ink-700 px-5 py-3 font-semibold text-ink-200 hover:border-flame hover:text-flame transition-colors">
            לבקש הדפסה לפי הזמנה
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {shown.map((c) => (
          <ListingCardView key={c.id} c={c} />
        ))}
      </div>
      <Pager at={at} pages={pages} go={go} />
    </>
  );
}
