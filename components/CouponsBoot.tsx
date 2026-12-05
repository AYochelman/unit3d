"use client";
import { useEffect } from "react";
import { useAdminStore } from "@/lib/admin-store";
import { parseCoupons } from "@/lib/coupons";

/**
 * The discount codes, loaded on every page.
 *
 * A code only means something if the checkout can check it, and the checkout
 * runs in the customer's browser — so the list Erez saved from /admin is read
 * here, once, for everyone. Promo codes are public by design; codes for one
 * customer arrive only as a hash (lib/coupons.ts publicCoupons), and notes
 * are never in the file.
 */
export default function CouponsBoot() {
  const setCoupons = useAdminStore((s) => s.setCoupons);
  useEffect(() => {
    const base = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/$/, "");
    let alive = true;
    fetch(`${base}/coupons.json`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((raw: unknown) => { if (alive) setCoupons(parseCoupons(raw)); })
      .catch(() => {});
    return () => { alive = false; };
  }, [setCoupons]);
  return null;
}
