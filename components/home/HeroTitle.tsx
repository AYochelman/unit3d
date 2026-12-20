import { ProximityH1 } from "@/components/ui/variable-font-cursor-proximity";

/**
 * The home headline, with letters that swell towards the cursor (the same
 * ProximityH1 every page title uses, with a wider reach for its size).
 */
export default function HeroTitle() {
  return (
    <ProximityH1 radius={150} className="hero-title text-[40px] sm:text-[56px] md:text-[84px] leading-[1.05] font-semibold text-ink-50">
      מדפיסים את הרעיון שלך <span className="text-flame">בתלת־מימד</span>
    </ProximityH1>
  );
}
