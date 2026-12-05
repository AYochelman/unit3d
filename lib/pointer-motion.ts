import type { PointerEvent } from "react";

/*
 * Two named hover effects, as plain event handlers to spread on an element.
 * Mouse only (a finger has no hover), and nothing under prefers-reduced-motion.
 * The inline transform is cleared on leave, so the element's own classes
 * (hover lift, active press) take over again.
 */

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const clear = (e: PointerEvent<HTMLElement>) => {
  e.currentTarget.style.transform = "";
};

/** Pointer position inside the element, -0.5 … 0.5 on each axis. */
const at = (e: PointerEvent<HTMLElement>) => {
  const r = e.currentTarget.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width - 0.5, y: (e.clientY - r.top) / r.height - 0.5 };
};

/** 3D tilt card: leans toward the mouse, up to `deg` degrees, and lifts 4px. */
export const tilt = (deg = 6) => ({
  onPointerMove: (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse" || still()) return;
    const { x, y } = at(e);
    e.currentTarget.style.transform =
      `perspective(800px) rotateX(${(-y * deg * 2).toFixed(2)}deg) rotateY(${(x * deg * 2).toFixed(2)}deg) translateY(-4px)`;
  },
  onPointerLeave: clear,
});

/** Magnetic button: drifts toward the mouse, up to `px` pixels, and snaps back. */
export const magnetic = (px = 8) => ({
  onPointerMove: (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse" || still()) return;
    const { x, y } = at(e);
    e.currentTarget.style.transform = `translate(${(x * px * 2).toFixed(1)}px, ${(y * px * 2).toFixed(1)}px)`;
  },
  onPointerLeave: clear,
});
