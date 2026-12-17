"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { assetSrc } from "@/lib/assets";

/**
 * "מוצר אמיתי שזז בגלילה" (owner's pick, 17.12, from a TikTok on 3D landing
 * pages): the articulated crystal dragon turns a full circle and crosses the
 * screen as the section scrolls past.
 *
 * What reaches the browser is 72 renders of the real print file, not the file:
 * the model's licence allows selling prints, not passing the mesh on (same
 * reasoning as SpinViewer). Frames are drawn on a canvas once all are loaded,
 * so scrubbing never flickers while an <img> waits for its next src.
 */
const FRAMES = Array.from({ length: 72 }, (_, i) => `/demo/dragon/f${String(i).padStart(2, "0")}.webp`);

const STEPS = [
  { eyebrow: "פלקסי מפרקי", title: "דרקון גביש. כל חוליה זזה.", body: "מודפס בחתיכה אחת, בלי הרכבה. יוצא מהמדפסת כבר מתפתל." },
  { eyebrow: "שני צבעים", title: "לבן וטורקיז, או מה שתבחרו", body: "הקוצים בצבע אחד והגוף בצבע שני, בהדפסה אחת עם AMS." },
  { eyebrow: "הכי מבוקש אצלנו", title: "הדרקון שכולם רוצים על השולחן", body: "222 אלף הורדות של הדגם בעולם. אצלנו הוא מגיע מודפס, עד הבית." },
];

export default function ScrollDragonDemo() {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const imgs = useRef<HTMLImageElement[]>([]);
  const [loaded, setLoaded] = useState(0);
  const [p, setP] = useState(0);

  useEffect(() => {
    let done = 0;
    imgs.current = FRAMES.map((f) => {
      const im = new Image();
      im.onload = () => setLoaded(++done);
      im.src = assetSrc(f);
      return im;
    });
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const el = wrap.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const span = r.height - innerHeight;
      setP(Math.min(1, Math.max(0, -r.top / span)));
    };
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => { removeEventListener("scroll", onScroll); removeEventListener("resize", onScroll); };
  }, []);

  const ready = loaded === FRAMES.length;
  const frame = Math.round(p * (FRAMES.length - 1));
  useEffect(() => {
    const c = canvas.current, im = imgs.current[frame];
    if (!ready || !c || !im) return;
    const g = c.getContext("2d");
    if (!g) return;
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(im, 0, 0, c.width, c.height);
  }, [frame, ready]);

  // Which text block is up, and where the dragon sits: away from the text, centre at the end.
  const step = Math.min(STEPS.length - 1, Math.floor(p * STEPS.length));
  const x = [-22, 22, 0][step];
  const y = [0, 0, -16][step];
  const scale = [1, 1, 0.78][step];

  return (
    <div ref={wrap} className="relative" style={{ height: "320vh" }}>
      <div className="sticky top-0 h-screen overflow-hidden flex items-center">
        <canvas
          ref={canvas}
          width={720}
          height={720}
          aria-label="דרקון גביש מסתובב"
          className="absolute left-1/2 top-1/2 w-[min(78vw,620px)] h-auto transition-transform duration-700 ease-out motion-reduce:transition-none"
          style={{ transform: `translate(calc(-50% + ${x}vw), calc(-50% + ${y}vh)) scale(${scale})` }}
        />
        {!ready && (
          <div className="absolute inset-x-0 bottom-6 text-center text-xs text-ink-400 font-mono" dir="ltr">
            {loaded}/{FRAMES.length}
          </div>
        )}
        {STEPS.map((s, i) => (
          <div
            key={s.title}
            className={`absolute max-w-sm px-6 transition-opacity duration-500 ${i === step ? "opacity-100" : "opacity-0 pointer-events-none"} ${
              i === 0 ? "right-0" : i === 1 ? "left-0" : "inset-x-0 mx-auto bottom-10 text-center"
            }`}
          >
            <div className="text-flame text-sm font-medium mb-2">{s.eyebrow}</div>
            <h3 className="text-3xl md:text-4xl font-bold leading-tight">{s.title}</h3>
            <p className="text-ink-300 mt-3 leading-relaxed">{s.body}</p>
            {i === STEPS.length - 1 && (
              <Link href="/fidgets/mw-55289" className="inline-flex mt-5 h-11 items-center px-5 rounded-xl bg-flame text-white font-medium">
                לדרקון בחנות
              </Link>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
