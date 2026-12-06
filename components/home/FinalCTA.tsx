import { ProximityH2 } from "@/components/ui/variable-font-cursor-proximity";
import Btn from "@/components/ui/Btn";

export default function FinalCTA() {
  return (
    <section className="py-16 md:py-24 text-center">
      <div className="max-w-3xl mx-auto px-6 md:px-10">
        <ProximityH2 className="text-4xl md:text-6xl font-semibold tracking-tightest leading-heading">
          יש לכם רעיון?
          <br />
          <span className="text-flame">אנחנו מוכנים להפוך אותו למציאות.</span>
        </ProximityH2>
        <p className="mt-5 text-ink-300 text-base md:text-lg max-w-xl mx-auto">
          מתחילים עכשיו — במעצב, בקטלוג, או פשוט שולחים לנו את הקובץ. חוזרים
          אליכם בוואטסאפ תוך שעה.
        </p>
        <div className="mt-9 flex flex-col sm:flex-row gap-3 justify-center">
          <Btn as="a" href="/trendy" size="lg" icon="sparkles" magnetic>
            התחל להזמין
          </Btn>
          <Btn as="a" href="/contact" size="lg" variant="ghost" icon="whatsapp">
            דבר איתנו
          </Btn>
        </div>
      </div>
    </section>
  );
}
