"use client";
import { ProximityH1, ProximityH2 } from "@/components/ui/variable-font-cursor-proximity";
import { useNow, usePhase } from "@/components/bf/BlackFridayBar";
import { BF, bfForced, bfPhase } from "@/lib/black-friday";
import { useState } from "react";
import Link from "next/link";
import Icon from "@/components/ui/Icon";
import Pill from "@/components/ui/Pill";
import ProductArt from "@/components/ProductArt";
import { Field, Input } from "@/components/ui/Field";
import { useFilaments } from "@/lib/palette";
import { MATERIAL_BY_ID } from "@/lib/materials";
import { useMaterials } from "@/lib/palette";
import { nearestColor, offeredColors, offeredMaterials, otherFinishColors, startingColor, startingMaterial } from "@/lib/offer";
import { filamentsFor } from "@/lib/palette";
import { PRODUCT_BY_ID, CATEGORY_LABEL } from "@/lib/products";
import AdminCostPanel from "@/components/AdminCostPanel";
import AdminUnlock from "@/components/AdminUnlock";
import ShelfMover from "@/components/admin/ShelfMover";
import EventPicker from "@/components/events/EventPicker";
import EventLockNotice from "@/components/events/EventLockNotice";
import { useEventLock } from "@/lib/use-events";
import { CATEGORY_TO_SHELF, IMPORTED } from "@/lib/imported";
import DesignerCredit from "@/components/DesignerCredit";
import ShippingEstimate from "@/components/ShippingEstimate";
import RestockModal from "@/components/RestockModal";
import { isColorInStock, isMaterialInStock } from "@/lib/inventory";
import ReviewForm from "@/components/ReviewForm";
import BodyClass from "@/components/ui/BodyClass";
import { useAdminStore } from "@/lib/admin-store";
import ModelDownload from "@/components/admin/ModelDownload";
import ProductClip from "@/components/ProductClip";
import ProductGallery from "@/components/ProductGallery";
import SafetyNote, { isSmallParts } from "@/components/SafetyNote";
import BackLink, { SHELVES, backLabel } from "@/components/BackLink";
import { modelSourceById } from "@/lib/model-source";
import { amsUnitPlate, estimateCost } from "@/lib/costing";
import { suggestPrice } from "@/lib/imported";
import { SCALE_LABEL, SCALE_STEPS, scaleExtra } from "@/lib/personalize";
import { useLivePrice, useQuoteOnly } from "@/lib/live-price";

import { useOrderStore } from "@/lib/order-store";
import { fmtILS } from "@/lib/format";
import { BULK_NOTE, bulkDiscount, lineTotal } from "@/lib/pricing";
import { fmtHours } from "@/lib/costing";
import { cn } from "@/lib/cn";
import type { MaterialId } from "@/lib/types";
import ColorSwatch from "@/components/ui/ColorSwatch";
import OtherFinishColors from "@/components/OtherFinishColors";
import { ColorModeCards, PhotoColorsBadge, SingleColorNote, photoAmsColors } from "@/components/ColorMode";
import CheaperOptions from "@/components/CheaperOptions";
import VariantPicker from "@/components/VariantPicker";
import type { ModelVariant } from "@/lib/variants.generated";

/** MakerWorld plates have no names, so sizes are named by their order. */
const PLATE_LABEL = ["קטן", "בינוני", "גדול", "ענק"];

const AMS_OPTIONS = [
  { colors: 2, label: "2 צבעים", surcharge: 15 },
  { colors: 3, label: "3 צבעים", surcharge: 25 },
  { colors: 4, label: "4 צבעים", surcharge: 35 },
] as const;

/** Read at the click, not during render: the clock is not render state. */
const bfLiveAtClick = () => bfPhase(Date.now(), bfForced()) === "live";

export default function ProductDetailClient({ id, variants }: { id: string; variants?: ModelVariant[] }) {
  // The built-in palette plus any spool the owner added in /admin.
  const FILAMENTS = useFilaments();
  // An event-only product outside its event: explained, not sold.
  const eventLock = useEventLock(id);
  const ALL_MATERIALS = useMaterials();
  const p = PRODUCT_BY_ID[id];
  const addItem = useOrderStore((s) => s.addItem);
  const cartCount = useOrderStore((s) => s.items.length);
  const adminUnlocked = useAdminStore((s) => s.unlocked);
  const override = useAdminStore((s) => s.overrides[id]);

  // The colour the model's own photograph was printed in, matched to the
  // nearest spool we sell. A model whose source names no colour gets no
  // recommendation — the row is simply what is on the shelf.
  const recommendedColor = nearestColor(FILAMENTS, p?.defaultColor);
  // Until the customer picks for himself the page lands on something we can
  // actually print today; once he has chosen, his choice stands even if the
  // spool is empty — he may well want to wait for it.
  /**
   * Every photograph the model has, cover first.
   *
   * A single picture undersells most of these — the designer publishes the
   * thing held, printed in three colours and next to a coin for scale, and the
   * shop was showing one of them.
   */
  const shots = p?.images?.length ? p.images : p?.image ? [p.image] : [];
  const [shot, setShot] = useState(0);
  const hero = shots[Math.min(shot, Math.max(0, shots.length - 1))];

  const [pickedColor, setPickedColor] = useState<string | null>(null);
  const [pickedMaterial, setPickedMaterial] = useState<MaterialId | null>(null);
  const [amsOn, setAmsOn] = useState(false);
  const [amsColors, setAmsColors] = useState<2 | 3 | 4>(2);
  const [engrave1, setEngrave1] = useState("");
  const [engrave2, setEngrave2] = useState("");
  const [optionId, setOptionId] = useState(p?.options?.items[0]?.id);
  // Lightest plate first, so the price the customer lands on is the cheapest one.
  const [plateIdx, setPlateIdx] = useState(0);
  const [varIdx, setVarIdx] = useState(0);
  const [scale, setScale] = useState<number>(0);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [askRestock, setAskRestock] = useState(false);
  const stock = useAdminStore((s) => s.stock);
  const settings = useAdminStore((s) => s.settings);

  // What we can actually print, and what to land on. The model's own material
  // and colour stay on the list as the recommendation; the rest of each list is
  // what is on the shelf. Substitution never crosses a material family.
  const wantMaterial: MaterialId = p?.material ?? "pla_plus";
  const materialChoices = offeredMaterials(ALL_MATERIALS, stock, FILAMENTS, wantMaterial);
  const material: MaterialId =
    pickedMaterial ?? startingMaterial(ALL_MATERIALS, stock, FILAMENTS, wantMaterial);
  // A colour picked on one finish that this finish does not have would leave
  // the page unsellable on a colour it no longer shows — drop it, land fresh.
  const setMaterial = (m: MaterialId) => {
    setPickedMaterial(m);
    if (pickedColor && !isColorInStock(stock, m, pickedColor)) setPickedColor(null);
    else if (pickedColor && !filamentsFor(FILAMENTS, m).some((c) => c.id === pickedColor)) setPickedColor(null);
  };
  // The row is this finish's stock only; colours that exist only on a sibling
  // finish sit on their own "also on PLA" line and switching is explicit.
  const colorChoices = offeredColors(FILAMENTS, stock, material, recommendedColor)
    .map((c) => ({ color: c, material }));
  const otherFinishes = otherFinishColors(FILAMENTS, stock, materialChoices, material);
  const colorId = pickedColor ?? startingColor(FILAMENTS, stock, material, recommendedColor);
  const setColorId = setPickedColor;

  // Hooks run before the "not found" bail-out, so this uses safe fallbacks.
  const priceable = {
    id,
    price: p?.price ?? 0,
    grams: p?.grams ?? 0,
    hours: p?.hours ?? 0,
    material,
    // Single-colour base; the AMS surcharge below carries the extra colours.
    colors: 1,
    pieces: p?.pieces,
  };
  const basePrice = useLivePrice(priceable);
  // A piece this heavy is quoted, not sold off a shelf — see MADE_TO_ORDER_FROM.
  const quoteOnly = useQuoteOnly(priceable);

  if (!p) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-24 text-center text-ink-400">
        מוצר לא נמצא.{" "}
        <Link href="/pets" className="text-flame underline">חזרה לחנות</Link>
      </div>
    );
  }

  // Several models are published in more than one size. The shop quotes the
  // smallest, and picking a bigger one adds what it actually costs.
  // A published version (MakerWorld profile) replaces the size list when there is one.
  const variant = variants?.[varIdx];
  const variantMulti = !!variant && variant.colors > 1;
  const est = (g: number, h: number, c: number) => estimateCost({ grams: g, hours: h, material, colors: c, purged: true }, settings).recommendedPrice;
  const variantDelta = (v: ModelVariant) => Math.ceil(est(v.g, v.h, v.colors) - est(variants![0].g, variants![0].h, variants![0].colors));
  const variantExtra = variant && varIdx > 0 ? variantDelta(variant) : 0;
  const plates = variants ? [] : p.plates ?? [];
  const plate = plates[Math.min(plateIdx, Math.max(0, plates.length - 1))];
  const plateExtra =
    plate && plates.length > 1
      ? Math.max(0, suggestPrice(plate.g, plate.h, 1) - suggestPrice(plates[0].g, plates[0].h, 1))
      : 0;

  const pickedG = variant?.g ?? plate?.g ?? p.grams;
  const pickedH = variant?.h ?? plate?.h ?? p.hours;
  const scaleRatio = scale > 0 && pickedG > 0 ? (pickedG + scale) / pickedG : 1;
  const scaleAdd = scaleExtra(pickedG, pickedH, scale);
  const color = FILAMENTS.find((f) => f.id === colorId) ?? FILAMENTS[0];
  const mat = MATERIAL_BY_ID[material];
  const option = p.options?.items.find((o) => o.id === optionId);
  // A flat +15 / +25 / +35 cannot pay for an AMS plate: Iron Man is 3h23 and
  // 64g in one colour against 35h47 and 385g in four. The surcharge is the
  // difference between what the two plates are worth under the admin's own
  // cost model, so the price follows /admin instead of a guess.
  const amsExtra = (colors: number): number => {
    const flat = AMS_OPTIONS.find((o) => o.colors === colors)!.surcharge;
    if (!p?.hoursAms || !p?.gramsAms) return flat;
    const one = estimateCost({ grams: p.grams, hours: p.hours, material, colors: 1 }, settings).recommendedPrice;
    const unit = amsUnitPlate(p.grams, p.hours, p.gramsAms, p.hoursAms, p.colors ?? 1, settings);
    const many = estimateCost({ ...unit, material, colors, purged: true }, settings).recommendedPrice;
    return Math.max(flat, Math.ceil(many - one));
  };
  const amsSurcharge = amsOn && !variantMulti ? amsExtra(amsColors) : 0;
  // How many filaments the photographed print used (the designer's own slice).
  const photoColors = p.colors ?? 1;
  // Only the DELTA from the product's own default material is a surcharge —
  // the listed catalogue price already includes that default.
  const baseMatAdd = MATERIAL_BY_ID[p.material ?? "pla"].priceAdd;
  const matSurcharge = Math.max(0, mat.priceAdd - baseMatAdd);
  const unitPrice = basePrice + variantExtra + plateExtra + scaleAdd + matSurcharge + (option?.priceAdd ?? 0) + amsSurcharge;
  // Same quantity tier as the cart (lib/pricing.ts), so 5 units cost the
  // same whether chosen here or raised to 5 inside the cart.
  const total = lineTotal(unitPrice, qty);

  // An AMS print is a different plate: MakerWorld publishes its own weight and
  // time for it, and they are far higher than the single-colour ones. Costing
  // the AMS option off the plain figures is how a two-colour job gets underpriced.
  const amsUnit = amsOn && !variantMulti && varIdx === 0 && p.gramsAms && p.hoursAms ? amsUnitPlate(p.grams, p.hours, p.gramsAms, p.hoursAms, p.colors ?? 1, settings) : null;
  const grams = override?.grams ?? Math.round((amsUnit ? amsUnit.grams : pickedG) * scaleRatio);
  const hours = override?.hours ?? (amsUnit ? amsUnit.hours : pickedH) * scaleRatio;
  // Show the customer the time for the plate they actually chose.
  const timeLabel = amsUnit ? fmtHours(amsUnit.hours) : variant ? fmtHours(variant.h) : plate ? fmtHours(plate.h) : p.time;

  // Availability follows the filament we actually have on the shelf.
  const matInStock = isMaterialInStock(stock, material, filamentsFor(FILAMENTS, material));
  const colorInStock = isColorInStock(stock, material, colorId);
  const sellable = matInStock && colorInStock;

  // Back to the shelf the product actually sits on, not the one it nearly fits.
  const BACK_BY_CATEGORY: Partial<Record<typeof p.category, string>> = {
    pets: "/pets", statues: "/statues", screen: "/screen", smoke: "/smoke", trendy: "/trendy", b2b: "/b2b",
    home: "/home", office: "/office",
  };
  const backHref = BACK_BY_CATEGORY[p.category] ?? "/home";
  const source = p.category === "pets" ? "pets" : "office";

  const showBuyBar = sellable && !quoteOnly && !eventLock;

  const handleAdd = () => {
    const lines = [
      ...(variant ? [`גרסה: ${varIdx === 0 ? "כמו בתמונה" : `${varIdx + 1}${variant.name ? ` (${variant.name})` : ""}`}${variantMulti ? ` · ${variant.colors} צבעים` : ""}`] : []),
      `גודל: ${p.size}`,
      `זמן הדפסה: ${timeLabel}`,
      `חומר: ${mat.name}`,
      `צבע: ${color.name}`,
    ];
    if (option) lines.push(`${p.options!.label}: ${option.label}`);
    if (p.engraving && engrave1) lines.push(`${p.engraving.label}: "${engrave1}"`);
    if (p.engraving?.second && engrave2) lines.push(`${p.engraving.second.label}: "${engrave2}"`);
    if (amsOn && !variantMulti) lines.push(`AMS ${amsColors} צבעים (+${fmtILS(amsSurcharge)})`);
    if (qty > 1) lines.push(`כמות: ${qty}`);
    // Ordered during Black Friday: the limited edition, one more item on us.
    if (id === "mystery-box" && bfLiveAtClick()) {
      lines.push(`מהדורת בלאק פריידי: פריט נוסף עלינו (${BF.mysteryItems + 1} פריטים)`);
    }
    addItem({
      title: p.name + (qty > 1 ? ` × ${qty}` : ""),
      summary: lines,
      price: total,
      source,
      meta: { productId: id, variantId: variant?.id, colorId, material, amsOn, amsColors, engrave1, engrave2, optionId, qty, baseUnitPrice: unitPrice },
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 2500);
  };

  return (
    <div className="pd-root max-w-7xl mx-auto px-6 md:px-10 py-8 md:py-12">
      {added && (
        <div className="fixed top-20 inset-x-0 flex justify-center z-50 pointer-events-none">
          <div style={{ transformOrigin: "top center" }} className="m-pop inline-flex items-center gap-2 bg-good text-ink-950 px-5 py-2.5 rounded-full shadow-xl font-semibold text-sm">
            <Icon name="check" size={16} strokeWidth={3} />
            נוסף לסל · {cartCount} {cartCount === 1 ? "פריט" : "פריטים"}
            <Link href="/contact" className="pointer-events-auto underline opacity-80 hover:opacity-100 mr-1">לסל</Link>
          </div>
        </div>
      )}

      <BackLink href={backHref} label={backLabel(SHELVES[backHref] ?? "חנות")} />

      <div className="grid lg:grid-cols-[1fr_420px] gap-8 lg:gap-14 items-start">
        {/* The photograph, on a neutral ground — the chosen colour is named by
            the swatch, never painted over the picture. */}
        <div className="lg:sticky lg:top-24">
          <ProductGallery
            images={shots}
            alt={p.name}
            index={Math.min(shot, Math.max(0, shots.length - 1))}
            onIndexChange={setShot}
            fallback={
              <div className="absolute inset-0 flex items-center justify-center" style={{ background: "#06150e" }}>
                <ProductArt art={p.art} color={color.hex} size={360} className="max-w-[80%] h-auto drop-shadow-2xl" />
              </div>
            }
          >
            <div className="pointer-events-none absolute top-3 right-3 z-20 flex flex-col gap-1.5">
              <Pill tone="neutral" className="text-[10px]">{CATEGORY_LABEL[p.category]}</Pill>
              {p.tag && <Pill tone="flame" className="text-[10px]">{p.tag}</Pill>}
              <PhotoColorsBadge photoColors={hero ? photoColors : 1} amsOn={amsOn} amsColors={amsColors} />
            </div>
            {/* Top corner, not bottom: the bottom of the frame is the strip of
                thumbnails now. */}
            <div className="pointer-events-none absolute top-3 left-3 z-20 flex flex-col items-end gap-1.5">
              <div className="flex items-center gap-1.5 bg-ink-950/70 backdrop-blur px-2 py-1 rounded-full">
                <span className="h-3.5 w-3.5 rounded-full border border-white/20" style={{ backgroundColor: color.hex }} />
                <span className="text-[10px] font-mono text-ink-200">{color.name} · {mat.short}</span>
              </div>
              {(p.engraving && engrave1) && (
                <div className="font-mono text-[11px] text-ink-100 bg-ink-950/70 backdrop-blur px-2 py-1 rounded-full">
                  „{engrave1}”
                </div>
              )}
            </div>
          </ProductGallery>

          {/* Renders only when the shop holds a clip for this model. */}
          <ProductClip id={p.id} name={p.name} />

          {!hero && (
            <p className="mt-2 text-[11px] text-ink-500 text-center">איור סכמטי. תמונות של הדפסות אמיתיות יתווספו לכל מוצר.</p>
          )}
        </div>

        {/* Config panel */}
        <div className="flex flex-col gap-5">
          <div>
            <div className="pd-eyebrow text-xs font-semibold tracking-wider text-ink-400 mb-1.5">{CATEGORY_LABEL[p.category]}</div>
            {p.id === "mystery-box" && <MysteryBfBadge />}
            <ProximityH1 className="pd-title text-2xl md:text-3xl font-semibold tracking-tightest leading-tight">{p.name}</ProximityH1>
            <p className="mt-2 text-ink-300 text-body">{p.desc}</p>
            {(() => {
              const src = IMPORTED.find((m) => m.id === p.id);
              return src ? <DesignerCredit creator={src.creator} license={src.license} sourceUrl={src.sourceUrl} /> : null;
            })()}

            {/* Credit for an imported design. CC-BY asks for the designer's
                name next to the work, and the link is also how you check the
                licence before selling a print of it. */}
            {p.sourceUrl && (
              <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-ink-500">
                <span>
                  {p.nameEn && p.nameEn !== p.name && (
                    <><bdi dir="ltr" className="text-ink-400">{p.nameEn}</bdi>{" · "}</>
                  )}
                  עיצוב מקורי: <span className="text-ink-300">{p.creator ?? "MakerWorld"}</span>
                  {p.license && <span className="text-ink-400"> · {p.license}</span>}
                </span>
                <a
                  href={p.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-cyan2 hover:underline"
                >
                  לדף המקור
                  <Icon name="arrowLeft" size={10} />
                </a>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-ink-400 border-y border-ink-800 py-3" dir="ltr">
            <span className="flex items-center gap-1.5"><Icon name="expand" size={11} />{p.size}</span>
            <span className="text-ink-700">·</span>
            <span className="flex items-center gap-1.5"><Icon name="clock" size={11} />{timeLabel}</span>
            <span className="text-ink-700">·</span>
            <span className="flex items-center gap-1.5"><Icon name="layers" size={11} />{grams}g</span>
          </div>

          {variants && (
            <VariantPicker variants={variants} index={varIdx} onPick={(i) => { setVarIdx(i); if (variants[i].colors > 1) setAmsOn(false); }} delta={variantDelta} />
          )}

          {/* Sizes the designer actually published, cheapest first */}
          {plates.length > 1 && (
            <div>
              <div className="text-xs font-bold text-ink-300 mb-2">
                גודל: <span className="text-ink-100 font-normal">{PLATE_LABEL[plateIdx] ?? `גודל ${plateIdx + 1}`}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {plates.map((pl, i) => {
                  const extra = Math.max(0, suggestPrice(pl.g, pl.h, 1) - suggestPrice(plates[0].g, plates[0].h, 1));
                  return (
                    <button
                      key={`${pl.g}-${pl.h}`}
                      type="button"
                      onClick={() => setPlateIdx(i)}
                      className={cn(
                        "px-3 py-2 rounded-xl text-xs font-semibold border transition-colors text-right",
                        plateIdx === i ? "bg-flame/15 text-flame border-flame" : "border-ink-700 text-ink-300 hover:border-ink-500",
                      )}
                    >
                      <div>{PLATE_LABEL[i] ?? `גודל ${i + 1}`}</div>
                      <div className="font-mono text-[10px] opacity-80 mt-0.5" dir="ltr">
                        {pl.g}g · {fmtHours(pl.h)}{extra > 0 ? ` · +${fmtILS(extra)}` : ""}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Options */}
          {p.options && (
            <div>
              <div className="text-xs font-bold text-ink-300 mb-2">{p.options.label}</div>
              <div className="flex flex-wrap gap-2">
                {p.options.items.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => setOptionId(o.id)}
                    data-on={optionId === o.id || undefined} className={cn("pd-chip px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors", optionId === o.id ? "bg-flame-600 text-white border-flame" : "border-ink-700 text-ink-300 hover:border-ink-500")}
                  >
                    {o.label}{o.priceAdd > 0 ? ` (+${fmtILS(o.priceAdd)})` : ""}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Engraving */}
          {p.engraving && (
            <div className="grid gap-3">
              <Field label={p.engraving.label} optional>
                <Input value={engrave1} onChange={(e) => setEngrave1(e.target.value.slice(0, p.engraving!.max))} placeholder={p.engraving.placeholder} />
              </Field>
              {p.engraving.second && (
                <Field label={p.engraving.second.label} optional>
                  <Input value={engrave2} onChange={(e) => setEngrave2(e.target.value.slice(0, p.engraving!.second!.max))} placeholder={p.engraving.second.placeholder} dir="ltr" />
                </Field>
              )}
            </div>
          )}

          {/* Material */}
          <div>
            <div className="text-xs font-bold text-ink-300 mb-2">
              חומר: <span className="text-ink-100 font-normal">{mat.name}</span>
              <span className="text-ink-500 font-normal"> · {mat.desc}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {materialChoices.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMaterial(m.id)}
                  title={m.desc}
                  data-on={material === m.id || undefined} className={cn("pd-chip px-3 py-1.5 rounded-lg text-xs font-mono font-semibold border transition-colors", material === m.id ? "bg-flame/15 text-flame border-flame" : "border-ink-700 text-ink-300 hover:border-ink-500")}
                  dir="ltr"
                >
                  {m.short}{Math.max(0, m.priceAdd - baseMatAdd) > 0 ? ` +${Math.max(0, m.priceAdd - baseMatAdd)}` : ""}
                  {materialChoices.length > 1 && m.id === wantMaterial && (
                    <span className="text-[9px] text-ink-500"> ★</span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Colour */}
          <div>
            <div className="text-xs font-bold text-ink-300 mb-2.5">
              צבע: <span className="text-ink-100 font-normal">{color.name}</span>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {colorChoices.map(({ color: c, material: cm }) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setColorId(c.id)}
                  title={cm !== material ? `${c.name} · ${MATERIAL_BY_ID[cm]?.short ?? cm}` : c.name}
                  aria-label={c.name}
                  aria-pressed={colorId === c.id}
                  className={cn(
                    "h-9 w-9 rounded-full border-2 transition-all hover:scale-110 active:scale-95 relative",
                    colorId === c.id ? "border-white scale-110 shadow-[0_0_0_3px_rgba(255,255,255,0.2)]" : "border-ink-700/50",
                    !isColorInStock(stock, cm, c.id) && "opacity-35",
                  )}
                >
                  <ColorSwatch filament={c} fill />
                  {/* The star answers "why is this one here when it is out?".
                      When the colour is on the shelf like the rest, there is no
                      question to answer and the mark is noise. */}
                  {c.id === recommendedColor && !isColorInStock(stock, cm, c.id) && (
                    <span className="absolute -top-1 -right-1 z-[1] text-[9px] leading-none text-flame" title="הצבע שהדגם מוצג בו">★</span>
                  )}
                  {!isColorInStock(stock, cm, c.id) && (
                    <span className="absolute inset-0 flex items-center justify-center">
                      <span className="block w-7 h-[2px] bg-white/80 rotate-45 rounded-full" />
                    </span>
                  )}
                </button>
              ))}
            </div>
            <OtherFinishColors
              groups={otherFinishes}
              onPick={(m, c) => { setPickedMaterial(m); setPickedColor(c); }}
            />
            <SingleColorNote
              photoColors={photoColors}
              amsOn={amsOn}
              canMulti={!!p.ams}
              onMulti={() => { setAmsColors(photoAmsColors(photoColors)); setAmsOn(true); }}
            />
          </div>

          {/* Bigger, on every product - not just the ones a designer happened
              to publish in several sizes. */}
          <div>
            <div className="text-xs font-bold text-ink-300 mb-2">
              רוצה להגדיל? <span className="text-ink-500 font-normal">תוספת חומר על אותו דגם</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {SCALE_STEPS.map((g) => {
                const extra = scaleExtra(plate?.g ?? p.grams, plate?.h ?? p.hours, g);
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setScale(g)}
                    data-on={scale === g || undefined}
                    className={cn(
                      "pd-chip px-3 py-2 rounded-xl text-xs font-semibold border transition-colors",
                      scale === g ? "bg-flame/15 text-flame border-flame" : "border-ink-700 text-ink-300 hover:border-ink-500",
                    )}
                  >
                    {SCALE_LABEL[g]}
                    {extra > 0 && <span className="font-mono text-[10px] opacity-80 block mt-0.5" dir="ltr">+{fmtILS(extra)}</span>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* One colour or several — two cards with their prices, not a switch. */}
          {p.ams && !variantMulti && (
            <ColorModeCards
              photoColors={photoColors}
              amsOn={amsOn}
              amsColors={amsColors}
              single={unitPrice - amsSurcharge}
              extra={amsExtra}
              options={AMS_OPTIONS}
              onSingle={() => setAmsOn(false)}
              onMulti={(n) => { setAmsColors(n); setAmsOn(true); }}
            />
          )}

          {/* Qty */}
          <div>
            <div className="text-xs font-bold text-ink-300 mb-2.5">כמות</div>
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} className="pd-qty h-10 w-10 rounded-xl border border-ink-700 flex items-center justify-center text-ink-300 hover:border-ink-500 disabled:opacity-30">
                <Icon name="minus" size={16} />
              </button>
              <span className="font-mono text-xl font-black w-8 text-center">{qty}</span>
              <button type="button" onClick={() => setQty((q) => Math.min(50, q + 1))} className="pd-qty h-10 w-10 rounded-xl border border-ink-700 flex items-center justify-center text-ink-300 hover:border-ink-500">
                <Icon name="plus" size={16} />
              </button>
            </div>
          </div>

          {/* Price */}
          <div className="flex items-end justify-between pt-2 border-t border-ink-800">
            <div>
              <div className="text-[11px] text-ink-500 mb-0.5">{quoteOnly ? "תמחור" : "מחיר סופי"}</div>
              {quoteOnly ? (
                <div className="text-2xl md:text-3xl font-black text-flame">לפי הזמנה</div>
              ) : (
                <>
                  <div className="pd-price text-3xl md:text-4xl font-black font-mono text-flame" dir="ltr">{fmtILS(total)}</div>
                  {qty > 1 && <div className="text-[11px] text-ink-500 mt-0.5"><bdi dir="ltr" className="font-mono">{fmtILS(Math.round(total / qty))}</bdi> ליחידה{bulkDiscount(qty) > 0 && <span className="text-good"> · {BULK_NOTE}</span>}</div>}
                  <div className="pd-price-note text-xs text-ink-400 mt-1">כולל מע&quot;מ · משלוח מ-₪25, חינם בדואר מעל ₪200</div>
                </>
              )}
            </div>
            <AdminUnlock />
          </div>

          {/* A surprise product has to give up the two things the shop is
              otherwise proud of — the "your print started" message and the
              livestream — because either one shows the customer what is in the
              box before it arrives. Said here, before the order, rather than
              discovered as silence afterwards. */}
          {p.surprise && (
            <div className="p-3 rounded-xl border border-good/30 bg-good/5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-good mb-1">
                <Icon name="eye" size={14} />
                ההפתעה נשמרת עד שהיא אצלך
              </div>
              <p className="text-[11px] text-ink-400 leading-relaxed">
                על הקופסה הזאת <span className="text-ink-200">לא תקבל התראה כשהיא נכנסת להדפסה</span>,
                והיא לא תופיע בשידור החי של המדפסת — אחרת אין הפתעה.
                את הסרטונים של ההדפסה עצמה תקבל <span className="text-ink-200">אחרי</span> שהיא מגיעה אליך.
              </p>
            </div>
          )}

          {p.image && (
            <p className="text-[11px] text-ink-500 leading-relaxed border-r-2 border-amber-500/40 pr-2.5">
              התמונה היא של המעצב המקורי, לא של ההדפסה שלנו. אנחנו מדפיסים בצבע שתבחר למעלה —
              <span className="text-ink-300"> לא כל דגם אפשרי בכל צבע או חומר</span>, ואם משהו לא
              מסתדר נגיד לך לפני שמתחילים.
            </p>
          )}

          <CheaperOptions productName={p.name} />

          <SafetyNote adult={p.category === "smoke"} small={p.category !== "smoke" && isSmallParts(p.name, p.grams)} />

          <ShippingEstimate
            grams={grams}
            fragile={p.category === "statues"}
            qty={qty}
          />

          {adminUnlocked && (
            <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-ink-800 bg-ink-900">
              <div className="min-w-0">
                <div className="text-[11px] font-mono tracking-widest uppercase text-ink-500">ADMIN</div>
                <div className="text-xs text-ink-400 truncate">הקובץ להדפסה של הפריט הזה</div>
              </div>
              <ModelDownload model={modelSourceById(id)} className="shrink-0" />
            </div>
          )}

          {adminUnlocked && (
            <AdminCostPanel
              itemId={id}
              grams={grams}
              hours={hours}
              material={material}
              colors={amsOn ? amsColors : 1}
              purged={!!amsUnit || variantMulti}
              qty={qty}
              price={unitPrice}
            />
          )}

          {eventLock ? (
            <EventLockNotice event={eventLock} />
          ) : sellable && quoteOnly ? (
            <div className="space-y-2">
              <Link
                href="/contact"
                className="w-full h-12 rounded-xl font-black text-base flex items-center justify-center gap-2 btn-shiny transition-transform"
              >
                <Icon name="whatsapp" size={18} />
                בקש הצעת מחיר
              </Link>
              <p className="text-[11px] text-ink-500 leading-relaxed border-r-2 border-flame/40 pr-2.5">
                הדפסה של {Math.round(grams)} גרם ו-{hours.toFixed(0)} שעות מכונה. בגודל הזה
                אנחנו מתמחרים לפי מה שבאמת צריך — צבע, כמות, לוח זמנים — במקום להדביק מחיר מדף.
              </p>
            </div>
          ) : sellable ? (
            <button
              type="button"
              onClick={handleAdd}
              className={cn("w-full h-12 rounded-xl font-black text-base active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-lg", added ? "bg-good text-ink-950" : "pd-cta btn-shiny")}
            >
              {added ? (<><Icon name="check" size={18} strokeWidth={3} />נוסף לסל!</>) : (<><Icon name="plus" size={18} />הוסף לסל</>)}
            </button>
          ) : (
            <div className="space-y-2">
              <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/5 text-sm text-amber-300 flex items-start gap-2">
                <Icon name="clock" size={15} className="mt-0.5 shrink-0" />
                <span>
                  {matInStock
                    ? `נגמר לנו ${color.name} ב${mat.name}. אפשר לבחור צבע אחר למעלה.`
                    : `נגמר לנו ה${mat.name}. המוצר אינו זמין כרגע.`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setAskRestock(true)}
                className="w-full h-12 rounded-xl font-black text-base bg-ink-800 text-ink-100 hover:bg-ink-700 transition-colors flex items-center justify-center gap-2"
              >
                <Icon name="clock" size={18} />
                עדכנו אותי כשחוזר למלאי
              </button>
            </div>
          )}

          {/* Three facts, each true for every product ("Gift Shop" treatment). */}
          <ul className="pd-benefits grid gap-2.5 text-sm text-ink-300">
            <li className="flex items-center gap-2.5"><span className="pd-benefit-icon"><Icon name="pin" size={15} /></span>מודפס אצלנו בסטודיו בגבעתיים</li>
            <li className="flex items-center gap-2.5"><span className="pd-benefit-icon"><Icon name="truck" size={15} /></span>משלוח עד הבית תוך 3-5 ימי עסקים</li>
            <li className="flex items-center gap-2.5"><span className="pd-benefit-icon"><Icon name="layers" size={15} /></span>{mat.name} · {mat.desc}</li>
          </ul>

          {/* Every product offers the same thing on the same terms: your text
              on it, on one shared page that arrives already knowing which
              product and colour you came from. The price of the addition is
              shown there, once there is something to price. */}
          <Link
            href={`/personalize?item=${encodeURIComponent(id)}&color=${colorId}`}
            className="w-full h-11 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-colors bg-cyan2/15 text-cyan2 border border-cyan2/50 hover:bg-cyan2 hover:text-ink-950"
          >
            <Icon name="sparkles" size={15} />
            רוצה עליו טקסט משלך?
          </Link>

          <ShelfMover
            productId={id}
            current={(p.categories ?? [p.category]).map((c) => CATEGORY_TO_SHELF[c]).filter(Boolean)}
          />
          <EventPicker productId={id} />

          <RestockModal
            open={askRestock}
            onClose={() => setAskRestock(false)}
            itemId={id}
            itemName={p.name}
            material={material}
          />
          {cartCount > 0 && (
            <Link href="/contact" className="w-full h-10 rounded-xl border border-flame text-flame font-semibold text-sm hover:bg-flame/10 transition-colors flex items-center justify-center gap-2">
              <Icon name="package" size={14} />
              לסל הקנייה · {cartCount} {cartCount === 1 ? "פריט" : "פריטים"}
            </Link>
          )}
        </div>
      </div>

      {/*
        ── Sticky buy bar, phones only ───────────────────────────────────
        On a phone the price and the add button are at the top of a long page;
        by the time somebody has read the material, the colours and the print
        time, the way to act on it has scrolled away. This brings it back,
        with the live price and the same handler — not a second code path.
        It slides out of the way under prefers-reduced-motion rather than
        sliding in, and it steps aside for the floating WhatsApp button.
      */}
      {showBuyBar && (
        <>
          {/* Tells the floating WhatsApp and help-bot buttons to move up while
              the bar is on screen, and puts them back on the way out. */}
          <BodyClass name="has-buy-bar" />
        <div
          className={cn(
            "lg:hidden fixed inset-x-0 bottom-0 z-30 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3",
            "bg-ink-950/92 backdrop-blur-md border-t border-ink-800",
            "transition-transform duration-300 motion-reduce:transition-none",
          )}
        >
          <div className="flex items-center gap-3">
            <div className="shrink-0">
              <div className="text-[11px] text-ink-400 leading-none mb-1">סה״כ</div>
              <div className="font-mono font-black text-flame-300 leading-none" dir="ltr">{fmtILS(total)}</div>
            </div>
            <button
              type="button"
              onClick={handleAdd}
              className={cn(
                "flex-1 h-12 rounded-xl font-black text-base flex items-center justify-center gap-2",
                "transition-[background-color,transform] duration-200 active:scale-[0.98]",
                "motion-reduce:transition-none motion-reduce:active:scale-100",
                added ? "bg-good text-ink-950" : "pd-cta btn-shiny",
              )}
            >
              {added ? (<><Icon name="check" size={18} strokeWidth={3} />נוסף לסל!</>) : (<><Icon name="plus" size={18} />הוסף לסל</>)}
            </button>
          </div>
        </div>
        </>
      )}

      {/* ── Rate what you bought ─────────────────────────────────────── */}
      <section className="mt-12 max-w-2xl lg:mb-0 mb-24">
        <ProximityH2 className="text-xl font-semibold tracking-tight mb-1">כבר הזמנת את זה?</ProximityH2>
        <p className="text-sm text-ink-400 mb-4">
          דירוג וביקורת עוזרים ללקוח הבא להחליט, ולנו לדעת מה לשפר.
        </p>
        <ReviewForm itemName={p.name} compact />
      </section>
    </div>
  );
}

/** Black Friday: the mystery box's limited run, while the sale is coming or on. */
function MysteryBfBadge() {
  const phase = usePhase(useNow());
  if (!phase || phase === "over") return null;
  return (
    <div className="mb-2 inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-2xl bg-black border border-[#ff3d5a]/50 px-3 py-1.5 text-sm">
      <span className="h-2 w-2 rounded-full bg-[#ff3d5a] live-dot" />
      <span className="font-bold text-[#ff3d5a]">מהדורת בלאק פריידי</span>
      <span className="text-white/80">· פריט אחד נוסף עלינו ({BF.mysteryItems + 1} במקום {BF.mysteryItems})</span>
      <span className="text-white/60">
        {phase === "live" ? <>· נשארו {BF.mysteryLeft}</> : <>· נפתח ב-<bdi>27.11</bdi></>}
      </span>
    </div>
  );
}
