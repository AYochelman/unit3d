"use client";
import { ProximityH1, ProximityH2 } from "@/components/ui/variable-font-cursor-proximity";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Btn from "@/components/ui/Btn";
import Icon from "@/components/ui/Icon";
import IconSwap from "@/components/ui/IconSwap";
import CartUpsell, { pickUpsell, type UpsellPick } from "@/components/CartUpsell";
import { useLivePricer } from "@/lib/live-price";
import { useExit } from "@/lib/use-exit";
import { bfForced, bfFreeEarned, bfPhase, isBfFree } from "@/lib/black-friday";
import { isGift } from "@/lib/gift";
import { GiftPicker, GiftProgress } from "@/components/gift/Gift";
import { modelSourceFromMeta } from "@/lib/model-source";
import { CONTACT, cleanPhone, phoneLooksReal } from "@/lib/contact";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { useOrderStore, type CartItem } from "@/lib/order-store";
import { readOrder } from "@/lib/order-link";
import { COURIER_CITIES, DELIVERY, DELIVERY_OPEN, FREE_SHIP_OVER, deliveryPrice, shipFree, makeRef, makeTrackToken, needsAddress, orderWhatsapp, type DeliveryId, type PlacedOrder } from "@/lib/orders";
import { placeOrder, sendOrderEmail } from "@/lib/orders-remote";
import { track } from "@/lib/analytics";
import { PRODUCTS } from "@/lib/products";
import ProductGrid, { productToCard } from "@/components/ProductGrid";
import { makeCoupon, NEXT_ORDER_DISCOUNT } from "@/lib/coupon";
import { fmtILS } from "@/lib/format";
import { discountFor, type AppliedDiscount } from "@/lib/coupons";
import { useAdminStore } from "@/lib/admin-store";
import { cn } from "@/lib/cn";

type CustType = "private" | "soldier" | "b2b";
type Inquiry = "new" | "bulk" | "question" | "modify" | "support";

const CUST_OPTIONS: { id: CustType; label: string }[] = [
  { id: "private", label: "לקוח פרטי" },
  { id: "soldier", label: "חייל/ת" },
  { id: "b2b", label: "חברה / עסק" },
];

const INQUIRY_FOR: Record<CustType, { id: Inquiry; label: string }[]> = {
  private: [
    { id: "new", label: "הזמנה חדשה" },
    { id: "modify", label: "שינוי בהזמנה" },
    { id: "question", label: "שאלה" },
    { id: "support", label: "תמיכה" },
  ],
  soldier: [
    { id: "new", label: "הזמנה חדשה" },
    { id: "bulk", label: "הזמנה לפלוגה" },
    { id: "question", label: "שאלה" },
    { id: "support", label: "תמיכה" },
  ],
  b2b: [
    { id: "bulk", label: "הזמנה בכמות" },
    { id: "new", label: "הזמנה חדשה" },
    { id: "question", label: "שאלה" },
    { id: "support", label: "תמיכה" },
  ],
};

/** The road an order takes, shown on the thank-you screen with the first step done. */
const THANKS_STEPS = ["ההזמנה התקבלה", "בהדפסה", "בדרך אליך"];

/** Confetti for the thank-you check — brand greens with a little gold. */
const THANKS_BITS = Array.from({ length: 36 }, (_, i) => {
  const a = (i / 36) * Math.PI * 2 + (i % 3) * 0.2, d = 90 + ((i * 37) % 110);
  return { dx: Math.cos(a) * d, dy: Math.sin(a) * d - 60, r: (i * 47) % 720, c: ["#089a47", "#5FE39A", "#ffd23d", "#ffffff", "#2ee88a"][i % 5], w: 6 + (i % 4) * 2, h: 8 + ((i * 7) % 4) * 3, delay: (i % 8) * 14 };
});

const IG_TAG_CODE = "INSTAGRAM";
const IG_TAG_PERCENT = 5;

export default function ContactClient() {
  const { items, removeItem, clearCart, setQty, addItem } = useOrderStore();

  // The cart is in memory, so a reload of this page — or opening the link in a
  // new tab — used to lose the order and greet the customer with an empty
  // "what do you need?". The catalogue puts the same order in the link; take it
  // from there when the cart has nothing, and once only.
  const params = useSearchParams();
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current || items.length) return;
    const fromLink = readOrder(params?.get("o"));
    if (!fromLink) return;
    restored.current = true;
    addItem(fromLink);
  }, [params, items.length, addItem]);

  const [cust, setCust] = useState<CustType>(
    items.length > 0 ? "private" : "private",
  );
  const initialInquiry: Inquiry = items.length > 0 ? (cust === "b2b" ? "bulk" : "new") : "question";
  const [inquiry, setInquiry] = useState<Inquiry>(initialInquiry);
  const [submitted, setSubmitted] = useState(false);
  const [review, setReview] = useState(false);
  const [reviewOk, setReviewOk] = useState(false);
  const reviewExit = useExit();
  const [upsell, setUpsell] = useState<UpsellPick[] | null>(null);
  const priceOf = useLivePricer();
  const [upsellSeen, setUpsellSeen] = useState(false);
  // The gift picker: opened at checkout once the gift is earned, or from the cart.
  const [giftPick, setGiftPick] = useState<null | "checkout" | "cart">(null);
  const [giftPickSeen, setGiftPickSeen] = useState(false);
  const needsReview = items.some((it) => it.source === "configurator");

  // A Black Friday gift stays only while it is earned: two paid fidgets in the
  // cart, and the sale still on.
  useEffect(() => {
    const gift = items.find(isBfFree);
    if (gift && (!bfFreeEarned(items) || bfPhase(Date.now(), bfForced()) !== "live")) removeItem(gift.id);
  }, [items, removeItem]);
  // The fields were uncontrolled, so nothing the customer typed ever left the
  // page — the form showed a thank-you and told nobody. They are read now.
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  // There is no file server: a file picked here never left the browser, and the
  // customer thought it was sent. It travels in the WhatsApp chat the order
  // opens instead, so the order names it and the thank-you asks for it.
  const [attachName, setAttachName] = useState("");
  const [sentFiles, setSentFiles] = useState<string[]>([]);
  const fileNames = [
    ...items.map((it) => (it.meta?.file as { name?: string } | undefined)?.name).filter((n): n is string => !!n),
    ...(attachName ? [attachName] : []),
  ];
  const [unitName, setUnitName] = useState("");
  const [company, setCompany] = useState("");
  const [vat, setVat] = useState("");
  const [bulkQty, setBulkQty] = useState("");
  const [delivery, setDelivery] = useState<DeliveryId>("pickup");
  const [address, setAddress] = useState("");
  // The courier goes to a short list of cities, so the city is picked, not typed.
  const [courierCity, setCourierCity] = useState("");
  // A pickup has no address. Asking for one there, or worse carrying a stale
  // one from a delivery the customer changed their mind about, puts a street
  // on an order nobody is posting anything to.
  const wantsAddress = needsAddress(delivery);
  const isCourier = delivery === "courier";
  const fullAddress = isCourier && courierCity ? `${address.trim()}, ${courierCity}` : address.trim();

  // A discount code is checked against the list Erez wrote in /admin, which
  // every browser loads at boot (CouponsBoot) — so the customer sees the money
  // come off here, not in a WhatsApp negotiation afterwards.
  const codes = useAdminStore((s) => s.coupons);
  const [codeInput, setCodeInput] = useState("");
  const [applied, setApplied] = useState<AppliedDiscount | null>(null);
  const [codeErr, setCodeErr] = useState("");

  const priced = items.every((it) => it.price != null);
  const itemsTotal = priced ? items.reduce((sum, x) => sum + (x.price ?? 0), 0) : null;
  // What decides free post: the items after the discount (same rule as orderTotal).
  const itemsNet = itemsTotal == null ? null : Math.max(0, itemsTotal - (applied?.off ?? 0));

  // Which product each line is, for a code that applies to one product only.
  const codeLines = items.map((it) => ({
    id: String(it.meta?.productId ?? it.meta?.fidgetId ?? ""),
    price: it.price ?? null,
    qty: it.qty,
  }));

  const tryCode = () => {
    const { applied: hit, error } = discountFor(codes, codeInput, itemsTotal, new Date(), codeLines);
    setApplied(hit ?? null);
    setCodeErr(hit ? "" : error ?? "");
  };
  const dropCode = () => { setApplied(null); setCodeInput(""); setCodeErr(""); };
  // Instagram tag: the customer attaches the screenshot in the WhatsApp chat the
  // order opens, and Erez checks it before confirming. Not for Google reviews:
  // Google forbids any reward for a review (owner's choice, 18.12).
  const tagDiscount = (total: number): AppliedDiscount =>
    ({ code: IG_TAG_CODE, label: `${IG_TAG_PERCENT}% על תיוג ${CONTACT.instagramHandle} · צילום מסך מצורף בוואטסאפ`, off: Math.round(total * IG_TAG_PERCENT) / 100 });
  const applyTag = () => { if (itemsTotal != null) { setApplied(tagDiscount(itemsTotal)); setCodeErr(""); } };

  const inquiries = useMemo(() => INQUIRY_FOR[cust], [cust]);
  const [refCode, setRefCode] = useState("");
  // What was actually ordered, kept after the cart is emptied — the thank-you
  // screen needs it to say "similar to what you chose", and an empty cart
  // cannot say that.
  const [ordered, setOrdered] = useState<CartItem[]>([]);
  const [coupon, setCoupon] = useState("");
  // Whether the order reached the shop's own queue, or only Erez's phone.
  const [filed, setFiled] = useState<"pending" | "saved" | "failed">("pending");
  // And whether the customer got their own copy.
  const [mailed, setMailed] = useState<"pending" | "sent" | "no-address" | "not-configured" | "failed">("pending");
  const [mailTo, setMailTo] = useState("");
  const [copied, setCopied] = useState(false);
  // Checkout consents. The policy one is required: the order does not go out
  // without it. Marketing starts UNticked: Israeli anti-spam law (§30A) wants
  // explicit consent, and a pre-ticked box is generally not that — the owner
  // asked for it ticked, then unticked once he heard the risk (24.11). What
  // the customer chose travels with the order (`marketing`).
  const [agreed, setAgreed] = useState(false);
  const [agreeErr, setAgreeErr] = useState(false);
  const [marketing, setMarketing] = useState(false);

  // Four more from the same shelves, minus what is already on its way.
  const similar = useMemo(() => {
    const bought = new Set(
      ordered.map((it) => (typeof it.meta?.productId === "string" ? it.meta.productId : "")).filter(Boolean),
    );
    if (!bought.size) return [];
    const shelves = new Set(
      PRODUCTS.filter((p) => bought.has(p.id)).flatMap((p) => p.categories ?? [p.category]),
    );
    if (!shelves.size) return [];
    return PRODUCTS.filter(
      (p) => !bought.has(p.id) && !!p.image && (p.categories ?? [p.category]).some((c) => shelves.has(c)),
    )
      .slice(0, 4)
      .map(productToCard);
  }, [ordered]);

  // The thank-you replaces a long form, and the page kept the form's scroll —
  // a phone landed on the related products and the footer, below the very
  // message it came for. Start the thank-you at the top.
  useEffect(() => {
    if (submitted) window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [submitted]);

  // Sends the order: WhatsApp first (still inside the click, or the popup
  // blocker takes it), then the shop's queue and the customer's mail.
  // After the upsell: designed orders stop at the summary, the rest go out.
  // Both run inside a click, so WhatsApp's window still opens.
  // After the upsell: an earned gift that is still "a surprise" gets one
  // chance to be picked, then the order goes on.
  const afterUpsellStep = () => {
    const g = items.find(isGift);
    if (g && !g.meta?.giftFidgetId && !giftPickSeen) { setGiftPickSeen(true); setGiftPick("checkout"); return; }
    afterUpsell();
  };

  const afterUpsell = () => {
    if (needsReview) { setReviewOk(false); setReview(true); return; }
    sendOrder();
  };

  const sendOrder = () => {
            const ref = makeRef();
            setRefCode(ref);

            // An order with nothing in the cart is still an enquiry worth
            // sending; the message just carries the free text instead of lines.
            const order: PlacedOrder = {
              ref,
              // The secret half of a tracking link, saved with the row (lib/orders-remote.ts).
              trackToken: makeTrackToken(),
              at: new Date().toISOString(),
              customer: {
                name: name.trim(),
                phone: phone.trim(),
                ...(email.trim() ? { email: email.trim() } : {}),
                kind: CUST_OPTIONS.find((o) => o.id === cust)?.label ?? "",
                ...(unitName.trim() ? { unit: unitName.trim() } : {}),
                ...(company.trim() ? { company: `${company.trim()}${vat.trim() ? ` · ח.פ. ${vat.trim()}` : ""}${bulkQty.trim() ? ` · ${bulkQty.trim()} יח׳` : ""}` } : {}),
                ...(wantsAddress && address.trim() ? { address: fullAddress } : {}),
              },
              inquiry: inquiries.find((q) => q.id === inquiry)?.label ?? "",
              delivery,
              ...(message.trim() || fileNames.length
                ? { note: [message.trim(), ...fileNames.map((n) => `קובץ: ${n} (מצורף בהודעה הבאה בצ'אט)`)].filter(Boolean).join("\n") }
                : {}),
              marketing,
              lines: items.map((it) => {
                // Each page writes its own key into meta; this normalises them
                // to the one id the admin can look a source file up by.
                const src = modelSourceFromMeta(it.meta);
                return {
                  title: it.baseTitle,
                  summary: it.summary,
                  qty: it.qty,
                  price: it.price ?? null,
                  ...(src?.id ? { itemId: src.id } : {}),
                  ...(typeof it.meta?.designSvg === "string" ? { designSvg: it.meta.designSvg } : {}),
                };
              }),
              itemsTotal,
              // Re-checked at the moment of sending: a code that expired while
              // the page sat open must not travel with the order.
              ...(applied
                ? (() => {
                    const fresh = applied.code === IG_TAG_CODE
                      ? (itemsTotal != null ? tagDiscount(itemsTotal) : null)
                      : discountFor(codes, applied.code, itemsTotal, new Date(), codeLines).applied;
                    return fresh ? { discount: fresh } : {};
                  })()
                : {}),
              decision: "pending",
            };

            // The message goes first: opening a window is only allowed while
            // the click is still the browser's own event, and an await here
            // would hand it to a popup blocker instead of to WhatsApp.
            window.open(orderWhatsapp(order), "_blank", "noopener,noreferrer");

            // And the same order is written to the shop's queue, so it is
            // already waiting on Erez's screen instead of being carried there
            // by hand. If that write fails the message still holds everything.
            // The end of the funnel. Page views only mean something next to
            // this number.
            track("order_sent", { items: order.lines.length, total: order.itemsTotal, delivery: order.delivery });

            setFiled("pending");
            // And the customer's own copy of what they just ordered. It waits
            // for the row: the server writes the letter from the saved order.
            setMailed("pending");
            setMailTo(order.customer.email ?? "");
            void placeOrder(order).then((r) => {
              setFiled(r === "saved" ? "saved" : "failed");
              void sendOrderEmail(order).then(setMailed);
            });

            if (items.length) {
              setOrdered(items);
              setCoupon(makeCoupon());
              clearCart();
            }
            setSentFiles(fileNames);
            setReview(false);
            setSubmitted(true);
  };

  if (submitted) {
    // An order and a question are not the same moment. Someone who just bought
    // is told the work has started, handed their discount for next time, and
    // shown where to keep looking; someone who asked a question is not sold to.
    const bought = ordered.length > 0;
    return (
      <div className="max-w-5xl mx-auto px-6 md:px-10 py-16 md:py-20">
        <div className="text-center">
          {/* Peak-end: a purchase ends on a small celebration, not a form
              that went quiet. A question gets the plain tick. */}
          <div className="relative inline-flex mb-6">
            {bought && <div className="bf-rays" aria-hidden />}
            {bought && THANKS_BITS.map((b, i) => (
              <span key={i} className="bf-bit" aria-hidden style={{ "--dx": `${b.dx}px`, "--dy": `${b.dy}px`, "--r": `${b.r}deg`, background: b.c, width: b.w, height: b.h, top: "50%", animationDelay: `${350 + b.delay}ms` } as React.CSSProperties} />
            ))}
            <div className={cn("relative inline-flex items-center justify-center h-20 w-20 rounded-2xl bg-good/15 text-good", bought && "bf-done-check")}>
              <Icon name="check" size={40} strokeWidth={2.5} />
            </div>
          </div>
          <ProximityH1 className="text-4xl md:text-5xl font-semibold tracking-tightest mb-4">
            {bought ? "תודה על הקנייה!" : "תודה! קיבלנו את הפנייה."}
          </ProximityH1>
          <p className="text-ink-300 text-body md:text-lg md:leading-[1.6] max-w-xl mx-auto mb-8">
            {bought
              ? "אנחנו מיד מתחילים לעבוד על זה. נעדכן אותך בוואטסאפ ברגע שההדפסה עולה על הפלטה."
              : cust === "b2b"
                ? "נחזור אליך תוך 24 שעות עם הצעת מחיר מפורטת, mock-up דיגיטלי, ולוז ייצור."
                : "נחזור אליך תוך 24 שעות בוואטסאפ. אם זה דחוף — אפשר לקפוץ ישר לשם."}
          </p>
          {/* Where the order is: the first step already done, so what is left
              reads as a short road rather than a wait. */}
          {bought && (
            <ol className="m-stagger mx-auto mb-10 flex max-w-md items-start justify-between gap-2 text-xs sm:text-sm" aria-label="מצב ההזמנה">
              {THANKS_STEPS.map((label, i) => (
                <li key={label} style={{ "--i": i + 4 } as React.CSSProperties} className="flex flex-1 flex-col items-center gap-2">
                  <span className={cn("inline-flex h-9 w-9 items-center justify-center rounded-full border-2 font-bold", i === 0 ? "border-good bg-good text-ink-950" : "border-ink-700 text-ink-500")}>
                    {i === 0 ? <Icon name="check" size={16} strokeWidth={3} /> : i + 1}
                  </span>
                  <span className={i === 0 ? "font-bold text-ink-100" : "text-ink-400"}>{label}</span>
                </li>
              ))}
            </ol>
          )}
        </div>

        {sentFiles.length > 0 && (
          <div className="max-w-xl mx-auto mb-10 rounded-2xl border-2 border-flame bg-flame/10 p-5 text-center">
            <div className="font-bold text-lg mb-1">עוד צעד אחד: לשלוח את הקובץ</div>
            <p className="text-sm text-ink-300 mb-4">
              בצ&apos;אט הוואטסאפ שנפתח, לוחצים על סמל האטב ומצרפים את{" "}
              {sentFiles.map((n, i) => <bdi key={i} dir="ltr" className="font-mono">{i ? ", " : ""}{n}</bdi>)}.
              בלי הקובץ אין לנו מה להדפיס.
            </p>
            <Btn as="a" href={CONTACT.whatsapp} icon="whatsapp">פתיחת הצ&apos;אט</Btn>
          </div>
        )}

        {bought && coupon && (
          <div className="max-w-xl mx-auto mb-10 rounded-2xl border border-flame/40 bg-flame/5 p-5 text-center">
            <div className="font-bold text-lg mb-1">
              {Math.round(NEXT_ORDER_DISCOUNT * 100)}% הנחה על הקנייה הבאה שלך
            </div>
            <p className="text-sm text-ink-300 mb-4">
              הקוד שלך שמור. תגיד אותו בוואטסאפ בהזמנה הבאה וההנחה תרד מהמחיר.
            </p>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(coupon).then(
                  () => { setCopied(true); setTimeout(() => setCopied(false), 2000); },
                  () => {},
                );
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-ink-950 border border-dashed border-flame/60 font-mono text-lg tracking-widest text-flame hover:bg-flame/10 transition-colors"
              dir="ltr"
            >
              {coupon}
              <IconSwap from="file" to="check" on={copied} size={14} />
            </button>
            <div className="mt-2 text-[11px] text-ink-500">{copied ? "הועתק" : "לחיצה מעתיקה"}</div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 justify-center mb-10">
          {bought && (
            <Btn as="a" href="/trendy" icon="arrowLeft">
              המשך לקנות
            </Btn>
          )}
          <Btn as="a" href="/livestream" variant={bought ? "outline" : "primary"} icon="play">
            צפה בלייב
          </Btn>
          <Btn as="a" href={CONTACT.whatsapp} variant="ghost" icon="whatsapp">
            פתח וואטסאפ
          </Btn>
        </div>

        {bought && (
          <p className="text-center text-sm text-ink-400 mb-10">
            כשההזמנה תגיע, נשמח לשמוע מה חשבת:{" "}
            <a href={CONTACT.googleReview} target="_blank" rel="noopener noreferrer" className="text-flame underline">
              ביקורת בגוגל
            </a>
          </p>
        )}

        {bought && similar.length > 0 && (
          <section className="mb-10">
            <ProximityH2 className="text-xl md:text-2xl font-semibold tracking-tightest mb-1">
              דומים למה שבחרת
            </ProximityH2>
            <p className="text-sm text-ink-400 mb-5">
              מאותם מדפים. אם משהו מוצא חן — אפשר להוסיף אותו לאותה הדפסה.
            </p>
            <ProductGrid cards={similar} />
          </section>
        )}

        <div className="text-center space-y-1">
          <div className="font-mono text-[11px] tracking-widest text-ink-500" dir="ltr">
            REF · {refCode}
          </div>
          {/* The two writes that happen after the screen swaps — the order row
              and the confirmation mail — now say so while they are in flight
              instead of only once they finish. Real state, not a fake delay. */}
          {(filed === "pending" || mailed === "pending") && (
            <div className="inline-flex items-center gap-2 text-[11px] text-ink-400">
              <span
                aria-hidden
                className="inline-block h-3 w-3 rounded-full border-2 border-current border-t-transparent animate-spin motion-reduce:animate-none"
              />
              <span>שומר את ההזמנה…</span>
            </div>
          )}
          {mailed === "sent" && (
            <div className="inline-flex items-center gap-1.5 text-[11px] text-good">
              <Icon name="check" size={12} strokeWidth={3} />
              <span className="text-ink-400">
                אישור הזמנה עם כל הפירוט נשלח אליך למייל <span dir="ltr">{mailTo}</span>.
                {/* A first letter from a new sender lands in spam more often
                    than not, and a customer who never sees it thinks nothing
                    was sent. Telling them where to look — and to mark it — is
                    also what teaches their mailbox for the next two letters. */}
                {" "}לא רואה אותו? תבדוק בספאם ותסמן &quot;לא ספאם&quot;, כדי שגם העדכונים הבאים יגיעו.
              </span>
            </div>
          )}
          {(filed === "failed" || mailed === "failed") && (
            <div className="text-[11px] text-ink-500">
              ההזמנה נשלחה בוואטסאפ. שמור את מספר ההזמנה — הוא כל מה שצריך כדי לאתר אותה.
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-6 md:px-10 py-12 md:py-16">
      <header className="mb-8">
        <ProximityH1 className="text-4xl md:text-5xl font-semibold tracking-tightest leading-heading">
          ספר לנו מה אתה צריך.
        </ProximityH1>
        <p className="mt-3 text-ink-300 max-w-2xl">
          הטופס הזה הולך ישר לוואטסאפ שלנו. נחזור אליך תוך 24 שעות — בדרך כלל הרבה פחות.
        </p>
      </header>

      {upsell && (
        <CartUpsell
          picks={upsell}
          onContinue={() => { setUpsell(null); afterUpsellStep(); }}
          onClose={() => setUpsell(null)}
        />
      )}

      {giftPick && (
        <GiftPicker
          onDone={() => { const mode = giftPick; setGiftPick(null); if (mode === "checkout") afterUpsell(); }}
          onCancel={() => setGiftPick(null)}
        />
      )}

      {review && (
        <div
          data-closing={reviewExit.closing || undefined}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-title"
        >
          <div className="m-backdrop absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => reviewExit.close(() => setReview(false))} />
          <div className="m-sheet m-sm-pop relative w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl surface-raised border border-ink-700 p-5 sm:p-6 space-y-5">
            <div>
              <h2 id="review-title" className="text-xl font-semibold">סיכום הזמנה</h2>
              <p className="text-sm text-ink-300 mt-1">
                מה שכתוב כאן הוא בדיוק מה שנדפיס. כדאי לעבור על השם, האיות, הצבעים והכמות לפני השליחה.
              </p>
            </div>

            <ol className="space-y-3">
              {items.map((it, i) => (
                <li key={it.id} className="rounded-xl border border-ink-800 bg-ink-950/60 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="font-bold text-ink-50">{i + 1}. {it.baseTitle}</div>
                    {it.price != null && <div className="font-mono text-sm shrink-0">{fmtILS(it.price)}</div>}
                  </div>
                  {typeof it.meta?.designSvg === "string" && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`data:image/svg+xml;utf8,${encodeURIComponent(it.meta.designSvg)}`}
                      alt="העיצוב שלך"
                      className="mt-3 w-full max-h-48 object-contain rounded-lg bg-white/5"
                    />
                  )}
                  <ul className="mt-2 space-y-1">
                    {it.summary.map((line, k) => (
                      // Each "label: value" and each " · " part isolated, so
                      // "70×24mm" and "PLA+" keep their order inside a Hebrew line.
                      <li key={k} className="text-[13px] text-ink-300">
                        {line.split(" · ").map((part, j) => {
                          const at = part.indexOf(":");
                          return (
                            <span key={j}>
                              {j > 0 && " · "}
                              {at > 0 ? <><span className="text-ink-500">{part.slice(0, at + 1)}</span> <bdi>{part.slice(at + 1).trim()}</bdi></> : <bdi>{part}</bdi>}
                            </span>
                          );
                        })}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>

            <dl className="rounded-xl border border-ink-800 p-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[13px]">
              <dt className="text-ink-500">שם</dt><dd>{name.trim() || "—"}</dd>
              <dt className="text-ink-500">טלפון</dt><dd><bdi dir="ltr">{phone.trim()}</bdi></dd>
              {email.trim() && (<><dt className="text-ink-500">מייל</dt><dd><bdi dir="ltr">{email.trim()}</bdi></dd></>)}
              <dt className="text-ink-500">מסירה</dt><dd>{DELIVERY.find((d) => d.id === delivery)?.label ?? ""}</dd>
              {wantsAddress && (<><dt className="text-ink-500">כתובת</dt><dd>{fullAddress}</dd></>)}
              {message.trim() && (<><dt className="text-ink-500">הערות</dt><dd className="whitespace-pre-line">{message.trim()}</dd></>)}
              {applied && (<><dt className="text-ink-500">הנחה</dt><dd>{applied.code} · <bdi dir="ltr">-{fmtILS(applied.off)}</bdi></dd></>)}
              {itemsTotal != null && (
                <>
                  <dt className="text-ink-500 font-bold">סה&quot;כ</dt>
                  <dd className="font-bold"><bdi dir="ltr">{fmtILS(Math.max(0, itemsTotal - (applied?.off ?? 0)))}</bdi> <span className="text-ink-500 font-normal">+ משלוח אם יש</span></dd>
                </>
              )}
            </dl>

            <label className="flex items-start gap-3 cursor-pointer rounded-xl border border-ink-800 p-3 hover:border-ink-700">
              <input
                type="checkbox"
                checked={reviewOk}
                onChange={(e) => setReviewOk(e.target.checked)}
                className="mt-0.5 h-5 w-5 accent-[#089a47] shrink-0"
              />
              <span className="text-sm">בדקתי את כל הפרטים: השם, האיות, הצבעים והכמות נכונים.</span>
            </label>

            <div className="flex flex-col-reverse sm:flex-row gap-2">
              <Btn type="button" variant="ghost" icon="arrowRight" onClick={() => reviewExit.close(() => setReview(false))}>חזרה לתיקון</Btn>
              <button
                type="button"
                disabled={!reviewOk}
                onClick={sendOrder}
                className="flex-1 inline-flex items-center justify-center gap-2 h-12 px-6 rounded-xl bg-[#089a47] hover:bg-[#0bb455] disabled:opacity-40 disabled:hover:bg-[#089a47] text-white font-extrabold transition-colors"
              >
                <Icon name="whatsapp" size={20} />
                אישור ושליחה בוואטסאפ
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-8">
        {/* Form column */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            // The field says why; sending a half-number helps nobody.
            if (!phoneLooksReal(phone)) return;
            // No order goes out without the terms and privacy policy accepted.
            if (!agreed) { setAgreeErr(true); return; }
            // The browser blocks this too (the input below is `required`), but
            // a parcel with no address is the one mistake on this form that
            // costs a delivery rather than a follow-up message.
            if (wantsAddress && !address.trim()) return;
            if (isCourier && !courierCity) return;
            // Something the customer designed is printed exactly as written:
            // a typo in a name is a wasted print. So it stops at a summary
            // they confirm before it goes anywhere.
            // An order (not a question) gets one "anything else?" first.
            if (items.length && !upsellSeen) {
              setUpsellSeen(true);
              const picks = pickUpsell(items, priceOf);
              if (picks.length) { setUpsell(picks); return; }
            }
            afterUpsellStep();
          }}
          className="lg:col-span-2 space-y-8"
        >
          {/* Customer type */}
          <section>
            <div className="text-sm font-semibold text-ink-100 mb-3">
              מי אתה? <span className="text-flame">*</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {CUST_OPTIONS.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => {
                    setCust(o.id);
                    setInquiry(o.id === "b2b" ? "bulk" : "new");
                  }}
                  className={cn(
                    "p-3 rounded-xl border-2 text-sm font-semibold transition-all",
                    cust === o.id
                      ? "border-flame bg-flame/5 text-ink-50"
                      : "border-ink-800 bg-ink-950 text-ink-300 hover:border-ink-700",
                  )}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </section>

          {/* Cart items panel */}
          {items.length > 0 && (
            <section className="rounded-2xl bg-gradient-to-bl from-flame/10 to-cyan2/5 border border-flame/30 overflow-hidden">
              <div className="flex items-center justify-between px-5 pt-4 pb-2">
                <div className="text-xs font-semibold text-flame">
                  סל קנייה · {items.length} {items.length === 1 ? "פריט" : "פריטים"}
                </div>
                <button
                  type="button"
                  onClick={clearCart}
                  aria-label="נקה סל"
                  className="text-[11px] text-ink-500 hover:text-bad transition-colors underline"
                >
                  נקה הכל
                </button>
              </div>

              <div className="px-5 pb-3"><GiftProgress onPick={() => setGiftPick("cart")} /></div>

              <div className="divide-y divide-flame/10">
                {items.map((item, idx) => (
                  <div key={item.id} className="px-5 py-3 relative">
                    {/* The gift comes and goes with the total; it has no remove button. */}
                    {!isGift(item) && (
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      aria-label={`הסר ${item.title}`}
                      className="absolute top-3 left-3 h-6 w-6 rounded-full bg-ink-950/40 text-ink-400 hover:text-bad inline-flex items-center justify-center transition-colors"
                    >
                      <Icon name="x" size={11} />
                    </button>
                    )}
                    <div className="flex items-start gap-2 pr-1">
                      <span className="inline-flex items-center justify-center h-5 w-5 mt-0.5 rounded-full bg-flame/20 text-flame text-[10px] font-black shrink-0">
                        {idx + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="font-bold text-sm leading-tight">{item.title}</div>
                        <ul className="mt-1 space-y-0.5">
                          {item.summary.map((s, i) => (
                            <li key={i} className="text-xs text-ink-400 flex items-start gap-1.5">
                              <Icon name="check" size={9} className="mt-0.5 text-flame shrink-0" strokeWidth={3} />
                              {s}
                            </li>
                          ))}
                        </ul>
                        {typeof item.meta?.designSvg === "string" && (
                          <div className="mt-2 inline-block rounded-lg border border-ink-800 bg-ink-950 p-1.5">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={`data:image/svg+xml;utf8,${encodeURIComponent(item.meta.designSvg)}`}
                              alt="תצוגה מקדימה של העיצוב"
                              className="max-h-20 w-auto"
                            />
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-2 shrink-0 mt-0.5">
                        {item.price !== null && (
                          isBfFree(item) || isGift(item)
                            ? <span className={cn("text-sm font-black", isGift(item) ? "text-[#6aa8ff]" : "text-good")}>{isGift(item) ? "מתנה" : "חינם"}</span>
                            : <span className="font-mono text-sm font-bold text-flame" dir="ltr">{fmtILS(item.price)}</span>
                        )}
                        {!isBfFree(item) && !isGift(item) && (
                        <div className="inline-flex items-center rounded-lg border border-ink-700 bg-ink-950/60" dir="ltr" aria-label="כמות">
                          <button
                            type="button"
                            onClick={() => setQty(item.id, item.qty - 1)}
                            disabled={item.qty <= 1}
                            aria-label={`הפחת כמות · ${item.baseTitle}`}
                            className="h-7 w-7 inline-flex items-center justify-center text-ink-300 hover:text-ink-50 disabled:opacity-30"
                          >
                            <Icon name="minus" size={11} />
                          </button>
                          <span className="min-w-[1.75rem] text-center font-mono text-xs font-bold text-ink-100">{item.qty}</span>
                          <button
                            type="button"
                            onClick={() => setQty(item.id, item.qty + 1)}
                            aria-label={`הוסף כמות · ${item.baseTitle}`}
                            className="h-7 w-7 inline-flex items-center justify-center text-ink-300 hover:text-ink-50"
                          >
                            <Icon name="plus" size={11} />
                          </button>
                        </div>
                        )}
                        {item.unitPrice != null && item.qty > 1 && (
                          <span className="text-[10px] text-ink-500"><bdi dir="ltr" className="font-mono">{fmtILS(item.price != null ? Math.round(item.price / item.qty) : item.unitPrice)}</bdi> ליחידה</span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Discount code */}
              <div className="px-5 py-3 border-t border-flame/20">
                {applied ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm text-good font-semibold">
                      <span className="font-mono" dir="ltr">{applied.code}</span> · {applied.label}
                    </span>
                    <button
                      type="button"
                      onClick={dropCode}
                      className="text-[11px] text-ink-500 hover:text-bad underline"
                    >
                      הסרה
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <input
                      aria-label="קוד הנחה"
                      value={codeInput}
                      onChange={(e) => { setCodeInput(e.target.value); setCodeErr(""); }}
                      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); tryCode(); } }}
                      placeholder="קוד הנחה"
                      dir="ltr"
                      className="h-9 flex-1 min-w-0 px-3 rounded-lg bg-ink-950 border border-ink-800 text-sm font-mono text-ink-100 focus:outline-none focus:border-flame/60"
                    />
                    <Btn size="sm" variant="ghost" onClick={tryCode} disabled={!codeInput.trim()}>הפעלה</Btn>
                  </div>
                )}
                {codeErr && <div className="text-[11px] text-bad mt-1.5">{codeErr}</div>}
                {!applied && itemsTotal != null && (
                  <button
                    type="button"
                    onClick={applyTag}
                    className="mt-2 w-full text-start text-xs text-ink-300 hover:text-flame transition-colors"
                  >
                    תייגת את <bdi dir="ltr">{CONTACT.instagramHandle}</bdi> בסטורי או בפוסט? {IG_TAG_PERCENT}% הנחה. את צילום המסך שולחים בוואטסאפ עם ההזמנה, ואנחנו מאשרים לפני ההדפסה.
                  </button>
                )}
              </div>

              {/* Cart total */}
              <div className="px-5 py-3 border-t border-flame/20 bg-flame/5 space-y-1">
                {applied && itemsTotal != null && (
                  <>
                    <div className="flex items-baseline justify-between text-xs text-ink-400">
                      <span>פריטים</span>
                      <span className="font-mono" dir="ltr">{fmtILS(itemsTotal)}</span>
                    </div>
                    <div className="flex items-baseline justify-between text-xs text-good">
                      <span>הנחה</span>
                      <span className="font-mono" dir="ltr">-{fmtILS(applied.off)}</span>
                    </div>
                  </>
                )}
                <div className="flex items-baseline justify-between">
                  <span className="text-sm text-ink-300 font-semibold">סה&quot;כ משוער</span>
                  <span className="font-mono text-2xl font-black text-flame" dir="ltr">
                    {fmtILS(Math.max(0, (itemsTotal ?? items.reduce((sum, x) => sum + (x.price ?? 0), 0)) - (applied?.off ?? 0)))}
                    {!priced && <span className="text-xs font-normal text-ink-400"> + פריטים לתמחור</span>}
                  </span>
                </div>
                <div className="text-[11px] text-ink-500">לפני דמי משלוח, שנבחרים למטה.</div>
              </div>
            </section>
          )}

          {/* Inquiry type */}
          <section>
            <div className="text-sm font-semibold text-ink-100 mb-3">
              סוג הפנייה <span className="text-flame">*</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {inquiries.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setInquiry(q.id)}
                  className={cn(
                    "px-3.5 py-2 rounded-full text-sm font-semibold border transition-all",
                    inquiry === q.id
                      ? "border-flame bg-flame-600 text-white"
                      : "border-ink-700 bg-ink-900 text-ink-300 hover:border-ink-600",
                  )}
                >
                  {q.label}
                </button>
              ))}
            </div>
          </section>

          {/* B2B extra fields */}
          {cust === "b2b" && (
            <section className="p-5 rounded-2xl border border-cyan2/30 bg-cyan2/5 space-y-4">
              <div className="text-xs font-semibold text-cyan2">
                פרטי החברה
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <Field label="שם החברה" required>
                  <Input required placeholder="Acme Industries" value={company} onChange={(e) => setCompany(e.target.value)} />
                </Field>
                <Field label="ח.פ. / ע.מ." required>
                  <Input required placeholder="514123456" dir="ltr" value={vat} onChange={(e) => setVat(e.target.value)} />
                </Field>
              </div>
              <Field label="כמות משוערת" required>
                <Input type="number" min={10} placeholder="25" required dir="ltr" value={bulkQty} onChange={(e) => setBulkQty(e.target.value)} />
              </Field>
            </section>
          )}

          {/* Standard fields */}
          <section className="space-y-4">
            <div className="grid md:grid-cols-2 gap-4">
              <Field label="שם מלא" required>
                <Input required placeholder="שם פרטי ושם משפחה" value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              {/* Letters never reach the value, so the browser never refuses a
                  field the customer believes they filled. */}
              <Field label="טלפון" required error={phone && !phoneLooksReal(phone) ? "מספר קצר מדי — 05X-0000000" : undefined}>
                <Input
                  type="tel"
                  inputMode="tel"
                  required
                  placeholder="050-0000000"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(cleanPhone(e.target.value))}
                />
              </Field>
            </div>
            {/* Not optional any more: the confirmation with the whole order is
                sent here, and an order with no address leaves the customer
                holding nothing. */}
            <Field label="מייל" required>
              <Input type="email" required placeholder="you@example.com" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            {cust === "soldier" && inquiry === "bulk" && (
              <Field label="יחידה / פלוגה" required>
                <Input required placeholder="חטיבת אריות הסלע · פלוגה ב׳" value={unitName} onChange={(e) => setUnitName(e.target.value)} />
              </Field>
            )}
            <Field
              label="מה אתה צריך?"
              required={items.length === 0}
              hint={items.length > 0 ? "פרטים נוספים, אם יש" : ""}
            >
              <Textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                required={items.length === 0}
                placeholder={
                  items.length > 0
                    ? "פרטים נוספים, שינויים שאתה רוצה, או כל מידע שיעזור לנו…"
                    : "ספר לנו על ההזמנה — כמה, באיזה צבע, מתי צריך, ולמי זה."
                }
              />
            </Field>
            <Field label="קובץ להדפסה" hint="STL/OBJ/3MF/PNG/PDF · נשלח בצ'אט הוואטסאפ שנפתח עם ההזמנה" optional>
              <Input
                type="file"
                accept=".stl,.obj,.3mf,.png,.jpg,.svg,.pdf"
                onChange={(e) => setAttachName(e.target.files?.[0]?.name ?? "")}
              />
            </Field>
          </section>

          {/* Delivery — asked here because the answer changes the price and
              nobody wants to discover the courier fee in a WhatsApp reply. */}
          <section>
            <div className="text-sm font-semibold text-ink-100 mb-3">
              איך להעביר לך? <span className="text-flame">*</span>
            </div>
            <div className="grid sm:grid-cols-3 gap-2">
              {DELIVERY_OPEN.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDelivery(d.id)}
                  aria-pressed={delivery === d.id}
                  className={cn(
                    "p-3 rounded-xl border-2 text-right transition-all",
                    delivery === d.id
                      ? "border-flame bg-flame/5"
                      : "border-ink-800 bg-ink-950 hover:border-ink-700",
                  )}
                >
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold text-sm text-ink-50">{d.label}</span>
                    <span className={cn("text-sm font-bold", (d.price && !shipFree(d.id, itemsNet)) || d.quote ? "text-ink-200" : "text-good")}>
                      {deliveryPrice(d, shipFree(d.id, itemsNet))}
                    </span>
                  </span>
                  <span className="block text-[11px] text-ink-400 mt-0.5">{d.note}</span>
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-ink-400">דואר רשום וחבילה בחינם בהזמנה מעל ₪{FREE_SHIP_OVER}.</p>

            {/* Only for the options that actually post something.
                It sits under the picker rather than with the name and phone
                because that is where the customer has just decided they need
                it — and it disappears again the moment they pick pickup. */}
            {wantsAddress && (
              <div className="mt-3 space-y-3">
                {isCourier && (
                  <Field label="עיר" hint="השליח מגיע רק לערים האלה" required>
                    <Select required value={courierCity} onChange={(e) => setCourierCity(e.target.value)}>
                      <option value="" disabled>בחירת עיר</option>
                      {COURIER_CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </Select>
                  </Field>
                )}
                <Field
                  label="כתובת למשלוח"
                  hint={isCourier ? "רחוב, מספר ודירה" : "רחוב, מספר, דירה, עיר ומיקוד"}
                  required
                >
                  <Textarea
                    required
                    rows={2}
                    dir="rtl"
                    placeholder={isCourier ? "הרצל 12, דירה 4" : "הרצל 12, דירה 4, תל אביב, 6120101"}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </Field>
              </div>
            )}
          </section>

          {/* Submit row */}
          <section className="pt-6 border-t border-ink-800 flex flex-wrap items-center justify-between gap-4">
            {/* The disclosure has to be visible where the data is given, not
                only in a footer link — and it has to name where the details
                actually go. */}
            <div className="w-full max-w-xl space-y-3 text-sm">
              {/* Required: the order is not sent until this is ticked. */}
              <label className={cn("flex items-start gap-3 cursor-pointer rounded-xl border p-3 transition-colors", agreeErr && !agreed ? "border-red-500/70 bg-red-500/5" : "border-ink-800 hover:border-ink-700")}>
                <input
                  type="checkbox"
                  required
                  checked={agreed}
                  onChange={(e) => { setAgreed(e.target.checked); if (e.target.checked) setAgreeErr(false); }}
                  className="mt-0.5 h-5 w-5 shrink-0 accent-[#089a47]"
                  aria-invalid={agreeErr && !agreed}
                />
                <span className="text-ink-200 leading-relaxed">
                  קראתי ואני מסכים/ה ל
                  <Link href="/terms" className="text-flame-300 underline hover:text-flame">תנאי השימוש</Link>
                  {" ול"}
                  <Link href="/privacy" className="text-flame-300 underline hover:text-flame">מדיניות הפרטיות</Link>,
                  ושנחזור אליך בוואטסאפ עם פרטי ההזמנה. <span className="text-red-400">*</span>
                </span>
              </label>
              {agreeErr && !agreed && <p className="text-xs text-red-400 -mt-1" role="alert">צריך לאשר את התנאים ואת מדיניות הפרטיות כדי לשלוח.</p>}

              {/* Off by default: the customer opts in. */}
              <label className="flex items-start gap-3 cursor-pointer rounded-xl border border-ink-800 hover:border-ink-700 p-3 transition-colors">
                <input
                  type="checkbox"
                  checked={marketing}
                  onChange={(e) => setMarketing(e.target.checked)}
                  className="mt-0.5 h-5 w-5 shrink-0 accent-[#089a47]"
                />
                <span className="text-ink-300 leading-relaxed">
                  אשמח לקבל מבצעים, הנחות ומוצרים חדשים <span className="whitespace-nowrap">במייל וב-SMS</span>. אפשר להסיר את עצמך בכל הודעה.
                </span>
              </label>
              <p className="text-xs text-ink-500">
                <Link href="/returns" className="text-flame-300 underline hover:text-flame">זכות הביטול</Link>
              </p>
            </div>
            {/* The one button the whole site leads to — it should look like it.
                Solid brand green, not the glassy primary that sat back into
                the page. Orders say what the click does; questions stay a
                "פנייה". */}
            <button
              type="submit"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-3 h-16 px-10 rounded-2xl bg-[#089a47] hover:bg-[#0bb455] active:scale-[0.98] text-white text-lg font-extrabold shadow-[0_0_0_4px_rgba(8,154,71,0.22),0_12px_32px_-8px_rgba(8,154,71,0.75)] hover:shadow-[0_0_0_6px_rgba(8,154,71,0.28),0_14px_40px_-8px_rgba(11,180,85,0.9)] transition-all"
            >
              <Icon name="whatsapp" size={22} />
              {inquiry === "new" || inquiry === "bulk" ? "לסיום הזמנה" : "שלח פנייה"}
              <Icon name="arrowLeft" size={20} />
            </button>
          </section>
        </form>

        {/* Aside */}
        <aside className="space-y-4">
          <div className="p-5 rounded-2xl bg-ink-900 border border-ink-800">
            <div className="text-xs font-semibold text-flame mb-2">
              זמן מענה
            </div>
            <div className="text-3xl font-extrabold tracking-tight">תוך 24 שעות</div>
            <div className="text-sm text-ink-400 mt-1">
              בדרך כלל הרבה פחות. אם זה דחוף — וואטסאפ.
            </div>
          </div>

          <a
            href={CONTACT.whatsapp}
            className="block p-5 rounded-2xl bg-good/10 border border-good/30 hover:bg-good/15 transition-colors"
          >
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center justify-center h-10 w-10 rounded-xl bg-good/20 text-good">
                <Icon name="whatsapp" size={20} />
              </span>
              <div>
                <div className="font-bold">וואטסאפ ישיר</div>
                <div className="text-xs text-ink-300" dir="ltr">
                  {CONTACT.phoneDisplay}
                </div>
              </div>
            </div>
          </a>

          <a
            href={CONTACT.instagram}
            className="block p-5 rounded-2xl bg-ink-900 border border-ink-800 hover:border-flame/40 transition-colors"
          >
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center justify-center h-10 w-10 rounded-xl bg-ink-800 text-flame">
                <Icon name="instagram" size={20} />
              </span>
              <div>
                <div className="font-bold">אינסטגרם</div>
                <div className="text-xs text-ink-400" dir="ltr">
                  {CONTACT.instagramHandle}
                </div>
              </div>
            </div>
          </a>

          <a
            href={`mailto:${CONTACT.email}`}
            className="block p-5 rounded-2xl bg-ink-900 border border-ink-800 hover:border-flame/40 transition-colors"
          >
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center justify-center h-10 w-10 rounded-xl bg-ink-800 text-flame">
                <Icon name="mail" size={20} />
              </span>
              <div>
                <div className="font-bold">מייל</div>
                <div className="text-xs text-ink-400" dir="ltr">
                  {CONTACT.email}
                </div>
              </div>
            </div>
          </a>

          <div className="p-5 rounded-2xl bg-ink-900 border border-ink-800">
            <div className="flex items-center gap-3 mb-2">
              <span className="inline-flex items-center justify-center h-10 w-10 rounded-xl bg-ink-800 text-ink-300">
                <Icon name="pin" size={18} />
              </span>
              <div>
                <div className="font-bold">איסוף עצמי</div>
                <div className="text-xs text-ink-400">גבעתיים · בתיאום מראש</div>
              </div>
            </div>
            <div className="text-sm text-ink-300">
              חינם לחלוטין. נפגשים, אתה רואה לפני שלוקח, ומשלם רק אם מתאים.
            </div>
          </div>

          {cust === "b2b" && (
            <Link
              href="/b2b"
              className="block p-5 rounded-2xl bg-cyan2/5 border border-cyan2/30 hover:bg-cyan2/10 transition-colors"
            >
              <div className="font-bold text-cyan2 mb-1.5">צריך הזמנה מפורטת?</div>
              <div className="text-xs text-ink-300 mb-3">
                לטופס B2B מלא — עם תקציב, דד-ליין, ולוגו.
              </div>
              <span className="inline-flex items-center gap-1 text-cyan2 text-sm font-semibold">
                כנס לדף B2B
                <Icon name="arrowLeft" size={14} />
              </span>
            </Link>
          )}
        </aside>
      </div>
    </div>
  );
}
