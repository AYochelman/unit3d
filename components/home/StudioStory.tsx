import SectionHead from "@/components/ui/SectionHead";

/**
 * Who is behind the studio (day 4, owner 20.12). Built only from what he wrote: the
 * corps and intake are left out on purpose (IDF rules on naming intelligence service).
 * First person here only; the rest of the site speaks as "אנחנו".
 */
export default function StudioStory() {
  return (
    <section className="py-12 md:py-16">
      <div className="max-w-3xl mx-auto px-6 md:px-10">
        <SectionHead eyebrow="הסטודיו" title="מי עומד מאחורי Unit 3D" />
        <div className="mt-8 space-y-4 text-ink-200 text-base md:text-lg leading-relaxed md:leading-relaxed">
          <p>קוראים לי ארז, אני בן 20, חייל בשירות סדיר.</p>
          <p>
            התחלתי להדפיס בתלת־מימד לפני כמה שנים, כשזה עוד היה תחביב שמעט אנשים הכירו. אחד הדברים הראשונים
            שהדפסתי בבית בגבעתיים היה חלק חילוף לשואב הדייסון של אבא שלי. מאז עברתי לא מעט מדפסות, עד זו שעובדת היום בסטודיו.
          </p>
          <p>
            תמיד חלמתי להפוך את התחביב הזה למשהו שאפשר לשתף עם עוד אנשים. ככה נולד Unit 3D: כל מחזיק, סמל ומתנה
            מודפסים כאן, בגבעתיים, ועוברים דרך הידיים שלי לפני שהם יוצאים אליך.
          </p>
        </div>
      </div>
    </section>
  );
}
