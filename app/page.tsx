import NameKeychainPrint from "@/components/home/NameKeychainPrint";
import ProductOfDay from "@/components/home/ProductOfDay";
import Hero from "@/components/home/Hero";
import AudienceSwitcher from "@/components/home/AudienceSwitcher";
import Categories from "@/components/home/Categories";
import ProductShowcase from "@/components/home/ProductShowcase";
import HowItWorks from "@/components/home/HowItWorks";
import LiveSpread from "@/components/home/LiveSpread";
import NewInShop from "@/components/home/NewInShop";
import B2BBlock from "@/components/home/B2BBlock";
import ReviewsRow from "@/components/home/ReviewsRow";
import StudioStory from "@/components/home/StudioStory";
import FinalCTA from "@/components/home/FinalCTA";
import JsonLd from "@/components/seo/JsonLd";
import { businessJsonLd, websiteJsonLd } from "@/lib/seo";
import Reveal from "@/components/ui/Reveal";

// The root's own address. The layout cannot declare it — metadata is
// inherited, and a canonical there would point all 408 pages here.
// Home title and description (owner, 20.12): the same offer the hero makes. Only here, not in
// the layout, so the other pages keep the titles they inherit.
const TITLE = "Unit3D, הדפסות תלת־מימד בהתאמה אישית בגבעתיים";
const DESC = "מדפיסים את הרעיון שלך בתלת־מימד: מחזיקי מפתחות וסמלי יחידה לחיילים, מתנות אישיות ומוצרים ממותגים לעסקים. החל מ־15 ש״ח, ייצור תוך 3-5 ימי עסקים.";
export const metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: "/" },
  openGraph: { title: TITLE, description: DESC, url: "https://unit-3d.com/", siteName: "Unit 3D", locale: "he_IL", type: "website" },
};

export default function HomePage() {
  return (
    <>
      {/* Who this business is, where it is and how to reach it — the block
          that lets a search for "הדפסת תלת מימד גבעתיים" find us at all. */}
      <JsonLd data={businessJsonLd()} />
      <JsonLd data={websiteJsonLd()} />
      <Hero />
      {/* Who it is for, with a "from" price each, straight under the hero (day 3, owner 20.12). */}
      <AudienceSwitcher />
      {/* "התהליך" right after the hero, before the printer at work (the owner's
          call). Not in a Reveal: its pin is position: sticky, and a
          transformed ancestor while revealing would hold it. */}
      <HowItWorks />
      {/* The printer itself, straight after the hero. Eight timelapses off the
          real build plate answer "are these people actually printing?" before
          a visitor has to take anyone's word for it — the reviews then land on
          someone already half convinced. */}
      {/* The eight timelapses as a stack that spreads on scroll (the owner's
          pick over the player-and-thumbnails LivePreview, kept in the repo). */}
      <LiveSpread />
      {/*
        Everything below the fold settles in as it is reached.
        Hero and LivePreview are deliberately NOT wrapped: they are on screen
        before a scroll happens, and fading in what someone is already looking
        at is a stutter, not an entrance.
      */}
      {/* "מוצר היום" picker — renders only while /admin is open; visitors see the pick in the hero. */}
      <Reveal><ProductOfDay /></Reveal>
      <Reveal><NameKeychainPrint /></Reveal>
      <Reveal><Categories /></Reveal>
      <Reveal><ProductShowcase /></Reveal>
      <Reveal><ReviewsRow /></Reveal>
      <Reveal><StudioStory /></Reveal>
      <Reveal><NewInShop /></Reveal>
      <Reveal><B2BBlock /></Reveal>
      <Reveal><FinalCTA /></Reveal>
    </>
  );
}
