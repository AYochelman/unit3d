import SoldierKitClient from "./SoldierKitClient";

export const metadata = {
  alternates: { canonical: "/soldier-kit/" },
  title: "ערכה לחייל · Unit 3D",
  description: "סמל היחידה על שלושה מוצרים במחיר מיוחד לחיילים — קייס לקליפר, מאפרה, דיסקית ועוד. לכל המחלקה, ומתנה מאיתנו על כל ₪100.",
};

export default function SoldierKitPage() {
  return <SoldierKitClient />;
}
