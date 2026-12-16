"use client";
import { ProximityH1 } from "@/components/ui/variable-font-cursor-proximity";
import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import Pill from "@/components/ui/Pill";
import Btn from "@/components/ui/Btn";
import Icon from "@/components/ui/Icon";
import { Field, Input } from "@/components/ui/Field";
import ProductArt from "@/components/ProductArt";
import ProductPreview, { faceKindFor } from "@/components/ProductPreview";
import DesignCanvas from "@/components/designer/DesignCanvas";
import { SHAPES, FONTS, SIZES, FIDGETS } from "@/lib/data";
import { useFilaments } from "@/lib/palette";
import { CONFIG_PRODUCTS, CONFIG_PRODUCT_BY_ID, PRODUCT_BY_ID } from "@/lib/products";
import { MATERIAL_BY_ID, materialFromFilamentDesc } from "@/lib/materials";
import { designColorCount, designElementPrice, designSummary, designToSvg, emptyDesign, facePath } from "@/lib/design";
import { EXTRA_COLOR_PRICE, PERSONALIZE_PRICE } from "@/lib/personalize";
import { BULK_NOTE, bulkDiscount, lineTotal } from "@/lib/pricing";
import { estimateCost, parseHours } from "@/lib/costing";
import { useAdminStore } from "@/lib/admin-store";
import { isColorInStock } from "@/lib/inventory";
import { useLivePrice, useLivePricer } from "@/lib/live-price";
import { fmtILS } from "@/lib/format";
import { cn } from "@/lib/cn";
import { useOrderStore } from "@/lib/order-store";
import type { ConfigProduct, ConfigProductId, Design, ShapeId, SizeId } from "@/lib/types";
import StyledKeychain3D from "@/components/demo3d/StyledKeychain3D";
import { STYLES, nearestFilament, type StyleId } from "@/components/demo3d/style-meta";
import KeycapPreview from "@/components/KeycapPreview";
import { BASE_KEYS, EXTRA_KEY_PRICE, KEYCAP_ICONS, MAX_LETTERS, keycapCount, keycapLetters, keycapSurcharge, type KeycapIconId } from "@/lib/keycaps";

type Mode = "text" | "design";

// The flat keychain stays reachable by link (product cards, soldier pages) but
// is out of the picker: the 3D one and the keycap one cover it (owner, 11.12).
const PICKER_PRODUCTS = CONFIG_PRODUCTS.filter((p) => p.id !== "keychain");

type Config = {
  product: ConfigProductId;
  model: string;
  shape: ShapeId;
  text: string;
  number: string;
  font: string;
  color: string;
  size: SizeId;
  qty: number;
  mode: Mode;
  design: Design;
  /** name_keychain: the 3D style, and the base colour when the style has two. */
  style: StyleId;
  color2: string;
  /** keycap_keychain: the key after the name. */
  icon: KeycapIconId;
};

type StepId = "product" | "model" | "style" | "shape" | "text" | "color" | "size" | "qty";

const STEP_LABEL: Record<StepId, string> = {
  product: "מוצר",
  model: "דגם",
  style: "סטייל",
  shape: "צורה",
  text: "טקסט ועיצוב",
  color: "צבע",
  size: "גודל",
  qty: "כמות",
};

// Same two numbers the rest of the shop quotes: putting your own thing on a
// product, and a second filament for it.
const DESIGN_SURCHARGE = PERSONALIZE_PRICE;
const DESIGN_EXTRA_COLOR = EXTRA_COLOR_PRICE;
/** The 3D name keychain's second colour: one swap between base and letters, so less (owner, 10.11). */
const KEYCHAIN_3D_EXTRA_COLOR = 5;

/**
 * The sample name a product opens with. Keychains start in English (owner's
 * call, 25.11): most of them are ordered with a Latin name, and the script
 * styles are drawn for Latin letters. Everything else keeps the Hebrew sample.
 */
const KEYCHAIN_IDS = new Set(["keychain", "name_keychain"]);
const defaultText = (id: string) => (KEYCHAIN_IDS.has(id) ? "Olivia" : "יואב");
const TPU_COLORS = new Set(["black", "white", "red", "blue", "orange", "green"]);

/** "50×35mm" / "Ø90mm" / "Ø90mm ×4" → [w, h] in mm. */
function parseFace(dim: string, fallback: [number, number]): [number, number] {
  const wh = dim.match(/(\d+)\s*×\s*(\d+)\s*mm/);
  if (wh) return [Number(wh[1]), Number(wh[2])];
  const d = dim.match(/Ø\s*(\d+)/);
  if (d) return [Number(d[1]), Number(d[1])];
  return fallback;
}

/** Keep the drawing proportional when the face size changes. */
function rescaleDesign(d: Design, w: number, h: number): Design {
  if (d.w === w && d.h === h) return d;
  const sx = w / d.w, sy = h / d.h, s = Math.min(sx, sy);
  return {
    w,
    h,
    elements: d.elements.map((e) =>
      e.kind === "text"
        ? { ...e, x: e.x * sx, y: e.y * sy, size: e.size * s }
        : { ...e, x: e.x * sx, y: e.y * sy, w: e.w * s, h: e.h * s },
    ),
  };
}

/**
 * The catalogue row the customer clicked, when they came from a product card.
 *
 * The designer works on ten generic bases, so opening one of those straight
 * from a product card names the CATEGORY ("דיסקית") rather than the thing that
 * was clicked. This lets the base keep the drawing, the face and the steps
 * while the product supplies the name, the price and the print figures.
 */
function itemOverride(id?: string): Partial<ConfigProduct> & { href?: string; image?: string } | undefined {
  if (!id) return undefined;
  const p = PRODUCT_BY_ID[id];
  if (p) {
    return {
      label: p.name,
      desc: p.desc,
      basePrice: p.price,
      grams: p.grams,
      hours: p.hours,
      ...(p.material ? { material: p.material } : {}),
      href: `/products/${p.id}`,
      image: p.image,
    };
  }
  const f = FIDGETS.find((x) => x.id === id);
  if (!f) return undefined;
  return { label: f.name, desc: f.desc, basePrice: f.price, href: `/fidgets/${f.id}`, image: f.thumbnail ?? f.images?.[0] };
}

export default function ConfiguratorClient({
  initialProduct,
  fromItem,
  initialText,
}: {
  initialProduct?: ConfigProductId;
  fromItem?: string;
  initialText?: string;
}) {
  // The built-in palette plus any spool the owner added in /admin.
  const FILAMENTS = useFilaments();
  // Dropped as soon as the customer picks a different base in the picker —
  // from that point on they are designing that base, not the product.
  const [itemId, setItemId] = useState(fromItem);
  const override = useMemo(() => itemOverride(itemId), [itemId]);
  const fromName = override?.label;
  const router = useRouter();
  const setOrder = useOrderStore((s) => s.setOrder);
  const adminUnlocked = useAdminStore((s) => s.unlocked);
  const settings = useAdminStore((s) => s.settings);

  const startProduct = initialProduct && Object.hasOwn(CONFIG_PRODUCT_BY_ID, initialProduct) ? initialProduct : "name_keychain";
  const [step, setStep] = useState(startProduct === initialProduct ? 1 : 0);
  const [config, setConfig] = useState<Config>({
    product: startProduct,
    model: CONFIG_PRODUCT_BY_ID[startProduct].models?.items[0]?.id ?? "",
    shape: "round",
    text: initialText ?? defaultText(startProduct),
    number: "12345",
    font: "sans",
    color: CONFIG_PRODUCT_BY_ID[startProduct].material === "tpu" ? "black" : "orange",
    size: startProduct === "keychain" ? "md" : "sm",
    qty: 1,
    mode: "text",
    design: emptyDesign(CONFIG_PRODUCT_BY_ID[startProduct].face[0], CONFIG_PRODUCT_BY_ID[startProduct].face[1]),
    style: "outline",
    color2: "black",
    icon: "heart",
  });

  const update = <K extends keyof Config>(k: K, v: Config[K]) => setConfig((c) => ({ ...c, [k]: v }));

  const base = CONFIG_PRODUCT_BY_ID[config.product];
  const product: ConfigProduct = useMemo(() => (override ? { ...base, ...override } : base), [base, override]);
  const shapes = product.shapes ?? SHAPES;
  const shape: ShapeId = shapes.some((sh) => sh.id === config.shape) ? config.shape : shapes[0].id;
  const sizes = product.sizes ?? SIZES;
  const sizeObj = product.hasSize ? (sizes.find((s) => s.id === config.size) ?? sizes[0]) : null;
  const colorObj = FILAMENTS.find((f) => f.id === config.color)!;
  const is3d = config.product === "name_keychain";
  const isKeycap = config.product === "keycap_keychain";
  const keys = isKeycap ? keycapCount(config.text, config.icon) : 0;
  const styleObj = STYLES.find((s) => s.id === config.style) ?? STYLES[1];
  const color2Obj = FILAMENTS.find((f) => f.id === config.color2) ?? colorObj;
  // A second filament only when the style has two parts and they differ.
  const twoColour3d = is3d && styleObj.colours === 2 && color2Obj.id !== colorObj.id;
  // A poker chip's edge spots and text need a second colour; the owner gives it free.
  const freeSecond = product.id === "poker_chip";
  const fontObj = FONTS.find((f) => f.id === config.font)!;
  const materialId = product.material === "tpu" ? "tpu" : materialFromFilamentDesc(colorObj.desc);
  const material = MATERIAL_BY_ID[materialId];
  const modelLabel = product.models?.items.find((m) => m.id === config.model)?.label;

  // Keycap keychain: ~18mm per key plus the ends.
  const face: [number, number] = isKeycap ? [Math.max(keys, 1) * 18 + 8, 18] : sizeObj ? parseFace(sizeObj.dim, product.face) : product.face;
  const design = rescaleDesign(config.design, face[0], face[1]);
  const hasDesign = config.mode === "design" && design.elements.length > 0;
  const designColors = hasDesign ? designColorCount(design) : 0;

  const steps = useMemo<StepId[]>(() => {
    // The 3D name keychain: the style is the shape and the font, so it is
    // style → colours → name, and nothing else.
    if (product.id === "name_keychain") return ["product", "style", "color", "text", "qty"];
    if (product.id === "keycap_keychain") return ["product", "color", "text", "qty"];
    const s: StepId[] = ["product"];
    if (product.models) s.push("model");
    if (product.hasShape) s.push("shape");
    // The colour comes first: the design step draws on top of the filament,
    // so you want to know what you are drawing on before you draw.
    s.push("color");
    if (product.hasText) s.push("text");
    if (product.hasSize) s.push("size");
    s.push("qty");
    return s;
  }, [product]);
  const current = steps[Math.min(step, steps.length - 1)];

  // Only the DELTA above the product's own default material is a surcharge, so
  // the configurator can actually reach the price advertised in the listings.
  const matSurcharge = Math.max(0, material.priceAdd - MATERIAL_BY_ID[product.material].priceAdd);
  const priceOf = useLivePricer();
  // Follows /admin like every other price on the site.
  const baseProductPrice = useLivePrice({
    id: `cfg-${product.id}`,
    price: product.basePrice,
    grams: product.grams,
    hours: product.hours,
    material: product.material,
  });
  const unitPrice =
    baseProductPrice +
    (sizeObj?.priceAdd ?? 0) +
    matSurcharge +
    (product.hasShape && shape === "emblem" ? 10 : 0) +
    (hasDesign ? DESIGN_SURCHARGE + Math.max(0, designColors - 1) * DESIGN_EXTRA_COLOR : 0) +
    (twoColour3d ? KEYCHAIN_3D_EXTRA_COLOR : 0) +
    keycapSurcharge(keys);
  const discount = bulkDiscount(config.qty);
  const totalPrice = lineTotal(unitPrice, config.qty);

  // Production estimate: scales with the face area against the product's reference face.
  const areaRatio = (face[0] * face[1]) / (product.face[0] * product.face[1]);
  const hours = sizeObj ? parseHours(sizeObj.time) : product.hours;
  // "Ø90mm ×4" is four printed pieces, not one — count them for the material cost.
  const pieces = Number(sizeObj?.dim.match(/×\s*(\d+)\s*$/)?.[1] ?? 1);
  // A keycap keychain grows by one key per letter; its face is fixed.
  const grams = isKeycap ? Math.round((product.grams * Math.max(keys, 1)) / BASE_KEYS) : Math.round(product.grams * Math.max(0.4, areaRatio) * pieces);
  const cost = estimateCost(
    { grams, hours, material: materialId, colors: hasDesign ? designColors : twoColour3d || (freeSecond && color2Obj.id !== colorObj.id) ? 2 : 1, qty: config.qty, price: totalPrice / config.qty },
    settings,
  );
  const timeLabel = sizeObj?.time ?? `${product.hours}h`;

  const selectProduct = (id: ConfigProductId) => {
    setItemId(undefined);
    const p = CONFIG_PRODUCT_BY_ID[id];
    setConfig((c) => ({
      ...c,
      product: id,
      model: p.models?.items[0]?.id ?? "",
      // A name nobody typed yet follows the product: keychains open in English.
      text: c.text === defaultText(c.product) ? defaultText(id) : c.text,
      size: "sm",
      mode: p.hasDesigner ? c.mode : "text",
      design: emptyDesign(p.face[0], p.face[1]),
      color: p.material === "tpu" && !TPU_COLORS.has(c.color) ? "black" : c.color,
    }));
    setStep(1);
  };

  const goNext = () => setStep((s) => Math.min(s + 1, steps.length - 1));
  const goPrev = () => setStep((s) => Math.max(s - 1, 0));

  const proceed = () => {
    const lines: string[] = [`מוצר: ${product.label}`];
    if (override?.href) lines.push(`מתוך הקטלוג: ${product.label}`);
    if (modelLabel) lines.push(`${product.models!.label}: ${modelLabel}`);
    if (product.hasShape) lines.push(`צורה: ${shapes.find((s) => s.id === shape)?.label ?? ""}`);
    if (is3d) {
      lines.push(`${styleObj.label} · ${styleObj.hint}`);
      lines.push(styleObj.colours === 2
        ? `צבע הכיתוב: ${colorObj.name} · צבע הבסיס: ${color2Obj.name} · ${material.name}`
        : `צבע: ${colorObj.name} · ${material.name}`);
      lines.push(`שם: "${config.text}"`);
    } else if (freeSecond) lines.push(`צבע: ${colorObj.name} · צבע משני: ${color2Obj.name} · ${material.name}`);
    else lines.push(`צבע: ${colorObj.name} · ${material.name}`);
    if (isKeycap) {
      lines.push(`שם: "${keycapLetters(config.text).join("")}"`);
      lines.push(`אייקון: ${KEYCAP_ICONS.find((i) => i.id === config.icon)?.label} · ${keys} מקשים עם מתגים`);
    } else if (product.hasText && !is3d) {
      if (hasDesign) lines.push(...designSummary(design));
      else lines.push(`טקסט: "${config.text}${config.number ? " " + config.number : ""}" · ${fontObj.name}`);
    }
    if (sizeObj) lines.push(`גודל: ${sizeObj.label} (${sizeObj.dim})`);
    else if (!isKeycap) lines.push(`מידה: ${face[0]}×${face[1]}mm`);
    lines.push(`כמות: ${config.qty}${discount ? ` · ${BULK_NOTE}` : ""}`);

    const { design: _design, ...rest } = config;
    setOrder({
      title: `${product.label} מותאם`,
      summary: lines,
      price: totalPrice,
      source: "configurator",
      meta: {
        ...rest,
        face,
        material: materialId,
        baseUnitPrice: unitPrice,
        designSvg: hasDesign
          ? designToSvg(design, colorObj.hex, facePath(faceKindFor(product, shape), face[0], face[1]))
          : undefined,
        designElements: hasDesign ? design.elements : undefined,
      },
    });
    router.push("/contact");
  };

  const photo = override?.image ?? product.image;
  const showCanvas = current === "text" && config.mode === "design" && product.hasDesigner;
  /**
   * Only what is actually on the shelf.
   *
   * The page said "בחר מתוך N צבעים שיש לי במלאי כרגע" while listing every
   * colour the shop has ever stocked — including the ones marked as run out in
   * /admin. A customer would choose one, order it, and then be told no. The
   * stock map is the same one the shelves already respect; this reads it too.
   *
   * If every colour of a material is out, the list falls back to showing them
   * rather than leaving an empty step — an empty picker looks broken, and the
   * owner can still say so in the conversation.
   */
  const stock = useAdminStore((s) => s.stock);
  const inStock = (f: (typeof FILAMENTS)[number]) =>
    isColorInStock(stock, product.material === "tpu" ? "tpu" : materialFromFilamentDesc(f.desc), f.id);
  const allChoices = product.material === "tpu" ? FILAMENTS.filter((f) => TPU_COLORS.has(f.id)) : FILAMENTS;
  const available = allChoices.filter(inStock);
  const colorChoices = available.length ? available : allChoices;

  return (
    <div className="max-w-7xl mx-auto px-6 md:px-10 py-8 md:py-12">
      <header className="mb-6 md:mb-10">
        <ProximityH1 className="text-3xl md:text-5xl font-semibold tracking-tightest mb-2">מעצב אישי</ProximityH1>
        <p className="text-ink-300">
          בוחרים מוצר, כותבים טקסט או מציירים עיצוב חופשי, בוחרים צבע. הכל מתעדכן בזמן אמת ונוסע איתך לטופס.
        </p>
        {fromName && (
          <div className="mt-4 inline-flex flex-wrap items-center gap-x-2 gap-y-1 px-3 py-2 rounded-xl border border-cyan2/40 bg-cyan2/5 text-sm">
            <Icon name="sparkles" size={14} className="text-cyan2 shrink-0" />
            <span className="text-ink-200">
              מעצבים את <b>{fromName}</b>. בחירת מוצר אחר למטה תחליף אותו.
            </span>
            {override?.href && (
              <Link href={override.href} className="text-cyan2 font-semibold underline underline-offset-2">
                לעמוד המוצר
              </Link>
            )}
          </div>
        )}
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Preview / canvas */}
        <div className="lg:col-span-3 order-2 lg:order-1">
          <div className="sticky top-20">
            {showCanvas ? (
              <DesignCanvas
                design={design}
                onChange={(d) => update("design", d)}
                faceKind={faceKindFor(product, shape)}
                baseColor={colorObj.hex}
                priceFor={(elId) =>
                  designElementPrice(design, elId, { design: DESIGN_SURCHARGE, extraColor: DESIGN_EXTRA_COLOR })
                }
              />
            ) : (
              <div className="rounded-2xl border border-ink-800 bg-ink-900 overflow-hidden">
                <div className="relative aspect-square md:aspect-[4/3] timelapse printer-grid flex items-center justify-center overflow-hidden">
                  {is3d ? (
                    <div className="absolute inset-0 [&>div]:!aspect-auto [&>div]:!h-full [&>div]:!rounded-none [&>div]:!border-0 [&>div]:!bg-transparent">
                      <StyledKeychain3D
                        style={config.style}
                        text={config.text}
                        textColor={colorObj.hex}
                        baseColor={styleObj.colours === 2 ? color2Obj.hex : colorObj.hex}
                        exportName={adminUnlocked ? `keychain-${config.style}-${config.text}` : undefined}
                      />
                    </div>
                  ) : isKeycap ? (
                    <KeycapPreview text={config.text} icon={config.icon} color={colorObj.hex} />
                  ) : <ProductPreview
                    product={product}
                    shape={shape}
                    text={config.text}
                    number={config.number}
                    colorObj={colorObj}
                    accentHex={freeSecond ? color2Obj.hex : undefined}
                    fontObj={fontObj}
                    design={config.mode === "design" ? design : null}
                    face={face}
                    modelLabel={modelLabel}
                  />}
                  <div className="absolute top-4 right-4 text-xs font-semibold text-ink-400 flex items-center gap-2">
                    <span className="w-1.5 h-1.5 bg-cyan2 rounded-full live-dot" />
                    תצוגה חיה
                  </div>
                  <div className="absolute bottom-4 right-4 left-4 flex items-end justify-between gap-3 font-mono text-[10px] text-ink-400" dir="ltr">
                    <span>{face[0]}×{face[1]}mm · ~{timeLabel}</span>
                    {/* The real photograph of the model being designed, at the
                        one place the eye already goes for the print facts. */}
                    <span className="flex items-center gap-2" dir="rtl">
                      <span dir="ltr">FILAMENT · {material.short}</span>
                      {photo && (
                        <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-ink-700 bg-ink-950 shadow-[0_2px_8px_rgba(0,0,0,0.6)]">
                          <Image src={photo} alt="" aria-hidden fill sizes="44px" className="object-cover" unoptimized />
                        </span>
                      )}
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-4 divide-x divide-ink-800 rtl:divide-x-reverse border-t border-ink-800 font-mono text-[11px]" dir="ltr">
                  {/* The name of the thing being designed, not the id of its base. */}
                  <Stat label="מוצר" value={product.label} rtl />
                  <Stat label="מידה" value={`${face[0]}×${face[1]}mm`} />
                  <Stat label="זמן" value={`~${timeLabel}`} />
                  <Stat label="כמות" value={`×${config.qty}`} />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Panel */}
        <div className="lg:col-span-2 order-1 lg:order-2">
          <div className="rounded-2xl border border-ink-800 bg-ink-900 p-5 md:p-6">
            {/* Stepper */}
            <div className="edge-fade flex items-center gap-1 mb-6 overflow-x-auto">
              {steps.map((id, i) => (
                <button key={id} onClick={() => setStep(i)} className="flex-1 min-w-[56px] text-right group">
                  <div className={cn("h-1 rounded-full mb-2 transition-colors", i <= step ? "bg-flame" : "bg-ink-800")} />
                  <div className={cn("font-mono text-[10px] tracking-wider truncate", i === step ? "text-flame" : "text-ink-500")}>
                    <span dir="ltr">{String(i + 1).padStart(2, "0")}</span> · {STEP_LABEL[id]}
                  </div>
                </button>
              ))}
            </div>

            <div className="min-h-[280px]">
              {current === "product" && (
                <div>
                  <h3 className="text-xl font-extrabold mb-1">מה מעצבים?</h3>
                  <p className="text-sm text-ink-400 mb-5">בחר מוצר. המחיר הבסיסי כולל טקסט.</p>
                  <div className="grid grid-cols-2 gap-2">
                    {PICKER_PRODUCTS.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => selectProduct(p.id)}
                        className={cn(
                          "p-3 rounded-xl border-2 text-right transition-all flex items-center gap-3",
                          config.product === p.id ? "border-flame bg-flame/5" : "border-ink-800 bg-ink-950 hover:border-ink-700",
                        )}
                      >
                        {/* One drawing per card, all the same size and style.
                            The real photo lives in the preview, next to the
                            filament line — not twelve times over in here. */}
                        <ProductArt art={p.art} hue={config.product === p.id ? 145 : 210} size={44} className="shrink-0" />
                        <div className="min-w-0">
                          <div className="font-semibold text-sm leading-tight">{p.label}</div>
                          <div className="text-[11px] text-ink-400 leading-snug line-clamp-1">{p.desc}</div>
                          <div className="font-mono text-[11px] text-flame mt-0.5">מ-{fmtILS(priceOf({ id: `cfg-${p.id}`, price: p.basePrice, grams: p.grams, hours: p.hours, material: p.material }))}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {current === "model" && product.models && (
                <div>
                  <h3 className="text-xl font-extrabold mb-1">{product.models.label}</h3>
                  <p className="text-sm text-ink-400 mb-5">הקייס מודפס לפי המידות המדויקות של הדגם.</p>
                  <div className="grid grid-cols-2 gap-2">
                    {product.models.items.map((m) => (
                      <button
                        key={m.id}
                        onClick={() => update("model", m.id)}
                        className={cn(
                          "px-3 py-2.5 rounded-xl border-2 text-right text-sm font-semibold transition-all",
                          config.model === m.id ? "border-flame bg-flame/5" : "border-ink-800 bg-ink-950 hover:border-ink-700",
                        )}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {current === "style" && (
                <div>
                  <h3 className="text-xl font-extrabold mb-1">סטייל</h3>
                  <p className="text-sm text-ink-400 mb-5">כל סטייל נבנה סביב השם שתכתוב. אפשר לסובב את המחזיק בתצוגה ולראות אותו מכל צד.</p>
                  <div className="space-y-2">
                    {STYLES.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setConfig((c) => ({
                          ...c,
                          style: st.id,
                          // Open on the style's own colours when they are in stock.
                          color: nearestFilament(st.ink, colorChoices)?.id ?? c.color,
                          color2: nearestFilament(st.base, colorChoices)?.id ?? c.color2,
                        }))}
                        className={cn(
                          "w-full p-4 rounded-xl border-2 flex items-center gap-4 text-right transition-all",
                          config.style === st.id ? "border-flame bg-flame/5" : "border-ink-800 bg-ink-950 hover:border-ink-700",
                        )}
                      >
                        <span className="flex -space-x-1.5 shrink-0" dir="ltr">
                          <span className="w-6 h-6 rounded-full border border-ink-700" style={{ background: st.ink }} />
                          {st.colours === 2 && <span className="w-6 h-6 rounded-full border border-ink-700" style={{ background: st.base }} />}
                        </span>
                        <span className="flex-1">
                          <span className="block font-bold">{st.label}</span>
                          <span className="block text-xs text-ink-400">{st.hint}</span>
                        </span>
                        <span className="text-[11px] font-mono text-ink-500">{st.colours === 2 ? "2 צבעים" : "צבע אחד"}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {current === "shape" && (
                <div>
                  <h3 className="text-xl font-extrabold mb-1">בחר צורת בסיס</h3>
                  <p className="text-sm text-ink-400 mb-5">
                    {product.id === "pet_tag" ? "איזו צורה תלויה על הקולר?" : "מה הצורה הכללית של המחזיק?"}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {shapes.map((s) => (
                      <button
                        key={s.id}
                        onClick={() => update("shape", s.id)}
                        className={cn(
                          "p-4 rounded-xl border-2 text-right transition-all",
                          shape === s.id ? "border-flame bg-flame/5" : "border-ink-800 bg-ink-950 hover:border-ink-700",
                        )}
                      >
                        {/* Draw the real silhouette, not an emoji: on a pet tag
                            the shape IS the product, so the button should look
                            like what comes out of the printer. */}
                        <div className={cn("mb-2", shape === s.id ? "text-flame" : "text-ink-400")}>
                          {product.hasShape && product.shapes ? (
                            <svg viewBox="0 0 64 40" className="h-9 w-16" aria-hidden="true">
                              <path d={facePath(faceKindFor(product, s.id), 64, 40)} fill="currentColor" />
                            </svg>
                          ) : (
                            <span className="text-3xl">{s.icon}</span>
                          )}
                        </div>
                        <div className="font-semibold">{s.label}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {current === "text" && (
                <div>
                  <div className="flex items-center justify-between gap-3 mb-1">
                    <h3 className="text-xl font-extrabold">{config.mode === "design" ? "עיצוב חופשי" : "טקסט מותאם"}</h3>
                    {product.hasDesigner && (
                      <div className="inline-flex rounded-lg border border-ink-700 p-0.5 bg-ink-950 shrink-0">
                        {(["text", "design"] as Mode[]).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => update("mode", m)}
                            className={cn(
                              "px-3 h-8 rounded-md text-xs font-semibold transition-colors",
                              config.mode === m ? "bg-flame-600 text-white" : "text-ink-300 hover:text-ink-50",
                            )}
                          >
                            {m === "text" ? "טקסט מהיר" : "עיצוב חופשי"}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {isKeycap ? (
                    <div>
                      <p className="text-sm text-ink-400 mb-5">
                        כל אות על מקש משלה. עד {MAX_LETTERS} אותיות. המחיר כולל עד {BASE_KEYS} מקשים, וכל מקש נוסף עוד {fmtILS(EXTRA_KEY_PRICE)}.
                      </p>
                      <Field label="שם">
                        <Input value={config.text} onChange={(e) => update("text", keycapLetters(e.target.value).join(""))} placeholder="נועה" />
                      </Field>
                      <div className="text-sm font-semibold mt-5 mb-2">מקש אייקון בסוף</div>
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                        {KEYCAP_ICONS.map((i) => (
                          <button
                            key={i.id}
                            type="button"
                            onClick={() => update("icon", i.id)}
                            aria-pressed={config.icon === i.id}
                            className={cn(
                              "h-14 rounded-xl border-2 flex flex-col items-center justify-center gap-1 text-[11px] transition-all",
                              config.icon === i.id ? "border-flame bg-flame/5" : "border-ink-800 bg-ink-950 hover:border-ink-700",
                            )}
                          >
                            {i.path ? (
                              <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden><path d={i.path} fill="currentColor" /></svg>
                            ) : <span className="h-5 leading-5">—</span>}
                            {i.label}
                          </button>
                        ))}
                      </div>
                      <div className="mt-4 font-mono text-[11px] text-ink-400" dir="ltr">keys: {keys}{keycapSurcharge(keys) ? ` · +${fmtILS(keycapSurcharge(keys))}` : ""}</div>
                    </div>
                  ) : is3d ? (
                    <div>
                      <p className="text-sm text-ink-400 mb-5">השם על המחזיק. הגופן נקבע לפי הסטייל, והמחזיק נבנה מחדש עם כל אות.</p>
                      <Field label="שם">
                        <Input value={config.text} onChange={(e) => update("text", e.target.value.slice(0, 16))} placeholder="Olivia" />
                      </Field>
                    </div>
                  ) : config.mode === "design" && product.hasDesigner ? (
                    <div>
                      <p className="text-sm text-ink-400 mb-4">
                        כמו בפאוורפוינט: טקסט בפונטים שונים, צורות, צבעים. גרור, שנה גודל, סובב. הקנבס הוא בגודל האמיתי של המוצר ({face[0]}×{face[1]}mm).
                      </p>
                      <div className="rounded-xl border border-cyan2/30 bg-cyan2/5 p-3 text-xs text-ink-300 leading-relaxed">
                        <div className="font-semibold text-cyan2 mb-1">איך זה מודפס</div>
                        כל צבע בעיצוב הוא פילמנט נפרד ב-AMS, עד 4 צבעים על מוצר. קווים דקים מ-1mm ואותיות קטנות מ-4mm לא יוצאים חדים, ונתאים אותם איתך לפני ההדפסה.
                      </div>
                      <div className="mt-4 font-mono text-[11px] text-ink-400 flex flex-wrap gap-x-3 gap-y-1" dir="ltr">
                        <span>elements: {design.elements.length}</span>
                        <span>colors: {designColors}</span>
                        <span>surcharge: {hasDesign ? `+${fmtILS(DESIGN_SURCHARGE + Math.max(0, designColors - 1) * DESIGN_EXTRA_COLOR)}` : "—"}</span>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="text-sm text-ink-400 mb-5">שם, מספר אישי, או שניהם. עד 12 תווים בכל שדה.</p>
                      {product.id === "keychain" && (
                        // The classic plate takes any text; a name cut out as the
                        // keychain itself is the 3D product — offered here, where
                        // the name is being typed.
                        <button
                          type="button"
                          onClick={() => { const name = config.text; selectProduct("name_keychain"); update("text", name); }}
                          className="mb-5 w-full flex items-center gap-3 p-3 rounded-xl border border-cyan2/40 bg-cyan2/5 text-right hover:border-cyan2"
                        >
                          <Icon name="sparkles" size={16} className="text-cyan2 shrink-0" />
                          <span className="flex-1 text-sm">
                            <b>רוצה שהשם עצמו יהיה המחזיק?</b>
                            <span className="block text-xs text-ink-400">5 סטיילים בתלת-מימד, עד שני צבעים</span>
                          </span>
                          <Icon name="arrowLeft" size={14} className="text-cyan2" />
                        </button>
                      )}
                      <div className="space-y-3 mb-5">
                        <Field label="שורה ראשונה (שם)">
                          <Input value={config.text} onChange={(e) => update("text", e.target.value.slice(0, 12))} placeholder="Olivia" />
                        </Field>
                        <Field label="שורה שנייה" optional>
                          <Input value={config.number} onChange={(e) => update("number", e.target.value.slice(0, 14))} placeholder="מספר אישי, יחידה, טלפון" />
                        </Field>
                      </div>
                      <div className="text-sm font-semibold mb-2">פונט</div>
                      <div className="grid grid-cols-3 gap-2">
                        {FONTS.map((f) => (
                          <button
                            key={f.id}
                            onClick={() => update("font", f.id)}
                            className={cn(
                              "p-3 rounded-xl border-2 text-center transition-all",
                              config.font === f.id ? "border-flame bg-flame/5" : "border-ink-800 bg-ink-950 hover:border-ink-700",
                            )}
                          >
                            <div
                              style={{ fontFamily: f.css, fontWeight: f.weight, letterSpacing: f.letter || "normal", textTransform: f.upper ? "uppercase" : "none" }}
                              className="text-xl mb-1"
                            >
                              {f.preview}
                            </div>
                            <div className="text-[10px] text-ink-400 font-mono">{f.name}</div>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}

              {current === "color" && (
                <div>
                  <h3 className="text-xl font-extrabold mb-1">{is3d && styleObj.colours === 2 ? "צבע הכיתוב" : "צבע פילמנט"}</h3>
                  <p className="text-sm text-ink-400 mb-5">
                    {product.material === "tpu"
                      ? "קייסים מודפסים ב-TPU גמיש. הצבעים שיש לנו ב-TPU כרגע:"
                      : `בחר מתוך ${colorChoices.length} צבעים שיש לנו במלאי כרגע. החומר נקבע לפי הצבע.`}
                  </p>
                  <div className="grid grid-cols-4 gap-2">
                    {colorChoices.map((f) => (
                      <button
                        key={f.id}
                        onClick={() => update("color", f.id)}
                        className={cn("p-2 rounded-xl border-2 transition-all", config.color === f.id ? "border-flame" : "border-ink-800 hover:border-ink-700")}
                      >
                        <div className="aspect-square rounded-lg mb-1.5 relative overflow-hidden" style={{ backgroundColor: f.hex }}>
                          <div className="absolute inset-0" style={{ background: "linear-gradient(135deg, rgba(255,255,255,0.18) 0%, transparent 50%, rgba(0,0,0,0.25) 100%)" }} />
                          {config.color === f.id && (
                            <div className="absolute top-1 right-1 w-4 h-4 rounded-full bg-flame-600 text-white flex items-center justify-center">
                              <Icon name="check" size={10} strokeWidth={3} />
                            </div>
                          )}
                        </div>
                        <div className="text-[10px] font-semibold leading-tight truncate">{f.name}</div>
                        <div className="text-[9px] font-mono text-ink-500 truncate" dir="ltr">{f.desc}</div>
                      </button>
                    ))}
                  </div>
                  {((is3d && styleObj.colours === 2) || freeSecond) && (
                    <div className="mt-6">
                      <h3 className="text-xl font-extrabold mb-1">{freeSecond ? "צבע משני" : "צבע הבסיס"}</h3>
                      <p className="text-sm text-ink-400 mb-3">
                        {freeSecond ? "לפסים בשפה ולכיתוב. בלי תוספת מחיר" : <>
                        שני צבעים מודפסים יחד ב-AMS
                        {twoColour3d ? <span className="font-mono text-flame"> (+{fmtILS(KEYCHAIN_3D_EXTRA_COLOR)})</span> : " — אותו צבע בשניהם, בלי תוספת"}.
                        </>}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {colorChoices.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            title={f.name}
                            aria-label={f.name}
                            onClick={() => update("color2", f.id)}
                            className={cn("h-9 w-9 rounded-full border-2", config.color2 === f.id ? "border-flame scale-110" : "border-ink-700")}
                            style={{ backgroundColor: f.hex }}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="mt-4 text-xs text-ink-400">
                    חומר: <span className="text-ink-100 font-semibold">{material.name}</span>
                    {matSurcharge > 0 && <span className="font-mono text-flame"> (+{fmtILS(matSurcharge)})</span>}
                    <span className="text-ink-500"> · {material.desc}</span>
                  </div>
                </div>
              )}

              {current === "size" && (
                <div>
                  <h3 className="text-xl font-extrabold mb-1">גודל</h3>
                  <p className="text-sm text-ink-400 mb-5">המידות וזמן ההדפסה משוערים. המחיר משתנה בהתאם.</p>
                  <div className="space-y-2">
                    {sizes.map((s) => (
                      <button
                        key={s.id}
                        onClick={() => update("size", s.id)}
                        className={cn(
                          "w-full p-4 rounded-xl border-2 flex items-center gap-4 text-right transition-all",
                          config.size === s.id ? "border-flame bg-flame/5" : "border-ink-800 bg-ink-950 hover:border-ink-700",
                        )}
                      >
                        <div className={cn("w-10 h-10 rounded-full border-2 flex items-center justify-center font-bold", config.size === s.id ? "border-flame bg-flame-600 text-white" : "border-ink-700 text-ink-400")}>
                          {s.label.charAt(0)}
                        </div>
                        <div className="flex-1">
                          <div className="font-bold">{s.label}</div>
                          <div className="font-mono text-xs text-ink-400" dir="ltr">{s.dim} · ~{s.time}</div>
                        </div>
                        <div className="font-mono font-bold text-flame">{s.priceAdd > 0 ? `+${fmtILS(s.priceAdd)}` : "כלול"}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {current === "qty" && (
                <div>
                  <h3 className="text-xl font-extrabold mb-1">כמה לעשות?</h3>
                  <p className="text-sm text-ink-400 mb-5">הזמנות מעל 5: הנחה של 10% אוטומטית. הזמנות לטקסים או לעסק, דבר איתנו בוואטסאפ.</p>
                  <div className="flex items-center gap-3 mb-6">
                    <button onClick={() => update("qty", Math.max(1, config.qty - 1))} aria-label="הפחת" className="w-12 h-12 rounded-xl bg-ink-800 hover:bg-ink-700 flex items-center justify-center">
                      <Icon name="minus" />
                    </button>
                    <div className="flex-1 text-center">
                      <div className="font-mono text-6xl font-bold tabular-nums" dir="ltr">{config.qty}</div>
                      <div className="text-xs text-ink-400">יחידות</div>
                    </div>
                    <button onClick={() => update("qty", config.qty + 1)} aria-label="הוסף" className="w-12 h-12 rounded-xl bg-ink-800 hover:bg-ink-700 flex items-center justify-center">
                      <Icon name="plus" />
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {[1, 3, 5, 10].map((n) => (
                      <button key={n} onClick={() => update("qty", n)} className={cn("h-9 rounded-lg font-mono font-semibold", config.qty === n ? "bg-flame-600 text-white" : "bg-ink-800 text-ink-300 hover:bg-ink-700")}>
                        ×{n}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 mt-6 pt-6 border-t border-ink-800">
              <Btn variant="ghost" icon="arrowRight" onClick={goPrev} disabled={step === 0}>הקודם</Btn>
              {step < steps.length - 1 ? (
                <Btn variant="primary" iconRight="arrowLeft" onClick={goNext} className="flex-1">{`המשך ל${STEP_LABEL[steps[Math.min(step + 1, steps.length - 1)]]}`}</Btn>
              ) : (
                <Btn variant="primary" iconRight="arrowLeft" onClick={proceed} className="flex-1">המשך לטופס</Btn>
              )}
            </div>
          </div>

          {/* Price summary */}
          <div className="mt-4 p-5 rounded-2xl bg-gradient-to-bl from-flame/10 to-cyan2/5 border border-flame/20">
            <div className="flex items-baseline justify-between mb-1">
              <span className="text-sm font-semibold text-ink-300">מחיר משוער</span>
              <span className="font-mono text-[11px] text-ink-400" dir="ltr">
                {unitPrice} × {config.qty}{discount ? " − 10%" : ""}
              </span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-extrabold tracking-tight">{fmtILS(totalPrice)}</span>
              <div className="flex gap-1.5">
                {hasDesign && <Pill tone="cyan">עיצוב חופשי</Pill>}
                {config.qty >= 5 && <Pill tone="good">הנחת כמות</Pill>}
              </div>
            </div>
            <div className="text-xs text-ink-400 mt-2">משלוח ייחושב בשיחה. הזמנות מעל ₪200, חינם.</div>
          </div>

          {adminUnlocked && (
            <div className="mt-3 p-4 rounded-2xl border border-amber-500/25 bg-amber-500/5 font-mono text-xs space-y-1">
              <div className="flex items-center gap-1.5 text-amber-400 font-bold text-[11px] tracking-wider mb-1">
                <Icon name="settings" size={11} />
                ADMIN · עלות ייצור ליחידה
              </div>
              <div className="flex justify-between">
                <span className="text-ink-400">{material.short} · ~{cost.gramsUsed}g · ~{hours}h</span>
                <span>{fmtILS(Math.round(cost.unitCost * 10) / 10)}</span>
              </div>
              <div className="flex justify-between font-bold">
                <span className="text-amber-400">מרווח</span>
                <span className={cn((cost.margin ?? 0) >= 0.6 ? "text-emerald-400" : (cost.margin ?? 0) >= 0.4 ? "text-amber-300" : "text-red-400")}>
                  {((cost.margin ?? 0) * 100).toFixed(0)}%
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** `rtl` for a Hebrew value inside the LTR measurements strip. */
function Stat({ label, value, rtl }: { label: string; value: string; rtl?: boolean }) {
  return (
    <div className="px-4 py-3 min-w-0" dir={rtl ? "rtl" : undefined}>
      <div className="text-ink-500">{label}</div>
      <div className="text-ink-100 font-semibold truncate">{value}</div>
    </div>
  );
}
