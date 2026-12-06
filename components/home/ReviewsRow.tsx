"use client";
import Link from "next/link";
import SectionHead from "@/components/ui/SectionHead";
import Pill from "@/components/ui/Pill";
import Icon from "@/components/ui/Icon";
import { photoSrc } from "@/lib/assets";
import Btn from "@/components/ui/Btn";
import Image from "next/image";
import ProductArt from "@/components/ProductArt";
import { useReviews } from "@/lib/use-reviews";
import type { Review, ReviewSeg } from "@/lib/types";

const SEG_LABEL: Record<ReviewSeg, string> = {
  private: "פרטי",
  soldier: "חייל",
  family: "מתנה",
  b2b: "עסקי",
};

const SEG_TONE: Record<ReviewSeg, "neutral" | "flame" | "cyan" | "good"> = {
  private: "neutral",
  soldier: "flame",
  family: "good",
  b2b: "cyan",
};

// The honest state when there are no reviews yet: the section below returns
// null rather than printing a rating nobody gave. Only reviews that carry a
// rating count towards it; a photograph with no stars is still a review, it is
// just not a score.
const avgOf = (list: Review[]) => {
  const rated = list.filter((r) => r.stars);
  return rated.length
    ? (rated.reduce((n, r) => n + (r.stars ?? 0), 0) / rated.length).toFixed(1)
    : null;
};

// photoSrc handles the base path GitHub Pages serves the site under; next/image
// does NOT prefix it onto a local src when images are unoptimised, which is why
// the studio photographs once 404'd live while the catalogue ones worked.
const photoUrl = (p?: string) => photoSrc(p);

function Stars({ n }: { n: number }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${n} מתוך 5`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <Icon
          key={i}
          name="star"
          size={13}
          className={i < n ? "fill-current text-flame" : "text-ink-700"}
        />
      ))}
    </span>
  );
}

/**
 * One review card: a picture of what they ordered, the rating, the comment,
 * and who wrote it.
 *
 * The picture band is drawn only when there is something true to put in it: a
 * photograph the customer sent, or a product illustration the review actually
 * names. A review that is words alone used to get `art ?? "keychain"` — a
 * drawing of a keyring over a review about frogs, which looks like a picture
 * that failed to load and tells the reader something that is not so. Without
 * the band the card is the review, which is what it is.
 */
function ReviewCard({ r }: { r: Review }) {
  const photo = photoUrl(r.photo);
  const band = Boolean(photo || r.art);
  const seg = r.seg && (
    <Pill tone={SEG_TONE[r.seg]} className="text-[10px] px-1.5 py-0.5">{SEG_LABEL[r.seg]}</Pill>
  );
  const Body = (
    <>
      {band && (
        <div
          className="relative h-28 flex items-center justify-center shrink-0"
          style={{
            background: `radial-gradient(circle at 50% 40%, hsla(${r.hue ?? 145}, 70%, 50%, 0.20), transparent 62%), repeating-linear-gradient(45deg, rgba(255,255,255,0.04) 0 8px, rgba(255,255,255,0) 8px 16px)`,
          }}
        >
          {photo ? (
            <Image src={photo} alt={r.item ?? r.name ?? "תמונה מלקוח"} fill sizes="300px" className="object-cover" unoptimized />
          ) : (
            <ProductArt art={r.art!} hue={r.hue ?? 145} size={92} />
          )}
          <span className="absolute top-2 start-2">{seg}</span>
        </div>
      )}

      <div className="p-4 flex flex-col flex-1">
        <div className="flex items-center gap-2 mb-2">
          {/* With no band above, the tag has nowhere else to live. */}
          {!band && seg}
          {!!r.stars && (
            <>
              <Stars n={r.stars} />
              <span className="font-mono text-xs text-ink-300" dir="ltr">{r.stars.toFixed(1)}</span>
            </>
          )}
          {r.when && <span className="text-[10px] text-ink-500 mr-auto">{r.when}</span>}
        </div>

        {r.item && (
          <div className="text-[11px] text-ink-400 mb-1.5 truncate">
            הזמין: <span className="text-ink-200">{r.item}</span>
          </div>
        )}

        {r.txt ? (
          <p className="text-ink-200 text-sm leading-relaxed line-clamp-4 flex-1">{r.txt}</p>
        ) : (
          <p className="text-ink-500 text-sm flex-1">דירוג ללא פירוט.</p>
        )}

        <div className="mt-4 pt-3 border-t border-ink-800 flex items-center gap-3">
          <div
            className="h-9 w-9 rounded-full text-ink-50 font-semibold inline-flex items-center justify-center text-sm shrink-0"
            style={{ background: `linear-gradient(135deg, hsl(${r.hue ?? 145}, 60%, 26%), hsl(${r.hue ?? 145}, 65%, 42%))` }}
          >
            {r.name ? r.name.charAt(0) : "\u05dc"}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold truncate">{r.name ?? "לקוח"}</div>
            {r.tag && <div className="text-[11px] text-ink-400 truncate">{r.tag}</div>}
          </div>
        </div>
      </div>
    </>
  );

  const cls =
    "w-[300px] shrink-0 rounded-2xl bg-ink-900 border border-ink-800 hover:border-ink-700 transition-colors flex flex-col overflow-hidden";

  return r.href ? (
    <Link href={r.href} className={cls} dir="rtl">{Body}</Link>
  ) : (
    <article className={cls} dir="rtl">{Body}</article>
  );
}

function Track({ items, reverse }: { items: Review[]; reverse?: boolean }) {
  return (
    <div className="reviews-row" dir="ltr">
      <div className={reverse ? "reviews-track reviews-track--reverse" : "reviews-track"}>
        {[...items, ...items].map((r, i) => (
          <ReviewCard key={`${r.id}-${i}`} r={r} />
        ))}
      </div>
    </div>
  );
}

/**
 * Customer reviews as two continuously moving strips in opposite directions.
 * Pauses on hover so a review can be read; each track is duplicated for a
 * seamless loop. Motion is disabled under prefers-reduced-motion (globals.css).
 */
export default function ReviewsRow() {
  // Repo reviews render immediately; ones customers published arrive a moment
  // later, on top.
  const { reviews } = useReviews();
  const AVG = avgOf(reviews);
  /*
   * Nothing to show yet — but the slot stays.
   *
   * A shop that has not sold anything does not get to show a five-star wall,
   * and it should not quietly drop the section either: the space is where the
   * first real review goes, and saying so out loud is a better invitation than
   * a gap in the page. The moment there is one entry, everything below this
   * renders instead.
   */
  if (!reviews.length) {
    return (
      <section className="py-12 md:py-16" aria-label="ביקורות לקוחות">
        <div className="max-w-7xl mx-auto px-6 md:px-10">
          <SectionHead eyebrow="ביקורות" title="כאן יהיו הביקורות." />
          <div className="mt-6 p-8 md:p-10 rounded-2xl border border-dashed border-ink-700 bg-ink-900/40 text-center">
            <div className="inline-flex mb-4 text-ink-500" aria-hidden>
              <Stars n={0} />
            </div>
            <p className="text-ink-100 font-semibold text-lg mb-2">
              עוד לא קיבלנו ביקורת אחת.
            </p>
            <p className="text-ink-300 max-w-lg mx-auto leading-relaxed mb-6">
              החנות חדשה, ואנחנו מעדיפים מקום ריק על פני ביקורות שלא נכתבו.
              הזמנת מאיתנו? תכתוב מה יצא — ועם רשותך זה יופיע כאן ראשון.
            </p>
            <Btn as="a" href="/reviews" icon="star">
              כתוב את הביקורת הראשונה
            </Btn>
          </div>
        </div>
      </section>
    );
  }

  const half = Math.ceil(reviews.length / 2);
  // The bars are a breakdown of the RATINGS, not of the reviews: a photograph
  // someone sent with no stars is a review, but it is not a score, and putting
  // it in the denominator would show "5 כוכבים" at 38% when every rating given
  // was five.
  const rated = reviews.filter((r) => r.stars).length;
  return (
    <section className="py-12 md:py-16 overflow-hidden">
      <div className="max-w-7xl mx-auto px-6 md:px-10">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <SectionHead eyebrow={`REVIEWS · ${AVG} / 5.0`} title="לקוחות אמיתיים. הזמנות אמיתיות." />
          <Btn as="a" href="/reviews" variant="ghost" iconRight="arrowLeft">
            כל הביקורות
          </Btn>
        </div>
        {/* Rating summary — the number, how it breaks down, and a way to add to it */}
        <div className="mb-8 grid sm:grid-cols-[auto_minmax(0,1fr)_auto] gap-x-8 gap-y-4 items-center p-5 rounded-2xl bg-ink-900 border border-ink-800">
          <div className="text-center sm:text-right">
            <div className="font-mono text-5xl font-black text-flame leading-none" dir="ltr">{AVG}</div>
            <div className="mt-1.5 flex justify-center sm:justify-start"><Stars n={5} /></div>
            <div className="text-[11px] text-ink-400 mt-1">ממוצע של <bdi>{rated}</bdi> דירוגים בכוכבים</div>
          </div>

          <div className="space-y-1">
            {[5, 4, 3, 2, 1].map((n) => {
              const count = reviews.filter((r) => r.stars === n).length;
              const pct = rated ? Math.round((count / rated) * 100) : 0;
              return (
                <div key={n} className="flex items-center gap-2 text-[11px]">
                  <span className="w-3 text-ink-400 font-mono" dir="ltr">{n}</span>
                  <Icon name="star" size={10} className="fill-current text-flame shrink-0" />
                  <span className="flex-1 h-1.5 rounded-full bg-ink-800 overflow-hidden">
                    <span className="block h-full bg-flame" style={{ width: `${pct}%` }} />
                  </span>
                  <span className="w-7 text-end text-ink-500 font-mono tabular-nums" dir="ltr">{count}</span>
                </div>
              );
            })}
          </div>

          <div className="text-center sm:text-right">
            <Btn as="a" href="/reviews" icon="star">דרג אותנו</Btn>
            <div className="text-[11px] text-ink-500 mt-2">כל הביקורות מלקוחות שקיבלו הזמנה</div>
          </div>
        </div>
      </div>
      <div className="relative space-y-4">
        <Track items={reviews.slice(0, half)} />
        <Track items={reviews.slice(half)} reverse />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-ink-950 to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-ink-950 to-transparent" />
      </div>
    </section>
  );
}
