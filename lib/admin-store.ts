"use client";
import type { Shipment } from "./couriers";
import { create } from "zustand";
import type { Filament, Material, MaterialId } from "./types";
import { DEFAULT_COST_SETTINGS, type CostSettings } from "./costing";
import siteFile from "../public/admin-settings.json";
import { stockKey, type Interest, type StockMap } from "./inventory";
import type { EventPicks } from "./events";
import { HE_NAME_OVERRIDES } from "./he-names.overrides";
import { REMOVED_BY_OWNER, SHELF_MOVES } from "./shop-overrides";
import type { OrderDecision, PlacedOrder } from "./orders";
import { normalizeCode, type Coupon } from "./coupons";
import { DEFAULT_USD_RATE, type Expense } from "./expenses";
import type { PartCounts } from "./parts";
import type { ImportedShelf } from "./imported";
import { readToken, writeToken } from "./admin-token";
import { forgetUnlock, rememberUnlock } from "./admin-unlock";

// The admin area is a client-side tool. Per the project rules there is no
// localStorage, so settings live for the session and can be exported /
// imported as JSON (see /admin → "ייצוא / ייבוא"). Persisting them for real
// needs a backend — see HANDOFF.md.

/**
 * The owner's password for the admin area.
 *
 * It gates the UI and nothing else: the shop is a static site, so this string
 * ships inside the published bundle and anyone who reads it can open /admin.
 * That is fine for what lives here — costs, margins and shelf order — but it is
 * NOT what protects customer details: the orders table opens only to a signed-in
 * Supabase user, and the GitHub token is never written into the code at all.
 */
// Module-private on purpose: nothing outside this file has any business
// reading it, and it was exported only by habit.
const ADMIN_PASSWORD = "Erez!987654";

export type ItemOverride = {
  grams?: number;
  hours?: number;
  price?: number;
  /** Parts the owner glues/snaps together for this product. 0 / unset = none. */
  assembly?: number;
};

/** How the shop prices things when there is no hand-set price. */
export type PricingMode = {
  /** true = every price on the site is recomputed from cost + target margin. */
  auto: boolean;
  /** Round the computed price up to a multiple of this (₪). */
  round: number;
};

export const DEFAULT_PRICING: PricingMode = { auto: false, round: 1 };

export type AdminExport = {
  version: 1;
  settings: CostSettings;
  overrides: Record<string, ItemOverride>;
  /** Automatic pricing switch. */
  pricing?: PricingMode;
  /** Filament that is OUT of stock, plus who asked to be told when it returns. */
  stock?: StockMap;
  interest?: Interest[];
  /**
   * Shelves the owner moved a product to, from the shop itself.
   *
   * `["statues", "screen"]` means the first is its home and it is listed on
   * both. Present only for products he actually moved; everything else keeps
   * the shelf it was imported onto.
   */
  shelves?: Record<string, ImportedShelf[]>;
  /** Filament families the owner added himself, beyond the seven built in. */
  materials?: Material[];
  /** Colours he added — including glow, colour-changing and dual-colour spools. */
  colors?: Filament[];
  /** Non-filament parts on hand (rings, magnets, chains…) — see lib/parts.ts. */
  parts?: PartCounts;
  /**
   * "מוצר היום" on the home page, picked by the owner: "product:<id>" or
   * "fidget:<id>". Absent or null means the site picks one by the date.
   */
  daily?: string | null;
  /** Products picked for each holiday / event (lib/events.ts). */
  events?: Record<string, EventPicks>;
};

type AdminState = {
  unlocked: boolean;
  settings: CostSettings;
  overrides: Record<string, ItemOverride>;
  /** Only records what is OUT — a missing key means the filament is on the shelf. */
  stock: StockMap;
  /** Parts on hand by part id; a missing key means "not tracked". */
  parts: PartCounts;
  setPartCount(id: string, count: number | null): void;
  /**
   * Product names the owner rewrote from the shop.
   *
   * Not part of the settings export: names live in their own module
   * (lib/he-names.overrides.ts) so a name change ships as code and reads the
   * same way as the hand-written list. This is the working copy of that file.
   */
  names: Record<string, string>;
  /**
   * Orders customers placed, filed by opening the link in their WhatsApp
   * message. Kept in their own file rather than the settings export: a price
   * list is configuration, an order is a record of something that happened.
   */
  orders: PlacedOrder[];
  /**
   * Discount codes he wrote. Public by nature — every visitor's browser reads
   * them to check what a customer typed — so they live in their own file next
   * to the orders, not in the settings export.
   */
  coupons: Coupon[];
  /** What the shop pays out — subscriptions, one-offs, the domain. */
  expenses: Expense[];
  /** The rate the owner set for converting dollar bills to shekels. */
  usdRate: number;
  /**
   * The Supabase access token for this tab, shared by every admin view that
   * reads private data. It is never written to the device — only the refresh
   * token is (lib/admin-session.ts).
   */
  sbToken: string;
  interest: Interest[];
  pricing: PricingMode;
  /** Live shelf moves, applied to every listing the moment they are made. */
  shelves: Record<string, ImportedShelf[]>;
  /**
   * Products taken off the shop from /admin.
   *
   * A shop fills with things that turned out not to be worth printing, and
   * until now the only way to drop one was to edit a list in the code. Held
   * here as ids so the listings can hide them the moment the decision is made,
   * and written to lib/shop-overrides.ts on save like every other change.
   */
  removed: string[];
  /**
   * Spools the shop bought that the built-in lists never heard of.
   *
   * A filament shop is not a fixed menu — a glow-in-the-dark, a thermochromic
   * that turns red in the hand, a dual-colour silk. These live beside the seven
   * built-in families and the twelve built-in colours rather than replacing
   * them, so an update to the code never wipes what the owner added.
   */
  materials: Material[];
  colors: Filament[];
  /**
   * The GitHub token that lets the admin publish.
   *
   * Held here for the session and remembered on the device (see
   * lib/admin-token.ts), so saving is one click rather than a paste. It never
   * goes into the export file or a log.
   */
  ghToken: string;
  /** "מוצר היום" — see AdminExport.daily. */
  daily: string | null;
  setDaily(key: string | null): void;
  /** See AdminExport.events. */
  events: Record<string, EventPicks>;
  /** "off" removes it from the event, "also" adds it, "only" adds it and hides it from the regular shelves. */
  setEventPick(eventId: string, id: string, mode: "off" | "also" | "only"): void;

  unlock(pin: string): boolean;
  /**
   * Open the admin because this device was already unlocked.
   *
   * Separate from `unlock` on purpose: this one takes no password, so it can
   * only ever be called by the boot component that read the device — never
   * from a form.
   */
  restore(): void;
  lock(): void;
  setSpoolPrice(id: MaterialId, ils: number): void;
  setSetting<K extends Exclude<keyof CostSettings, "spoolPrices">>(k: K, v: CostSettings[K]): void;
  setPricing(patch: Partial<PricingMode>): void;
  setGhToken(t: string): void;
  setShelves(productId: string, shelves: ImportedShelf[]): void;
  clearShelves(productId: string): void;
  toggleRemoved(productId: string): void;
  addMaterial(m: Material): void;
  removeMaterial(id: MaterialId): void;
  addColor(c: Filament): void;
  removeColor(id: string): void;
  setStock(material: MaterialId, color: string, available: boolean): void;
  setMaterialStock(material: MaterialId, colors: string[], available: boolean): void;
  addInterest(i: Omit<Interest, "id" | "at">): void;
  clearInterest(): void;
  setOverride(itemId: string, patch: ItemOverride): void;
  /** Rename a product. An empty name removes the override. */
  setName(id: string, name: string): void;
  /** File an order that arrived through a link. Re-opening it changes nothing. */
  addOrder(order: PlacedOrder): void;
  /** Approve, reject or refund, with a note. */
  decideOrder(ref: string, decision: OrderDecision, note: string): void;
  removeOrder(ref: string): void;
  /** Which of the order's items are printed and ready. */
  setOrderProgress(ref: string, progress: boolean[]): void;
  /** The carrier and number once the parcel is handed over; null clears it. */
  setOrderShipment(ref: string, shipment: Shipment | null): void;
  /** Replace the whole list — used when the saved file loads at boot. */
  setOrders(orders: PlacedOrder[]): void;
  /** Write a code. An existing code with the same name is replaced. */
  saveCoupon(coupon: Coupon): void;
  /** Turn one on or off without losing it. */
  toggleCoupon(code: string): void;
  removeCoupon(code: string): void;
  setCoupons(coupons: Coupon[]): void;
  /** Add or replace one expense, by id. */
  saveExpense(expense: Expense): void;
  removeExpense(id: string): void;
  setExpenses(expenses: Expense[], usdRate?: number): void;
  setUsdRate(rate: number): void;
  setSbToken(token: string): void;
  clearOverride(itemId: string): void;
  resetAll(): void;
  exportJson(): string;
  importJson(json: string): boolean;
};

// The saved prices, read at build time (as lib/site-price.ts does), so the static
// HTML and the first paint show them — not the catalogue prices until
// AdminSettingsBoot's fetch lands. Before this the home page showed ₪45 for a ₪15 keychain.
const SEED = siteFile as { settings?: Partial<CostSettings>; overrides?: Record<string, ItemOverride>; pricing?: Partial<PricingMode> };
const SEED_SETTINGS: CostSettings = {
  ...DEFAULT_COST_SETTINGS,
  ...SEED.settings,
  spoolPrices: { ...DEFAULT_COST_SETTINGS.spoolPrices, ...SEED.settings?.spoolPrices },
};

export const useAdminStore = create<AdminState>((set, get) => ({
  unlocked: false,
  settings: SEED_SETTINGS,
  overrides: { ...SEED.overrides },
  stock: {},
  parts: {},
  names: { ...HE_NAME_OVERRIDES },
  orders: [],
  coupons: [],
  expenses: [],
  usdRate: DEFAULT_USD_RATE,
  sbToken: "",
  interest: [],
  pricing: { ...DEFAULT_PRICING, ...SEED.pricing },
  shelves: { ...SHELF_MOVES },
  removed: [...REMOVED_BY_OWNER],
  materials: [],
  colors: [],
  ghToken: "",   // hydrated from the device on first render, see AdminUnlock
  daily: null,
  setDaily: (key) => set({ daily: key }),
  events: {},
  setEventPick: (eventId, id, mode) =>
    set((st) => {
      const cur = st.events[eventId] ?? { ids: [], only: [] };
      const ids = cur.ids.filter((x) => x !== id);
      const only = cur.only.filter((x) => x !== id);
      if (mode !== "off") ids.push(id);
      if (mode === "only") only.push(id);
      return { events: { ...st.events, [eventId]: { ids, only } } };
    }),

  unlock: (pin) => {
    const ok = pin.trim() === ADMIN_PASSWORD;
    // Reading the device only on unlock keeps it out of the server render and
    // out of every page that is not the admin.
    if (ok) {
      set({ unlocked: true, ghToken: get().ghToken || readToken() });
      rememberUnlock();
    }
    return ok;
  },
  restore: () => set({ unlocked: true, ghToken: get().ghToken || readToken() }),
  // Locking hides the admin and makes this device ask for the password again.
  // The GitHub token is deliberately kept: the whole point of it is that he
  // does not paste it again, and "שכח את הטוקן" is what erases that one.
  lock: () => {
    forgetUnlock();
    set({ unlocked: false });
  },
  setGhToken: (t) => {
    set({ ghToken: t });
    writeToken(t);
  },

  // A move with nothing left in it would hide the product everywhere, so an
  // empty list means "put it back where it was".
  setShelves: (productId, shelves) =>
    set((st) => {
      const next = { ...st.shelves };
      if (shelves.length) next[productId] = shelves;
      else delete next[productId];
      return { shelves: next };
    }),
  toggleRemoved: (productId) =>
    set((st) => ({
      removed: st.removed.includes(productId)
        ? st.removed.filter((id) => id !== productId)
        : [...st.removed, productId],
    })),
  clearShelves: (productId) =>
    set((st) => {
      const next = { ...st.shelves };
      delete next[productId];
      return { shelves: next };
    }),

  setSpoolPrice: (id, ils) =>
    set((s) => ({
      settings: { ...s.settings, spoolPrices: { ...s.settings.spoolPrices, [id]: Math.max(0, ils) } },
    })),

  setSetting: (k, v) => set((s) => ({ settings: { ...s.settings, [k]: v } })),

  setPricing: (patch) => set((s) => ({ pricing: { ...s.pricing, ...patch } })),

  addMaterial: (m) =>
    set((s) => ({
      // Re-adding an id replaces it rather than duplicating the row.
      materials: [...s.materials.filter((x) => x.id !== m.id), m],
      settings: { ...s.settings, spoolPrices: { ...s.settings.spoolPrices, [m.id]: m.spoolPriceILS } },
    })),
  removeMaterial: (id) => set((s) => ({ materials: s.materials.filter((x) => x.id !== id) })),
  addColor: (c) => set((s) => ({ colors: [...s.colors.filter((x) => x.id !== c.id), c] })),
  removeColor: (id) => set((s) => ({ colors: s.colors.filter((x) => x.id !== id) })),

  setPartCount: (id, count) =>
    set((s) => {
      const next = { ...s.parts };
      if (count == null || !Number.isFinite(count)) delete next[id];
      else next[id] = Math.max(0, Math.round(count));
      return { parts: next };
    }),

  setStock: (material, color, available) =>
    set((s) => {
      const next = { ...s.stock };
      // Only out-of-stock is recorded, so putting something back removes the key.
      if (available) delete next[stockKey(material, color)];
      else next[stockKey(material, color)] = false;
      return { stock: next };
    }),

  setMaterialStock: (material, colors, available) =>
    set((s) => {
      const next = { ...s.stock };
      for (const c of colors) {
        if (available) delete next[stockKey(material, c)];
        else next[stockKey(material, c)] = false;
      }
      return { stock: next };
    }),

  addInterest: (i) =>
    set((s) => ({
      interest: [
        ...s.interest,
        { ...i, id: `${Date.now()}-${s.interest.length}`, at: new Date().toISOString() },
      ],
    })),

  clearInterest: () => set({ interest: [] }),

  addOrder: (order) =>
    set((s) => (s.orders.some((o) => o.ref === order.ref) ? s : { orders: [order, ...s.orders] })),

  decideOrder: (ref, decision, note) =>
    set((s) => ({
      orders: s.orders.map((o) =>
        o.ref === ref ? { ...o, decision, decisionNote: note.trim() || undefined, decidedAt: new Date().toISOString() } : o,
      ),
    })),

  removeOrder: (ref) => set((s) => ({ orders: s.orders.filter((o) => o.ref !== ref) })),

  setOrderProgress: (ref, progress) =>
    set((s) => ({ orders: s.orders.map((o) => (o.ref === ref ? { ...o, progress } : o)) })),

  setOrderShipment: (ref, shipment) =>
    set((s) => ({
      orders: s.orders.map((o) => {
        if (o.ref !== ref) return o;
        // Dropped rather than set to null: an order with no shipment has no
        // key at all, which is what a row that predates the field looks like.
        const { shipment: _was, ...rest } = o;
        return shipment ? { ...rest, shipment } : rest;
      }),
    })),

  setOrders: (orders) => set({ orders }),

  saveCoupon: (coupon) =>
    set((s) => {
      const code = normalizeCode(coupon.code);
      const next = { ...coupon, code };
      const rest = s.coupons.filter((c) => normalizeCode(c.code) !== code);
      return { coupons: [next, ...rest] };
    }),

  toggleCoupon: (code) =>
    set((s) => ({
      coupons: s.coupons.map((c) =>
        normalizeCode(c.code) === normalizeCode(code) ? { ...c, active: !c.active } : c,
      ),
    })),

  removeCoupon: (code) =>
    set((s) => ({ coupons: s.coupons.filter((c) => normalizeCode(c.code) !== normalizeCode(code)) })),

  setCoupons: (coupons) => set({ coupons }),

  saveExpense: (expense) =>
    set((s) => {
      const rest = s.expenses.filter((e) => e.id !== expense.id);
      return { expenses: [expense, ...rest] };
    }),

  removeExpense: (id) => set((s) => ({ expenses: s.expenses.filter((e) => e.id !== id) })),

  setExpenses: (expenses, usdRate) =>
    set((s) => ({ expenses, usdRate: usdRate && usdRate > 0 ? usdRate : s.usdRate })),

  setUsdRate: (rate) => set({ usdRate: rate > 0 ? rate : DEFAULT_USD_RATE }),

  setSbToken: (token) => set({ sbToken: token }),

  setName: (id, name) =>
    set((s) => {
      const next = { ...s.names };
      const clean = name.trim();
      if (clean) next[id] = clean;
      else delete next[id];
      return { names: next };
    }),

  setOverride: (itemId, patch) =>
    set((s) => ({ overrides: { ...s.overrides, [itemId]: { ...s.overrides[itemId], ...patch } } })),

  clearOverride: (itemId) =>
    set((s) => {
      const next = { ...s.overrides };
      delete next[itemId];
      return { overrides: next };
    }),

  resetAll: () =>
    set({ settings: DEFAULT_COST_SETTINGS, overrides: {}, stock: {}, parts: {}, interest: [], pricing: DEFAULT_PRICING, materials: [], colors: [] }),

  exportJson: () => {
    const { settings, overrides, stock, parts, interest, pricing, shelves, materials, colors, daily, events } = get();
    const payload: AdminExport = { version: 1, settings, overrides, pricing, stock, parts, interest, shelves, materials, colors, daily, events };
    return JSON.stringify(payload, null, 2);
  },

  importJson: (json) => {
    try {
      const parsed = JSON.parse(json) as Partial<AdminExport>;
      if (!parsed || parsed.version !== 1 || !parsed.settings) return false;
      set({
        settings: { ...DEFAULT_COST_SETTINGS, ...parsed.settings, spoolPrices: { ...DEFAULT_COST_SETTINGS.spoolPrices, ...parsed.settings.spoolPrices } },
        overrides: parsed.overrides ?? {},
        pricing: { ...DEFAULT_PRICING, ...parsed.pricing },
        stock: parsed.stock ?? {},
        parts: parsed.parts ?? {},
        interest: parsed.interest ?? [],
        shelves: parsed.shelves ?? {},
        materials: parsed.materials ?? [],
        colors: parsed.colors ?? [],
        daily: parsed.daily ?? null,
        events: parsed.events ?? {},
      });
      return true;
    } catch {
      return false;
    }
  },
}));
