"use client";
import { useEffect, useState } from "react";
import { useDesignPreview } from "@/lib/design-preview";

/**
 * What is left of the Design Lab's "unslop" previews (lib/design-preview.ts).
 * The loader below is live for everyone; the boot and useUnslop serve the
 * previews still waiting for a decision (ScrollPrint.tsx).
 */
export const useUnslop = (id: number) => useDesignPreview((s) => s.unslop.includes(id));

/** Reads `?unslop=125` once, and mirrors the switches onto <html> for the CSS ones. */
export default function UnslopBoot() {
  const unslop = useDesignPreview((s) => s.unslop);
  const setUnslop = useDesignPreview((s) => s.setUnslop);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("unslop");
    if (q) setUnslop([...q].map(Number).filter((n) => n >= 1 && n <= 5));
  }, [setUnslop]);
  useEffect(() => {
    const el = document.documentElement;
    if (unslop.length) el.dataset.unslop = unslop.join(" ");
    else delete el.dataset.unslop;
  }, [unslop]);
  return null;
}

/**
 * The printer loading screen (owner's pick, 30.11): the logo "printed" layer
 * by layer, a second and a half, once per entry to the site. Coming back to
 * the home page from another page does not play it again (`played` lives as
 * long as the page does), and anyone who asked for less motion never sees it.
 * The page is already rendered underneath, so search engines and slow phones
 * lose nothing; it only covers it.
 */
let played = false;
export function UnslopLoader() {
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
      const p = Math.min(1, (t - t0) / 1500);
      setPct(Math.round(p * 100));
      if (p < 1) raf = requestAnimationFrame(tick);
      else setTimeout(() => setGone(true), 350);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  if (gone) return null;
  return (
    <div
      // u3d-loader: a CSS fade at 1.9s whatever the script does, so a blocked
      // or failed script can never leave the page covered.
      className="u3d-loader fixed inset-0 z-[90] grid place-items-center bg-ink-950 transition-opacity duration-300"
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
