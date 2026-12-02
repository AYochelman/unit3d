import { PRODUCT_BY_ID, CONFIG_PRODUCT_BY_ID } from "./products";
import { heName } from "./he-names";
import { GIFT } from "./promos";
import type { MaterialId } from "./types";

/**
 * "ערכה לחייל" (owner, 2.12): a unit's emblem or a photo (optional), a line
 * of text (optional), three products at a soldier price, for as many people as
 * the order is for. Every ₪100 of the order earns one gift on us.
 *
 * The kit prices are the owner's, set here; the regular price beside them is
 * the shop's live price for the same product, so the saving shown is real.
 */
export const KIT_PICK = 3;

type KitItem = { id: string; productId: string; kitPrice: number; name?: string };

const ITEMS: KitItem[] = [
  { id: "clipper", productId: "mw-1141565", kitPrice: 10, name: "קייס לקליפר" },
  { id: "ashtray", productId: "mw-697819", kitPrice: 15, name: "מאפרה קטנה" },
  { id: "lighter", productId: "mw-96585", kitPrice: 12, name: "שרוול למצית עם שם" },
  { id: "dogtag", productId: "mw-2335039", kitPrice: 10, name: "דיסקית צבאית" },
  { id: "keychain", productId: "cfg-keychain", kitPrice: 10, name: "מחזיק מפתחות עם הסמל" },
  { id: "opener", productId: "mw-2968430", kitPrice: 12, name: "פותחן בקבוקים למחזיק" },
  { id: "coaster", productId: "mw-40121", kitPrice: 10, name: "תחתית לכוס עם הסמל" },
];

export type KitOption = KitItem & {
  name: string;
  image?: string;
  /** For the live regular price. */
  price: number; grams: number; hours: number; material?: MaterialId;
};

/** The kit's choices, resolved against the catalogue; one that no longer exists is left out. */
export const KIT_OPTIONS: KitOption[] = ITEMS.flatMap((it) => {
  if (it.productId.startsWith("cfg-")) {
    const c = CONFIG_PRODUCT_BY_ID[it.productId.slice(4) as keyof typeof CONFIG_PRODUCT_BY_ID];
    return c ? [{ ...it, name: it.name ?? c.label, image: c.image, price: c.basePrice, grams: c.grams, hours: c.hours, material: c.material }] : [];
  }
  const p = PRODUCT_BY_ID[it.productId];
  return p ? [{ ...it, name: it.name ?? heName(p.id, p.name), image: p.image, price: p.price, grams: p.grams, hours: p.hours, material: p.material }] : [];
});

/** One gift on us for every full GIFT.threshold (₪100) of the kit order. */
export const kitGifts = (total: number) => Math.floor(total / GIFT.threshold);
export const nextGiftAt = (total: number) => (kitGifts(total) + 1) * GIFT.threshold;
