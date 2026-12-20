import type { Metadata } from "next";
import ShippingClient from "./ShippingClient";

export const metadata: Metadata = {
  alternates: { canonical: "/shipping/" },
  title: "משלוח ואיסוף · Unit 3D",
  description: "איסוף עצמי מגבעתיים בחינם, דואר רשום ב-25 ש״ח, חבילה ב-39 ש״ח, שליח עד הדלת ב-35 ש״ח. משלוח חינם בדואר ובחבילה מעל 200 ש״ח.",
};

export default function ShippingPage() {
  return <ShippingClient />;
}
