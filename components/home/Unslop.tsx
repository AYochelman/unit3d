"use client";
import { useEffect, useRef, useState } from "react";
import { useDesignPreview } from "@/lib/design-preview";

/**
 * The five Design Lab previews (lib/design-preview.ts → UNSLOP).
 *
 * Nothing here runs for a visitor: every piece checks the owner's switches,
 * which live in memory in the browser that set them (or come from
 * `?unslop=…` in the address). Ideas 1 and 4 are CSS on html[data-unslop];
 * 2, 3 and 5 are the components below and in ScrollPrint.tsx.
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
 * Idea 3: the logo "printed" layer by layer before the page shows. Once per
 * page load, about a second and a half.
 */
export function UnslopLoader() {
  const on = useUnslop(3);
  const [pct, setPct] = useState(0);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (!on) return;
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
  }, [on]);
  if (!on || gone) return null;
  return (
    <div
      className="fixed inset-0 z-[90] grid place-items-center bg-ink-950 transition-opacity duration-300"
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

/**
 * Idea 2: a photo shown as a slicer preview (green, in layers); a finger or
 * the cursor wipes it away to the real print, and it slowly grows back.
 */
export function RevealImg({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const img = useRef<HTMLImageElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = img.current, c = cv.current;
    if (!el || !c) return;
    let raf = 0, alive = true;
    const slicer = document.createElement("canvas");
    const setup = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return false;
      // Sit exactly on the picture, whatever size the slide gave it.
      Object.assign(c.style, { left: `${el.offsetLeft}px`, top: `${el.offsetTop}px`, width: `${w}px`, height: `${h}px` });
      const dpr = Math.min(2, window.devicePixelRatio);
      for (const k of [c, slicer]) { k.width = w * dpr; k.height = h * dpr; }
      const s = slicer.getContext("2d")!;
      // A slicer preview: one green, shaded by the shape, in visible layers.
      s.filter = "grayscale(1) contrast(1.4) brightness(1.1)";
      s.drawImage(el, 0, 0, slicer.width, slicer.height);
      s.filter = "none";
      s.globalCompositeOperation = "multiply";
      s.fillStyle = "#089a47";
      s.fillRect(0, 0, slicer.width, slicer.height);
      s.globalCompositeOperation = "source-over";
      s.fillStyle = "rgba(0,0,0,0.35)";
      for (let y = 0; y < slicer.height; y += 3 * dpr) s.fillRect(0, y, slicer.width, dpr);
      const ctx = c.getContext("2d")!;
      ctx.drawImage(slicer, 0, 0);
      return true;
    };
    const start = () => {
      if (!setup()) return;
      const ctx = c.getContext("2d")!;
      // Grow back: paint the slicer image faintly over everything each frame.
      const loop = () => {
        if (!alive) return;
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 0.025;
        ctx.drawImage(slicer, 0, 0);
        ctx.globalAlpha = 1;
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    };
    if (el.complete && el.naturalWidth) start();
    else el.addEventListener("load", start, { once: true });
    const wipe = (e: PointerEvent) => {
      const r = c.getBoundingClientRect();
      const k = c.width / r.width;
      const ctx = c.getContext("2d")!;
      const x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k, rad = Math.min(46, r.width * 0.12) * k;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, "rgba(0,0,0,1)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = "source-over";
    };
    c.addEventListener("pointermove", wipe);
    return () => { alive = false; cancelAnimationFrame(raf); c.removeEventListener("pointermove", wipe); };
  }, [src]);
  return (
    <span className="relative flex h-full w-full items-center justify-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={img} src={src} alt={alt} className={className} />
      <canvas ref={cv} className="absolute rounded-xl touch-pan-y" aria-hidden />
    </span>
  );
}
