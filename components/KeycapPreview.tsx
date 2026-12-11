import { KEYCAP_ICONS, keycapLetters, type KeycapIconId } from "@/lib/keycaps";

const KEY = 40, GAP = 6, PAD = 8, RING = 34;

/** Darken a #rrggbb colour by `f` (0..1) for the key sides and the base. */
function shade(hex: string, f: number) {
  const n = parseInt(hex.replace("#", ""), 16);
  const c = (v: number) => Math.round(v * (1 - f)).toString(16).padStart(2, "0");
  return `#${c(n >> 16)}${c((n >> 8) & 255)}${c(n & 255)}`;
}

/** Light filament → dark legends, so a white or yellow keychain stays readable. */
const legendFor = (hex: string) => {
  const n = parseInt(hex.replace("#", ""), 16);
  return (n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 > 170 ? "#1a1a1a" : "#ffffff";
};

/**
 * The keycap keychain, flat: letters read right to left like the name, the
 * icon key last on the left, the ring beyond it.
 */
export default function KeycapPreview({ text, icon, color }: { text: string; icon: KeycapIconId; color: string }) {
  const letters = keycapLetters(text);
  const iconPath = KEYCAP_ICONS.find((i) => i.id === icon)?.path;
  const keys: ({ letter: string } | { path: string })[] = [...letters.map((letter) => ({ letter })), ...(iconPath ? [{ path: iconPath }] : [])];
  const n = Math.max(1, keys.length);
  const bodyW = PAD * 2 + n * KEY + (n - 1) * GAP;
  const W = RING + bodyW, H = KEY + PAD * 2;
  const ink = legendFor(color);

  return (
    <svg viewBox={`-4 -4 ${W + 8} ${H + 14}`} className="w-[88%] max-w-[560px] drop-shadow-[0_10px_18px_rgba(0,0,0,0.45)]" role="img" aria-label={`מחזיק מקשים: ${letters.join("")}`}>
      {/* ring */}
      <circle cx={RING / 2 - 2} cy={H / 2} r={RING / 2 - 6} fill="none" stroke="#c9ccd1" strokeWidth={3.5} />
      <rect x={RING - 12} y={H / 2 - 7} width={18} height={14} rx={7} fill={shade(color, 0.3)} />
      {/* base */}
      <rect x={RING} y={4} width={bodyW} height={H} rx={9} fill={shade(color, 0.35)} />
      <rect x={RING} y={0} width={bodyW} height={H} rx={9} fill={shade(color, 0.18)} />
      {keys.map((k, i) => {
        // Index 0 is the first letter: rightmost.
        const x = RING + bodyW - PAD - KEY - i * (KEY + GAP);
        return (
          <g key={i} transform={`translate(${x} ${PAD})`}>
            <rect width={KEY} height={KEY} rx={7} y={3} fill={shade(color, 0.28)} />
            <rect width={KEY} height={KEY} rx={7} fill={color} />
            <rect x={4} y={3} width={KEY - 8} height={KEY - 10} rx={5} fill="#fff" opacity={0.08} />
            {"letter" in k ? (
              <text x={KEY / 2} y={KEY / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={22} fontWeight={800} fill={ink} fontFamily="var(--font-sans), sans-serif">
                {k.letter}
              </text>
            ) : (
              <path d={k.path} fill={icon === "star" || icon === "crown" ? "#ffd43b" : ink} transform={`translate(${KEY / 2 - 11} ${KEY / 2 - 11}) scale(${22 / 24})`} />
            )}
          </g>
        );
      })}
    </svg>
  );
}
