import { PRODUCT_BY_ID, CONFIG_PRODUCT_BY_ID } from "./products";
import { heName } from "./he-names";
import { GIFT } from "./promos";
import { UNIT_FORMS, unitFormItemId, type UnitFormId } from "./unitForms";
import type { MaterialId, ProductArtId } from "./types";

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

/**
 * Everything the soldiers' page offers to put an emblem on (lib/unitForms.ts),
 * with the photographs the owner uploaded for each (owner, 3.12). The kit price
 * beside each is the soldier price — keychain, dog tag, lighter and ashtray
 * are the owner's; the rest are a first guess until he sets them. Owner, 20.12:
 * the chip is 9, and no kit price sits above the regular site price.
 */
const FORM_KIT_PRICE: Record<UnitFormId, number> = {
  keychain: 12,
  dogtag: 12,
  pokerchip: 10,
  magnet: 15,
  lighter: 12,
  ashtray: 15,
  cigcase: 19,
  grinder: 20,
  airpods: 15,
  phonecase: 23,
  desk: 19,
  wall: 34,
  opener: 12,
  toothbrush: 12,
};

/** The kit's extras that are not on the soldiers' page. */
const EXTRAS: KitItem[] = [
  { id: "clipper", productId: "mw-1141565", kitPrice: 12, name: "קייס לקליפר" },
  { id: "coaster", productId: "mw-40121", kitPrice: 13, name: "תחתית לכוס עם הסמל" },
];

export type KitOption = KitItem & {
  name: string;
  image?: string;
  /** The line drawing when there is no photograph yet. */
  art?: ProductArtId;
  /** For the live regular price. */
  price: number; grams: number; hours: number; material?: MaterialId; colors?: number;
};

const FORM_OPTIONS: KitOption[] = UNIT_FORMS.map((f) => ({
  id: f.id,
  productId: unitFormItemId(f.id),
  kitPrice: FORM_KIT_PRICE[f.id],
  name: f.label,
  image: f.photo,
  art: f.art,
  price: f.price, grams: f.grams, hours: f.hours, material: f.material, colors: f.colors,
}));

/** The kit's choices, resolved against the catalogue; one that no longer exists is left out. */
export const KIT_OPTIONS: KitOption[] = [
  ...FORM_OPTIONS,
  ...EXTRAS.flatMap((it) => {
    if (it.productId.startsWith("cfg-")) {
      const c = CONFIG_PRODUCT_BY_ID[it.productId.slice(4) as keyof typeof CONFIG_PRODUCT_BY_ID];
      return c ? [{ ...it, name: it.name ?? c.label, image: c.image, price: c.basePrice, grams: c.grams, hours: c.hours, material: c.material }] : [];
    }
    const p = PRODUCT_BY_ID[it.productId];
    return p ? [{ ...it, name: it.name ?? heName(p.id, p.name), image: p.image, price: p.price, grams: p.grams, hours: p.hours, material: p.material }] : [];
  }),
];

/** One gift on us for every full GIFT.threshold (₪100) of the kit order. */
export const kitGifts = (total: number) => Math.floor(total / GIFT.threshold);
export const nextGiftAt = (total: number) => (kitGifts(total) + 1) * GIFT.threshold;
