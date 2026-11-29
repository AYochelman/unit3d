"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Icon from "@/components/ui/Icon";
import { photoSrc, assetSrc } from "@/lib/assets";
import { cn } from "@/lib/cn";
import { useNow } from "@/components/bf/BlackFridayBar";
import { useAdminStore } from "@/lib/admin-store";
import { useLivePricer } from "@/lib/live-price";
import { dailyPick } from "@/lib/daily";
import { fmtILS } from "@/lib/format";
import { RevealImg, useUnslop } from "./Unslop";

/**
 * The five things this shop does, one at a time.
 *
 * A shelf of four hundred models tells a visitor nothing about which of them
 * is for him. Five slides do: a business, a soldier, a home, a desk, and the
 * machine itself. Each one goes somewhere different, because a slide that
 * looks like a door and behaves like a picture is worse than no slide.
 *
 * Everything here is real: photographs of things printed on this machine, and
 * a clip of the printer running. Nothing is a stock photo.
 */
type Slide = {
  id: string;
  kicker: string;
  title: string;
  line: string;
  href: string;
  photo?: string;
  video?: string;
  poster?: string;
  /**
   * This slide has no photograph yet.
   *
   * It still asks for `photo` first: the moment that file exists the slide
   * becomes a normal two-column one with the picture in it, and no code has to
   * change. Until then it renders as a single centred column of type — a
   * deliberate slide rather than a picture panel standing empty, and better
   * than the drawn emblem that used to fill it, which read as clip art next to
   * four real photographs.
   */
  art?: boolean;
};

const SLIDES: Slide[] = [
  {
    id: "b2b",
    kicker: "לעסקים",
    title: "עיצוב עסקי",
    line: "כרטיסי ביקור, שלטים ומתנות ללקוחות — עם הלוגו שלכם בולט מהחומר.",
    href: "/b2b",
    photo: "/img/hero/biz-card-unit3d.webp",
  },
  {
    id: "soldiers",
    kicker: "לחיילים",
    title: "עיצוב מותאם לחיילים",
    line: "סמל היחידה שלכם, בצבעים שלו, מודפס בגודל שתבחרו.",
    href: "/catalog",
    photo: "/img/hero/soldiers-432.webp",
    art: true,
  },
  {
    id: "home",
    kicker: "לבית",
    title: "מוצרים אישיים לבית",
    line: "שלטים לדלת בעיצוב אישי, אגרטלים ומארגנים שנראים כמו חנות עיצוב ולא כמו הדפסה.",
    href: "/home",
    photo: "/img/hero/door-signs.webp",
  },
  {
    id: "office",
    kicker: "למשרד",
    title: "מוצרים מותאמים למשרד",
    line: "מעמדים, מארגנים וקליפסים — לשולחן שעובדים עליו כל יום.",
    href: "/office",
    photo: "img/catalog/3b14e49e6777c7e0.webp",
  },
  {
    id: "live",
    kicker: "שידור חי",
    title: "צפו בנו מדפיסים",
    line: "המדפסת משדרת מהסטודיו בזמן אמת. בלי עריכה, בלי פילטרים.",
    href: "/#live",
    video: "/videos/hero-live.mp4",
    poster: "/videos/posters/hero-live.jpg",
  },
];

const EVERY_MS = 6000;

/**
 * "מוצר היום" as the first slide — the same pick as the home-page section
 * (the owner's choice from /admin, or the one the date points at). Added after
 * mount only: the static HTML was built on another day.
 */
function useSlides(): Slide[] {
  const now = useNow(60_000);
  const daily = useAdminStore((s) => s.daily);
  const priceOf = useLivePricer();
  if (now == null) return SLIDES;
  const pick = dailyPick(daily, now);
  if (!pick) return SLIDES;
  const it = pick.item;
  const price = priceOf({ id: it.id, price: it.price, grams: it.grams, hours: it.hours, material: it.material, colors: 1 });
  const desc = it.desc.length > 90 ? `${it.desc.slice(0, 88).trimEnd()}…` : it.desc;
  return [
    { id: "daily", kicker: "מוצר היום", title: it.name, line: price > 0 ? `\u2066${fmtILS(price)}\u2069 · ${desc}` : desc, href: it.href, photo: it.image },
    ...SLIDES,
  ];
}

export default function HeroCarousel() {
  const slides = useSlides();
  const reveal = useUnslop(2);
  const [at, setAt] = useState(0);
  // Which "art" slides turned out to have a real photograph behind them.
  //
  // Asked with an Image() rather than with onLoad on a rendered <img>: this is
  // a static export, so that tag is already in the HTML and already finished
  // loading before React attaches a handler to it — the event never fires and
  // the slide stays text-only next to a photograph that is sitting right there.
  const [shown, setShown] = useState<Record<string, boolean>>({});
  useEffect(() => {
    let alive = true;
    for (const s of SLIDES) {
      if (!s.art || !s.photo) continue;
      const probe = new Image();
      probe.onload = () => {
        if (alive) setShown((m) => (m[s.id] ? m : { ...m, [s.id]: true }));
      };
      probe.src = photoSrc(s.photo);
    }
    return () => { alive = false; };
  }, []);
  const [paused, setPaused] = useState(false);
  const n = slides.length;
  const go = useCallback((i: number) => setAt(((i % n) + n) % n), [n]);

  // Someone who asked for less motion gets none: the slides stay where they
  // are and the dots still work.
  const [auto, setAuto] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setAuto(!m.matches);
    apply();
    m.addEventListener("change", apply);
    return () => m.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    if (!auto || paused) return;
    const id = setInterval(() => setAt((i) => (i + 1) % n), EVERY_MS);
    return () => clearInterval(id);
  }, [auto, paused, n]);

  // A swipe is how this is used on a phone.
  const touchX = useRef(0);

  return (
    <div
      className="max-w-5xl mx-auto px-6 md:px-10 mb-12 md:mb-16"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div
        className="relative rounded-2xl overflow-hidden border border-ink-800 bg-ink-950"
        onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          const dx = e.changedTouches[0].clientX - touchX.current;
          // RTL: dragging left moves forward, the way a page turns here.
          if (Math.abs(dx) > 40) go(at + (dx < 0 ? 1 : -1));
        }}
      >
        {/* Two columns, not a stretched backdrop.
            The catalogue photographs are 400px wide — the size a shop listing
            needs. Blown across a 16:9 banner they turn to mush, and a slide
            whose picture is a drawing ends up mostly empty space. Given its own
            panel, each picture is shown at a size it can actually fill, and the
            words sit beside it instead of on top of it. */}
        <div className="relative min-h-[320px] sm:min-h-[360px] md:min-h-[420px]">
          {slides.map((s, i) => (
            <Link
              key={s.id}
              href={s.href}
              aria-hidden={i !== at}
              tabIndex={i === at ? 0 : -1}
              className={cn(
                "absolute inset-0 grid transition-opacity duration-700 motion-reduce:transition-none",
                s.art && !shown[s.id] ? "place-items-center" : "md:grid-cols-2",
                i === at ? "opacity-100" : "opacity-0 pointer-events-none",
              )}
            >
              {(!s.art || shown[s.id]) && (
              <span className="relative flex items-center justify-center p-4 md:p-6 overflow-hidden">
                {s.video ? (
                  <video
                    src={assetSrc(s.video)}
                    poster={assetSrc(s.poster)}
                    autoPlay
                    muted
                    loop
                    playsInline
                    className="max-h-full w-auto max-w-full rounded-xl object-contain"
                  />
                ) : reveal ? (
                  <RevealImg src={photoSrc(s.photo!)} alt={s.title} className="max-h-full w-auto max-w-full rounded-xl object-contain" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={photoSrc(s.photo!)}
                    alt={s.title}
                    // Never enlarged past what the file actually holds: a 400px
                    // photograph shown at 400px is sharp, and at 1000px is mud.
                    className="max-h-full w-auto max-w-full rounded-xl object-contain"
                    loading={i === 0 ? "eager" : "lazy"}
                  />
                )}
              </span>
              )}



              <span
                className={cn(
                  "flex flex-col justify-center p-5 md:p-8",
                  s.art && !shown[s.id] ? "text-center items-center max-w-xl" : "text-right",
                )}
              >
                {s.id === "daily" ? (
                  // The day's pick reads as a badge, not as the quiet mono label
                  // the other slides carry.
                  <span className="self-start inline-flex items-center gap-1.5 rounded-full bg-flame/15 border border-flame/40 px-3 py-1 mb-2.5 text-sm md:text-base font-extrabold text-flame">
                    <Icon name="sparkles" size={15} strokeWidth={2.25} />
                    {s.kicker}
                  </span>
                ) : (
                  <span className="font-mono text-[10px] md:text-xs tracking-widest uppercase text-flame block mb-1.5">
                    {s.kicker}
                  </span>
                )}
                <span className="block text-2xl md:text-4xl font-black tracking-tight text-ink-50 leading-tight">
                  {s.title}
                </span>
                <span className="mt-2 block text-sm md:text-base text-ink-300">
                  {s.line}
                </span>
                <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-flame">
                  {/* RTL: forward is a left-pointing arrow. */}
                  <Icon name="arrowLeft" size={16} />
                  {s.id === "live" ? "לצפייה בשידור" : s.id === "daily" ? "לפרטים" : "לצפייה במדף"}
                </span>
              </span>
            </Link>
          ))}
        </div>

      </div>

      {/* Controls below the frame, never over the words.
          At the edges of a two-column slide they landed on top of the
          sentence, which is both ugly and a target that covers a link. */}
      <div className="mt-3 flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => go(at - 1)}
          aria-label="השקופית הקודמת"
          className="h-11 w-11 sm:h-9 sm:w-9 rounded-full border border-ink-700 text-ink-300 hover:border-flame hover:text-flame transition-colors inline-flex items-center justify-center"
        >
          <Icon name="arrowRight" size={16} />
        </button>

        {slides.map((s, i) => (
          <button
            key={s.id}
            type="button"
            onClick={() => go(i)}
            aria-label={s.title}
            aria-current={i === at}
            className={cn(
              "group inline-flex items-center justify-center",
              // On a phone the dot itself was an 8×8 target — the smallest
              // thing on the page and the one a thumb misses. The button is
              // now 24 wide and 44 tall with the dot centred inside it, which
              // clears WCAG 2.5.8 and does not overlap its neighbour (24 + the
              // row's 12px gap). From `sm` up the button IS the dot again, at
              // the exact size it has always been, so the desktop row does not
              // move by a pixel.
              "h-11 w-6 sm:h-2 sm:w-auto",
            )}
          >
            <span
              className={cn(
                "block h-2 rounded-full transition-all",
                i === at ? "w-7 bg-flame" : "w-2 bg-ink-700 group-hover:bg-ink-600",
              )}
            />
          </button>
        ))}

        <button
          type="button"
          onClick={() => go(at + 1)}
          aria-label="השקופית הבאה"
          className="h-11 w-11 sm:h-9 sm:w-9 rounded-full border border-ink-700 text-ink-300 hover:border-flame hover:text-flame transition-colors inline-flex items-center justify-center"
        >
          <Icon name="arrowLeft" size={16} />
        </button>
      </div>
    </div>
  );
}
