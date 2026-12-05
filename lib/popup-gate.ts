import { readConsent, subscribeConsent } from "./consent";

const ENGAGED_AFTER_MS = 20_000;

/**
 * Popups wait for an engaged visitor (owner, 5.12): a screen's worth of scroll
 * or 20 seconds on the page, and never while the cookie banner is still up, so
 * at most one thing covers the page at a time. Returns a cancel function.
 */
export function whenEngaged(cb: () => void): () => void {
  let done = false;
  let unsub: (() => void) | null = null;
  const cleanup = () => {
    clearTimeout(t);
    window.removeEventListener("scroll", onScroll);
    unsub?.();
  };
  const fire = () => {
    if (done) return;
    // The banner is not shown under a Pages subpath (CookieConsent), so don't wait for it there.
    if (readConsent() === "unset" && !process.env.NEXT_PUBLIC_BASE_PATH) {
      if (!unsub) unsub = subscribeConsent(() => readConsent() !== "unset" && setTimeout(fire, 1500));
      return;
    }
    done = true;
    cleanup();
    cb();
  };
  const onScroll = () => {
    if (window.scrollY > window.innerHeight) fire();
  };
  const t = setTimeout(fire, ENGAGED_AFTER_MS);
  window.addEventListener("scroll", onScroll, { passive: true });
  return () => {
    done = true;
    cleanup();
  };
}
