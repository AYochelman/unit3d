import type { MaterialId } from "./types";
import { MATERIALS } from "./materials";

// ─── Admin-tunable cost model ─────────────────────────────────────────────────
export type CostSettings = {
  /** ILS per 1kg spool, per material family. */
  spoolPrices: Record<MaterialId, number>;
  /** Printer depreciation + maintenance + nozzles, ILS per print hour. */
  machineRatePerHour: number;
  /** Average printer draw while printing, watts. */
  printerWatts: number;
  /** Electricity tariff, ILS per kWh. */
  kwhPriceILS: number;
  /** What an hour of hands-on work is worth, ILS. Prep and assembly are priced off it. */
  laborRatePerHour: number;
  /** Hands-on minutes per printed piece: slicing, plate prep, removal, cleanup, packing. */
  prepMinutes: number;
  /** Minutes to assemble ONE part, charged only on products that need assembly. */
  assemblyMinutesPerPart: number;
  /** Extra filament wasted per additional AMS colour (purge/prime tower), as a fraction of the part weight. */
  amsWastePerColor: number;
  /** Target gross margin used for the "recommended price" column. */
  targetMargin: number;
  /** Packing materials per unit sold, ILS (box, filler, sticker, ring). Owner, 20.12: the gift packing. */
  packagingPerUnit: number;
};

export const DEFAULT_COST_SETTINGS: CostSettings = {
  spoolPrices: Object.fromEntries(MATERIALS.map((m) => [m.id, m.spoolPriceILS])) as Record<MaterialId, number>,
  machineRatePerHour: 6,
  printerWatts: 120,
  kwhPriceILS: 0.64,
  laborRatePerHour: 40,
  prepMinutes: 8,
  assemblyMinutesPerPart: 3,
  amsWastePerColor: 0.12,
  targetMargin: 0.6,
  // Gift packing from the owner's Temu orders: branded box 1.95 + honeycomb 0.66 + air bag 0.19 + ring 0.14 + logo sticker 0.12 + label 0.01.
  packagingPerUnit: 3.1,
};

export type CostInput = {
  grams: number;
  hours: number;
  material: MaterialId;
  /** Number of colours on the part (1 = single colour). */
  colors?: number;
  /** `grams` is a slicer's multi-colour figure, purge already in it: add no AMS waste on top. */
  purged?: boolean;
  /**
   * How many separate printed pieces the product is.
   *
   * `prepMinutes` is the hands-on time for ONE piece — taking it off the
   * plate, cleaning it, checking it, packing it. A product that is five
   * different models in a box costs five of those, and pricing it as if it
   * were one print is how the mystery box came to be cheaper than the items
   * inside it. Defaults to 1, so nothing that is a single print changes.
   */
  pieces?: number;
  /** Parts the piece is glued/snapped together from. 0 = print-in-place, no assembly charge. */
  assemblyParts?: number;
  qty?: number;
  /** Customer price per unit, to compute margin. */
  price?: number;
};

export type CostBreakdown = {
  gramsUsed: number;
  materialCost: number;
  machineCost: number;
  electricityCost: number;
  laborCost: number;
  packagingCost: number;
  unitCost: number;
  totalCost: number;
  /** Per-unit profit and margin (only when `price` given). */
  profit: number | null;
  margin: number | null;
  /** Price that hits `targetMargin`. */
  recommendedPrice: number;
};

export function estimateCost(input: CostInput, s: CostSettings): CostBreakdown {
  const qty = Math.max(1, input.qty ?? 1);
  const colors = Math.max(1, input.colors ?? 1);
  const waste = input.purged ? 1 : 1 + s.amsWastePerColor * (colors - 1);
  const gramsUsed = input.grams * waste;
  const spool = s.spoolPrices[input.material] ?? 100;

  const materialCost = (gramsUsed / 1000) * spool;
  const machineCost = input.hours * s.machineRatePerHour;
  const electricityCost = input.hours * (s.printerWatts / 1000) * s.kwhPriceILS;
  const rate = (s.laborRatePerHour ?? 0) / 60;
  const prep = (s.prepMinutes ?? 0) * rate * Math.max(1, Math.round(input.pieces ?? 1));
  const assembly = (s.assemblyMinutesPerPart ?? 0) * rate * Math.max(0, Math.round(input.assemblyParts ?? 0));
  const laborCost = prep + assembly;
  const packagingCost = s.packagingPerUnit ?? 0;
  const unitCost = materialCost + machineCost + electricityCost + laborCost + packagingCost;

  const profit = input.price != null ? input.price - unitCost : null;
  const margin = input.price != null && input.price > 0 ? (input.price - unitCost) / input.price : null;
  // Clamp: a 100% target would divide by zero and yield Infinity.
  const recommendedPrice = Math.ceil(unitCost / (1 - Math.min(0.95, Math.max(0, s.targetMargin))));

  return {
    gramsUsed: Math.round(gramsUsed * 10) / 10,
    materialCost,
    machineCost,
    electricityCost,
    laborCost,
    packagingCost,
    unitCost,
    totalCost: unitCost * qty,
    profit,
    margin,
    recommendedPrice,
  };
}

/**
 * MakerWorld publishes the AMS plate's weight and time for the whole plate, and
 * that plate often carries several copies (mw-2989492: 120g alone, 1018g on a
 * 7-up AMS plate). Pricing one unit off the whole plate quoted ₪187 for a ₪30
 * item. When the AMS plate is more than twice one purged copy, divide it back
 * to one unit. `plateColors` is the plate's own colour count (the photo), not
 * the customer's pick: the plate holds the same copies whatever they choose.
 * The result is a slicer figure, so cost it with `purged: true`.
 */
export function amsUnitPlate(
  grams: number, hours: number, gramsAms: number, hoursAms: number, plateColors: number, s: CostSettings,
): { grams: number; hours: number } {
  const unitG = grams * (1 + s.amsWastePerColor * (Math.max(2, plateColors) - 1));
  const copies = unitG > 0 && gramsAms > unitG * 2 ? Math.round(gramsAms / unitG) : 1;
  return { grams: gramsAms / copies, hours: hoursAms / copies };
}

/** "2.5h" / "45min" / "1h 20min" → hours. */
export function parseHours(t: string): number {
  let h = 0;
  const hm = t.match(/([\d.]+)\s*h/);
  const mm = t.match(/([\d.]+)\s*min/);
  if (hm) h += parseFloat(hm[1]);
  if (mm) h += parseFloat(mm[1]) / 60;
  if (!hm && !mm) {
    const n = t.match(/([\d.]+)/);
    if (n) h = parseFloat(n[1]);
  }
  return h || 1;
}

export const fmtHours = (h: number): string => {
  if (h < 1) return `${Math.round(h * 60)}min`;
  const whole = Math.floor(h);
  const mins = Math.round((h - whole) * 60);
  return mins ? `${whole}h ${mins}min` : `${whole}h`;
};
