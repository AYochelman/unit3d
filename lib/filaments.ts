import type { Filament } from "./types";

/**
 * The spools on the shelf.
 *
 * A leaf on purpose. This list lived in lib/data.ts, which also holds the
 * product catalogue and therefore imports all twelve thousand lines of
 * imported.generated.ts. lib/inventory.ts wanted nothing from data.ts but
 * these fourteen colours, lib/admin-store.ts wanted one function from
 * inventory, and the root layout renders a component that uses admin-store —
 * so every page on the site, /privacy included, downloaded the entire
 * catalogue before it could paint.
 *
 * Nothing here may import anything heavy, or that chain grows back.
 */
export const FILAMENTS: Filament[] = [
  { id: "black", name: "שחור", hex: "#1a1a1d", desc: "PLA Matte" },
  { id: "white", name: "לבן שלג", hex: "#EEEDE8", desc: "PLA Marble" },
  { id: "orange", name: "כתום", hex: "#F76C1B", desc: "PLA+" },
  { id: "red", name: "אדום פרארי", hex: "#B41C17", desc: "PLA+" },
  { id: "blue", name: "כחול רויאל", hex: "#2E3DAA", desc: "PLA" },
  { id: "cyan", name: "טורקיז", hex: "#1E96CC", desc: "PLA Silk" },
  { id: "green", name: "ירוק זית", hex: "#586433", desc: "PLA Army" },
  { id: "gold", name: "זהב", hex: "#C9A227", desc: "PLA Silk" },
  { id: "silver", name: "כסף", hex: "#8A8D91", desc: "PLA Silk" },
  { id: "purple", name: "סגול חצות", hex: "#603BA0", desc: "PLA" },
  { id: "pink", name: "ורוד בזוקה", hex: "#FE5D80", desc: "PLA" },
  { id: "glow", name: "זוהר בחושך", hex: "#7EE787", desc: "Glow PLA", kind: "glow" },
];
