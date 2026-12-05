"use client";
import { useEffect, useState } from "react";

/**
 * The printer loading screen (owner's pick, 30.11): the logo "printed" layer
 * by layer, a second and a half, once per entry to the site. Coming back to
 * the home page from another page does not play it again (`played` lives as
 * long as the page does), and anyone who asked for less motion never sees it.
 * The page is already rendered underneath, so search engines and slow phones
 * lose nothing; it only covers it.
 */
// Shortened 5.12 (owner): 0.6s draw, was 1.5s and read as 4-5s on phones.
let played = false;
export default function PrintLoader() {
  // Rendered into the static HTML so it covers the very first paint; a
  // return visit to the home page (or reduced motion) drops it on mount.
  const [pct, setPct] = useState(0);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (played || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { queueMicrotask(() => setGone(true)); return; }
    played = true;
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / 600);
      setPct(Math.round(p * 100));
      if (p < 1) raf = requestAnimationFrame(tick);
      else setTimeout(() => setGone(true), 100);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  if (gone) return null;
  return (
    <div
      // u3d-loader: a CSS fade at 0.8s whatever the script does, so a blocked
      // or failed script can never leave the page covered.
      className="u3d-loader fixed inset-0 z-[90] grid place-items-center bg-ink-950 transition-opacity duration-150"
      style={{ opacity: pct >= 100 ? 0 : 1 }}
      aria-hidden
    >
      <div className="grid justify-items-center gap-6">
        <div className="relative font-black text-[96px] md:text-[150px] leading-none tracking-tight select-none" dir="ltr">
          {/* The outline is the model; the fill rises like layers on a bed. */}
          <span className="text-transparent" style={{ WebkitTextStroke: "1.5px rgba(8,154,71,0.55)" }}>U3D</span>
          <span
            className="absolute inset-0 text-flame"
            style={{
              clipPath: `inset(${100 - pct}% 0 0 0)`,
              backgroundImage: "repeating-linear-gradient(0deg, rgba(0,0,0,0.18) 0 1px, transparent 1px 4px)",
              WebkitBackgroundClip: "text",
            }}
          >
            U3D
          </span>
          {/* The nozzle, riding the current layer. */}
          <span
            className="absolute left-0 right-0 h-[3px] bg-white/80 shadow-[0_0_12px_rgba(255,255,255,0.8)]"
            style={{ bottom: `${pct}%` }}
          />
        </div>
        <div className="font-mono text-sm text-ink-300" dir="ltr">
          {String(pct).padStart(3, " ")}% · layer {Math.round(pct * 0.42)}/42
        </div>
      </div>
    </div>
  );
}
