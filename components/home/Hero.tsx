import Btn from "@/components/ui/Btn";
import { CONTACT } from "@/lib/contact";
import HeroLogo from "./HeroLogo";
import PrinterPanel from "./PrinterPanel";
import HeroCarousel from "./HeroCarousel";
import ShelfMarquee from "./ShelfMarquee";
import HeroVideo from "./HeroVideo";
import HeroTitle from "./HeroTitle";
import PrintLoader from "./PrintLoader";

export default function Hero() {
  return (
    // overflow-clip, not -hidden: "hidden" makes a box a scroll container, and
    // the hero's scroll timeline would then watch a box that never scrolls.
    <section className="relative isolate overflow-clip" aria-label="Hero">
      {/* Less text, one big title (owner's pick, 30.11): the live badge, the
          paragraph and the four facts are gone; the logo, the title and two
          buttons are what the eye lands on. */}
      <PrintLoader />
      {/* Banner — the printer at work behind the text and CTAs */}
      <div className="hero-banner relative isolate overflow-clip bg-ink-950">
        <div className="absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
          <HeroVideo />
          {/* Readability: the plate in the footage is bright, so the clip is
              dimmed in CSS and shaded here until every frame holds the white
              and the green headline at 4.5:1 or better. */}
          <div
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse 55% 50% at 50% 52%, rgba(4,17,11,0.88) 0%, rgba(4,17,11,0.65) 55%, transparent 100%), linear-gradient(180deg, rgba(4,17,11,0.55) 0%, rgba(4,17,11,0.7) 55%, rgba(4,17,11,0.85) 100%)",
            }}
          />
          <div
            className="absolute inset-0"
            style={{ background: "radial-gradient(ellipse at center, rgba(17,184,89,0.06) 0%, transparent 60%)" }}
          />
          <div className="hero-shade absolute inset-0 bg-ink-950/60" />
          <div className="absolute inset-0 printer-grid opacity-10" />
        </div>

        <div className="relative z-10 max-w-4xl mx-auto px-5 sm:px-6 md:px-10 pt-8 sm:pt-16 md:pt-20 pb-10 sm:pb-12 md:pb-16 text-center">
          <div className="hero-copy">
          <HeroLogo className="u3d-hero mx-auto w-[168px] sm:w-[240px] md:w-[340px] h-auto mb-4 sm:mb-6 md:mb-8" />
          <HeroTitle />
          {/* Day 3 (owner, 20.12): what, for whom, from what price and how fast, before any scroll. */}
          <p className="mt-5 sm:mt-6 max-w-2xl mx-auto text-base sm:text-lg leading-relaxed sm:leading-relaxed text-ink-200">
            מחזיקי מפתחות וסמלי יחידה לחיילים, מתנות אישיות ומוצרים ממותגים לעסקים. החל מ־15 ש״ח, ייצור תוך 3-5 ימי עסקים בגבעתיים.
          </p>
          </div>
          <div className="hero-ctas mt-8 sm:mt-10 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
            <Btn as="a" href="/configurator?product=name_keychain" size="lg" icon="sparkles" magnetic>
              עצבו מחזיק עם שם, החל מ־15 ש״ח
            </Btn>
            <Btn as="a" href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer" size="lg" variant="outline">
              שלחו קובץ או רעיון בוואטסאפ
            </Btn>
          </div>
          <p className="mt-5 text-sm text-ink-300 max-w-2xl mx-auto">
            רואים הדמיה ומאשרים לפני התשלום. המחירים כוללים מע״מ. איסוף מגבעתיים חינם, משלוח בדואר או שליח בערים נבחרות.
          </p>
        </div>
      </div>

      <div className="mb-8 sm:mb-12">
        <ShelfMarquee />
      </div>

      <HeroCarousel />

      {/* Machine readout — replaces the missing hero video with live printer data */}
      <div className="max-w-6xl mx-auto px-5 sm:px-6 md:px-10 pb-12 sm:pb-20 md:pb-28">
        <PrinterPanel />
      </div>

    </section>
  );
}
