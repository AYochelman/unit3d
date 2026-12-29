// Shared domain types for Unit 3D.
//
// NOTE: this file was reconstructed from its usages across the codebase.
// Type-only modules are erased at compile time and therefore leave no trace in
// build output or source maps. If the original `lib/types.ts` is recovered,
// prefer it over this file.

// ─── Shapes & emblems ─────────────────────────────────────────────────────────
export type EmblemShape =
  | "shield"
  | "circle"
  | "diamond"
  | "hex"
  | "wings"
  | "anchor"
  | "rect";

// ─── Audience segments ────────────────────────────────────────────────────────
export type AudienceId = "private" | "soldier" | "b2b";
export type ReviewSeg = "private" | "soldier" | "family" | "b2b";
export type GallerySeg = "private" | "soldier" | "b2b";

export type Audience = {
  id: AudienceId;
  label: string;
  desc: string;
  iconKey: string;
};

// ─── Units ────────────────────────────────────────────────────────────────────
export type Branch = "ground" | "air" | "sea" | "intel" | "police";

export type Unit = {
  id: string;
  name: string;
  branch: Branch;
  price: number;
  time: string;
  size: string;
  shape: EmblemShape;
  hue: number;
};

// ─── Reviews ──────────────────────────────────────────────────────────────────
export type Review = {
  id: string;
  /**
   * Who wrote it, when that is known.
   *
   * Some of these arrived as a photograph and nothing else — no name, no note.
   * The card says "לקוח" rather than putting a name on someone who never gave
   * one, which is the same rule as the empty `txt`.
   */
  name?: string;
  /**
   * A line under the name — a unit, a company, "אמא".
   *
   * The reviewer types it into "תיאור / יחידה / חברה" and both review views
   * print it under their name. It went unrendered while the list held invented
   * reviews with made-up unit names; a real one is the reviewer's own words
   * about themselves, so it shows. Optional — most people leave it empty.
   */
  tag?: string;
  /** What kind of customer, when that is known. */
  seg?: ReviewSeg;
  /** Their rating, when they gave one. A photo can be the whole review. */
  stars?: number;
  /** Their words, in their words. Absent when all they sent was a picture. */
  txt?: string;
  /** What they ordered — drawn on the card as a picture of the item. */
  item?: string;
  art?: ProductArtId;
  hue?: number;
  /** When the review was left, e.g. "לפני שבועיים". */
  when?: string;
  /** Link to the product they are talking about. */
  href?: string;
  /** A photograph from the studio, under /studio. Beats any catalogue picture. */
  photo?: string;
};

// ─── Gallery ──────────────────────────────────────────────────────────────────
export type GalleryCat =
  | "unit"
  | "keychain"
  | "fidget"
  | "figurine"
  | "part"
  | "b2b";

export type GalleryItem = {
  id: string;
  cat: GalleryCat;
  seg: GallerySeg;
  title: string;
  meta: string;
  hue: number;
  shape: EmblemShape;
  /**
   * A photograph of the actual print, under /studio.
   *
   * When it is there it replaces the drawn emblem — a picture of the thing
   * that came off the plate says more than any illustration of it.
   */
  photo?: string;
};

// ─── Fidgets ──────────────────────────────────────────────────────────────────
export type FidgetSource =
  | "makerworld"
  | "thingiverse"
  | "printables"
  | "myminifactory";

export type FidgetVariant = {
  id: string;
  label: string;
  thumbnail?: string;
  surcharge: number;
  colors: number;
  time: string;
};

/**
 * Two shelves live under the fidgets tab: `flexi` = print-in-place articulated
 * creatures (dragons, pangolins, axolotls), `fidget` = spinners, cubes, sliders.
 * Missing values are inferred by `fidgetKind()` in lib/fidget-kind.ts.
 */
export type FidgetKind = "flexi" | "fidget";

export type Fidget = {
  id: string;
  kind?: FidgetKind;
  name: string;
  desc: string;
  price: number;
  /**
   * What the model really weighs and how long it really takes.
   *
   * Present on everything imported from a maker site, which is where the
   * figures come from. Absent only on the handful of hand-written rows, which
   * are covered by FIDGET_WEIGHTS instead.
   */
  grams?: number;
  hours?: number;
  size: string;
  time: string;
  tag?: string;
  hue: number;
  shape: EmblemShape;
  /** Single remote thumbnail (hand-curated items). */
  thumbnail?: string;
  /** Local image set under /public/fidgets/… (generated items). */
  images?: string[];
  creator?: string;
  source?: FidgetSource;
  sourceUrl?: string;
  license?: string;
  downloads?: number;
  ams?: boolean;
  /** Filaments the photographed print used (MakerWorld's figure). The shop default is still one. */
  colors?: number;
  /** Print time and weight of the AMS plate, when the designer published one. */
  hoursAms?: number;
  gramsAms?: number;
  /** Size options, lightest first. */
  plates?: { g: number; h: number }[];
  variants?: FidgetVariant[];
  /** Listing stats (demo counters until there is a backend). */
  rating?: number;
  orders?: number;
  /** Original (usually English) title of an imported model. */
  nameEn?: string;
  /** The colour it is photographed in, as a hex, when the source names one. */
  defaultColor?: string;
};

// ─── Configurator options ─────────────────────────────────────────────────────
/**
 * One spool on the shelf.
 *
 * `kind` is what makes a swatch honest. A glow filament is not the pale green
 * it looks like in daylight, a thermochromic one is two colours depending on
 * temperature, a dual-colour silk is two colours at once, and a translucent
 * spool shows whatever is behind it, and a marble spool is veined rather than
 * one colour — painting any of them as a single flat circle tells the customer
 * the wrong thing.
 */
export type FilamentKind = "solid" | "glow" | "shift" | "dual" | "clear" | "marble";

export type Filament = {
  id: string;
  name: string;
  hex: string;
  desc: string;
  kind?: FilamentKind;
  /** The second colour: what a shift filament changes TO, or the silk's partner. */
  hex2?: string;
  /**
   * The families this spool actually exists in.
   *
   * A glow spool is a PLA spool; offering it under TPU promises something the
   * shop cannot print. Empty or absent means "every family", which is right for
   * the twelve basic colours and wrong for almost everything special.
   */
  materials?: MaterialId[];
};

export type FontOpt = {
  id: string;
  name: string;
  preview: string;
  css: string;
  weight: number;
  letter?: string;
  upper?: boolean;
};

export type ShapeId =
  | "round"
  | "rect"
  | "emblem"
  | "custom"
  // Pet-tag silhouettes — only offered by the pet_tag product.
  | "bone"
  | "heart"
  | "fish"
  | "paw";

export type Shape = {
  id: ShapeId;
  label: string;
  icon: string;
};

export type SizeId = "sm" | "md" | "lg";

export type Size = {
  id: SizeId;
  label: string;
  dim: string;
  priceAdd: number;
  time: string;
};

// ─── FAQ ──────────────────────────────────────────────────────────────────────
export type Faq = {
  q: string;
  a: string;
};

// ─── Order hand-off (configurator/catalog/upload/gallery → contact form) ──────
export type OrderSource =
  | "catalog"
  | "configurator"
  | "upload"
  | "gallery"
  | "fidgets"
  | "pets"
  | "office";

export type OrderConfig = {
  title: string;
  summary: string[];
  price: number | null;
  source: OrderSource;
  meta?: Record<string, unknown>;
};

// ─── Materials (filament families) ───────────────────────────────────────────
/**
 * A filament family.
 *
 * The seven the shop started with are spelled out so they still autocomplete
 * and still typo-check, but the owner can add his own from /admin — a spool of
 * something the list never heard of is a normal Tuesday — so any string is
 * allowed. `(string & {})` is the trick that keeps both.
 */
export type MaterialId =
  | "pla"
  | "pla_plus"
  | "pla_matte"
  | "pla_silk"
  | "petg"
  | "tpu"
  | "abs"
  | (string & {});

export type Material = {
  id: MaterialId;
  /**
   * No longer printed.
   *
   * The row stays so that old orders, saved settings and cost history still
   * resolve their material instead of finding `undefined`; it is simply never
   * offered again. Anything that can ONLY be printed in it comes off the shop
   * with it — see `retiredMaterial` in lib/materials.ts.
   */
  retired?: boolean;
  /**
   * The materials this one can stand in for.
   *
   * PLA, PLA+, matte and silk are the same plastic with a different finish, so
   * a model that asks for silk can be printed in plain PLA when the silk spool
   * is empty. PETG, TPU and ABS are not interchangeable with anything: they are
   * chosen for heat, flex or strength, and swapping one for PLA would sell the
   * customer something that fails at the job. Absent means "stands alone".
   */
  family?: string;
  name: string;
  /** Short label for chips, e.g. "PLA+" */
  short: string;
  desc: string;
  /** Default retail price of a spool in Israel, ILS. Editable in /admin. */
  spoolPriceILS: number;
  /** Spool net weight in kg. */
  spoolKg: number;
  /** Customer-facing surcharge per item for choosing this material. */
  priceAdd: number;
};

// ─── Shop products (pet tags, office & home) ─────────────────────────────────
export type ProductCategory = "pets" | "office" | "home" | "trendy" | "statues" | "screen" | "smoke" | "b2b";

export type ProductArtId =
  | "bone" | "round" | "heart" | "fish" | "paw" | "qr" | "bagholder" | "scoop"
  | "penholder" | "cableclip" | "headphones" | "phonestand" | "coaster" | "hook"
  | "keyrack" | "cardholder" | "planter" | "bagclip" | "bookmark" | "doorsign"
  | "organizer" | "lighter" | "phonecase" | "dogtag" | "luggage" | "nameplate"
  | "keychain" | "bagtag" | "brushcase" | "pokerchip" | "ashtray" | "cigcase"
  // Statues / display pieces (עמודת הפסלים)
  | "bust" | "chess" | "dragonstatue" | "lowpoly" | "vase" | "trophy"
  | "moon" | "torso";

export type ProductOption = {
  id: string;
  label: string;
  priceAdd: number;
};

export type Product = {
  id: string;
  category: ProductCategory;
  /** Every shelf it is listed on; defaults to [category] when absent. */
  categories?: ProductCategory[];
  name: string;
  desc: string;
  price: number;
  size: string;
  time: string;
  /** Print time in hours (for costing). */
  hours: number;
  /** Filament weight in grams (for costing). */
  grams: number;
  /** Print time and weight for the AMS (multi-colour) plate, when one exists. */
  hoursAms?: number;
  gramsAms?: number;
  /** Size options, lightest first. `grams`/`hours` are always the first one. */
  plates?: { g: number; h: number }[];
  art: ProductArtId;
  hue: number;
  tag?: string;
  ams?: boolean;
  /** Every photograph of it, cover first. One picture undersells most models. */
  images?: string[];
  /** Default material family. */
  material?: MaterialId;
  /** The colour the model is photographed in, as a hex, when the source names one. */
  defaultColor?: string;
  /** Listing stats (demo counters until there is a backend). */
  rating?: number;
  orders?: number;
  /**
   * Downloads on the platform the model was published on. Real, unlike the two
   * above — it is the designer's own figure — and it is what orders the
   * shelves. Absent on anything the shop drew itself.
   */
  downloads?: number;
  /** Max colours offered (1 = single colour, 2-4 = AMS). Defaults to ams ? 2 : 1. */
  colors?: number;
  /**
   * Separate printed pieces sold as one product.
   *
   * Only for a product that is genuinely several different models handled one
   * by one — a mystery box, not a set of six identical clips that come off one
   * plate together. It scales the hands-on cost; see CostInput.pieces.
   */
  pieces?: number;
  /**
   * The contents are deliberately not known to the customer.
   *
   * The shop otherwise tells you when your print starts and lets you watch it
   * on the livestream — which, for a box whose whole product is not knowing
   * what is inside, would hand the surprise away before it ships. So a
   * surprise product says so on its own page: no notification while it
   * prints, no live view of it, and the footage afterwards.
   */
  surprise?: boolean;
  isNew?: boolean;
  /** Optional engraving/text field on the product (pet name, phone…). */
  engraving?: { label: string; placeholder: string; max: number; second?: { label: string; placeholder: string; max: number } };
  options?: { label: string; items: ProductOption[] };
  /** Credit for an imported design — CC-BY requires naming the designer. */
  creator?: string;
  /** Original (usually English) title of an imported model. */
  nameEn?: string;
  /** Photograph of the printed model, when the source published one. */
  image?: string;
  source?: FidgetSource;
  sourceUrl?: string;
  license?: string;
};

// ─── Configurator products ───────────────────────────────────────────────────
export type ConfigProductId =
  | "keychain"
  | "name_keychain"
  | "keycap_keychain"
  | "pet_tag"
  | "dog_tag"
  | "phone_case"
  | "lighter_case"
  | "luggage_tag"
  | "name_plate"
  | "coaster"
  | "wall_hook"
  | "cable_clip"
  | "bookmark"
  | "bag_tag"
  | "brush_case"
  | "poker_chip"
  | "ashtray"
  | "slim_wallet";

export type ConfigModel = { id: string; label: string };

export type ConfigProduct = {
  id: ConfigProductId;
  label: string;
  desc: string;
  art: ProductArtId;
  basePrice: number;
  /** A photograph of a real print of this kind of thing, for the picker. */
  image?: string;
  hours: number;
  grams: number;
  material: MaterialId;
  /** Shows the base-shape step (round / rect / emblem / custom). */
  hasShape: boolean;
  /** Shape choices for this product. Defaults to SHAPES when not given. */
  shapes?: Shape[];
  /** Shows the size step (uses SIZES for keychain, or `sizes` below). */
  hasSize: boolean;
  /** Shows the text step. */
  hasText: boolean;
  /** Flat printable face available for the free designer. */
  hasDesigner: boolean;
  /** Device / model picker (phone cases, lighter cases). */
  models?: { label: string; items: ConfigModel[] };
  /** Product-specific sizes (when not using the keychain SIZES). */
  sizes?: Size[];
  /** Printable face in millimetres [width, height] for the designer canvas. */
  face: [number, number];
};

// ─── Free designer (PowerPoint-style canvas) ─────────────────────────────────
export type DesignFontId =
  | "heebo"
  | "rubik"
  | "assistant"
  | "secular"
  | "frank"
  | "suez"
  | "karantina"
  | "mono";

export type DesignShapeKind =
  | "rect"
  | "roundrect"
  | "circle"
  | "triangle"
  | "star"
  | "hexagon"
  | "heart"
  | "arrow"
  | "diamond"
  | "line";

export type DesignTextElement = {
  id: string;
  kind: "text";
  text: string;
  font: DesignFontId;
  size: number;
  bold: boolean;
  fill: string;
  x: number;
  y: number;
  rotation: number;
};

export type DesignShapeElement = {
  id: string;
  kind: "shape";
  shape: DesignShapeKind;
  fill: string;
  stroke: string | null;
  strokeWidth: number;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
};

export type DesignElement = DesignTextElement | DesignShapeElement;

export type Design = {
  /** Canvas size in millimetres (the product face). */
  w: number;
  h: number;
  elements: DesignElement[];
};
