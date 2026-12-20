"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Btn from "@/components/ui/Btn";
import Icon from "@/components/ui/Icon";
import ModelDownload from "./ModelDownload";
import StampFile from "./StampFile";
import { modelSourceForLine } from "@/lib/model-source";
import Pill from "@/components/ui/Pill";
import { Input, Textarea } from "@/components/ui/Field";
import { useAdminStore } from "@/lib/admin-store";
import { missingForLine } from "@/lib/parts-orders";
import { restockLine } from "@/lib/parts";
import {
  DELIVERY, DELIVERY_BY_ID, deliveryPrice, orderShipFree, decodeOrder, doneCount, fulfilment, lineDone, orderTotal, parseOrderMessage,
  type DeliveryId, type Fulfilment, type OrderDecision, type PlacedOrder,
} from "@/lib/orders";
import { adminDecide, adminOrders, adminProgress, isConfigured, markLiveEmailSent, markReadyEmailSent, saveShipment, sendLiveEmail, sendReadyEmail, sendTestEmail, shopConfig, type EmailResult, type ShopConfig } from "@/lib/orders-remote";
import { COURIERS, COURIER_BY_ID, courierName, trackUrl, type CourierId, type Shipment } from "@/lib/couriers";
import { useSupabaseSession } from "@/lib/use-supabase-session";
import RowBoundary from "./RowBoundary";
import { fmtILS } from "@/lib/format";
import { cn } from "@/lib/cn";

type SortId = "new" | "old" | "high" | "low" | "name";
const SORT_HE: Record<SortId, string> = {
  new: "מהחדש לישן",
  old: "מהישן לחדש",
  high: "סכום: גבוה לנמוך",
  low: "סכום: נמוך לגבוה",
  name: "לפי שם הלקוח",
};

const DECISION: { id: OrderDecision; label: string; tone: string }[] = [
  { id: "approved", label: "אישור", tone: "border-good text-good bg-good/10" },
  { id: "rejected", label: "דחייה", tone: "border-bad text-bad bg-bad/10" },
  { id: "refunded", label: "החזר", tone: "border-amber-400 text-amber-300 bg-amber-400/10" },
];

const LABEL: Record<OrderDecision, string> = {
  pending: "ממתין",
  approved: "אושר",
  rejected: "נדחה",
  refunded: "הוחזר",
};

const when = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("he-IL", { dateStyle: "short", timeStyle: "short" });
};

/**
 * The orders customers placed.
 *
 * They arrive here on their own: the customer's browser writes the order to the
 * shop's table as it sends the WhatsApp message, so by the time Erez sits down
 * the queue is already waiting. He answers the customer from his phone and
 * decides here — open an order by its number, read what it actually is, and
 * approve, reject or mark refunded with a note. The decision goes back to the
 * same row, so it holds on every device and outlives the tab.
 *
 * Reading an order means reading someone's name, phone and mail, so the table
 * only opens to a signed-in user: hence the sign-in below. The two older roads
 * — a link in the message, or the message pasted by hand — still work, and are
 * what the shop falls back to if the queue is unreachable.
 */
/** Why the customer has not been told, in his words rather than in an error code. */
const MAIL_PROBLEM: Record<EmailResult, string> = {
  sent: "נשלח.",
  "no-address": "ללקוח אין כתובת מייל בהזמנה — עדכן אותו בוואטסאפ.",
  "not-configured": "שליחת מייל לא מוגדרת (EmailJS ב-shop.json).",
  failed: "המייל לא נשלח. אפשר לנסות שוב.",
};

export default function OrdersTab() {
  const localOrders = useAdminStore((s) => s.orders);
  const addOrder = useAdminStore((s) => s.addOrder);
  const decideLocal = useAdminStore((s) => s.decideOrder);
  const removeLocal = useAdminStore((s) => s.removeOrder);
  const setOrderProgress = useAdminStore((s) => s.setOrderProgress);
  const setOrderShipment = useAdminStore((s) => s.setOrderShipment);

  const params = useSearchParams();

  const [cfg, setCfg] = useState<ShopConfig | null>(null);
  // The one sign-in the admin has, shared with the expenses tab.
  const { token, email, setEmail, busy, error: authErr, setError: setAuthErr, tried, signIn: doSignIn, signOut: doSignOut } = useSupabaseSession();
  const [pw, setPw] = useState("");
  const [remote, setRemote] = useState<PlacedOrder[]>([]);
  const [loadErr, setLoadErr] = useState("");
  /** Which order is mid-send, and how the last send for each one went. */
  const [mailing, setMailing] = useState("");
  const [mailed, setMailed] = useState<Record<string, EmailResult>>({});

  const [openRef, setOpenRef] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [only, setOnly] = useState<Fulfilment | "all">("waiting");
  const [deliveryShow, setDeliveryShow] = useState<DeliveryId | "all">("all");
  const [sort, setSort] = useState<SortId>("new");

  // A way to prove the confirmation mail works without inventing an order.
  const [testTo, setTestTo] = useState("");
  const [testState, setTestState] = useState<"" | "sending" | "sent" | "failed" | "not-configured" | "no-address">("");

  const sendTest = async () => {
    setTestState("sending");
    const now = new Date();
    const r = await sendTestEmail(token, {
      ref: `UNIT3D-TEST${now.getMinutes()}${now.getSeconds()}`,
      at: now.toISOString(),
      customer: { name: "בדיקה", phone: "050-930-0990", email: testTo.trim(), kind: "לקוח פרטי" },
      inquiry: "בדיקת מערכת",
      delivery: "pickup",
      note: "מייל בדיקה מהאדמין — אין כאן הזמנה אמיתית.",
      lines: [{
        title: "ספינר אוויר · 60mm",
        summary: ["חומר: PLA רגיל", "צבע: שחור", "זמן הדפסה: 1h"],
        qty: 1,
        price: 15,
      }],
      itemsTotal: 15,
    });
    setTestState(r);
  };

  const [manual, setManual] = useState(false);
  const [paste, setPaste] = useState("");
  const [pasteErr, setPasteErr] = useState(false);

  useEffect(() => { void shopConfig().then(setCfg); }, []);

  // An order that still travels inside a link files itself, once.
  const arrived = useMemo(() => decodeOrder(params?.get("order")), [params]);
  useEffect(() => { if (arrived) addOrder(arrived); }, [arrived, addOrder]);

  // Nothing is set before the first await: a fetch that starts inside an effect
  // must not write state on the same tick that scheduled it.
  const load = useCallback(async (t: string) => {
    try {
      const rows = await adminOrders(t);
      setRemote(rows);
      setLoadErr("");
    } catch {
      setLoadErr("לא הצלחתי למשוך את ההזמנות. נסה להתחבר שוב.");
    }
  }, []);

  const signIn = async () => {
    if (await doSignIn(email, pw)) {
      setPw("");
      // The hook holds the token; the list is fetched by the effect below.
    }
  };

  const signOut = () => {
    doSignOut();
    setRemote([]);
    setPw("");
  };

  // Whenever a session exists — freshly typed or restored on this device — the
  // queue is fetched. One place, so the two paths cannot drift, and every state
  // change lands in a callback rather than on the tick that scheduled it.
  useEffect(() => {
    if (!token) return;
    let alive = true;
    void adminOrders(token).then(
      (rows) => { if (alive) { setRemote(rows); setLoadErr(""); } },
      () => { if (alive) setLoadErr("לא הצלחתי למשוך את ההזמנות. נסה להתחבר שוב."); },
    );
    return () => { alive = false; };
  }, [token]);

  // The queue, plus anything that came in by link or by hand and is not in it.
  const orders = useMemo(() => {
    const seen = new Set(remote.map((o) => o.ref));
    return [...remote, ...localOrders.filter((o) => !seen.has(o.ref))];
  }, [remote, localOrders]);

  const isRemote = useCallback((ref: string) => remote.some((o) => o.ref === ref), [remote]);

  const shown = useMemo(
    () => {
      // A quote-only order has no total; it sorts as 0 rather than vanishing.
      const sum = (o: PlacedOrder) => orderTotal(o) ?? 0;
      return orders
        .filter((o) => (only === "all" || fulfilment(o) === only) && (deliveryShow === "all" || o.delivery === deliveryShow))
        .sort((a, b) => {
          switch (sort) {
            case "old": return a.at.localeCompare(b.at);
            case "high": return sum(b) - sum(a) || b.at.localeCompare(a.at);
            case "low": return sum(a) - sum(b) || b.at.localeCompare(a.at);
            case "name": return a.customer.name.localeCompare(b.customer.name, "he");
            default: return b.at.localeCompare(a.at);
          }
        });
    },
    [orders, only, deliveryShow, sort],
  );
  const count = (f: Fulfilment) => orders.filter((o) => fulfilment(o) === f).length;

  const decide = async (o: PlacedOrder, d: OrderDecision) => {
    const note = notes[o.ref] ?? o.decisionNote ?? "";
    if (isRemote(o.ref) && token) {
      setRemote((rows) =>
        rows.map((r) =>
          r.ref === o.ref
            ? { ...r, decision: d, decisionNote: note, decidedAt: d === "pending" ? undefined : new Date().toISOString() }
            : r,
        ),
      );
      const ok = await adminDecide(token, o.ref, d, note);
      if (!ok) { setLoadErr("ההחלטה לא נשמרה. נסה שוב."); await load(token); return; }
      // No mail here any more: "it is on the printer" goes out from the
      // printer agent when the job named UNIT3D-<n> actually starts
      // (agent/order-mail.mjs). Approving is not printing.
      return;
    }
    decideLocal(o.ref, d, note);
  };

  /**
   * Approval is the moment the customer's wait gets a picture.
   *
   * The confirmation promised a mail with the live link "ברגע האישור"; this is
   * where that promise is kept, and only once — an order re-approved after a
   * correction must not tell the customer it went on the printer again. The
   * note typed with the decision goes in the letter, so a substitution or a
   * delay reaches them in the same breath as the good news.
   */
  const tellLive = async (o: PlacedOrder, force = false) => {
    if (!force && o.liveEmailAt) return;
    setMailing(o.ref);
    const r = await sendLiveEmail(o, isRemote(o.ref) ? token : null);
    setMailing("");
    setMailed((m) => ({ ...m, [o.ref]: r }));
    if (r !== "sent") return;
    const at = new Date().toISOString();
    setRemote((rows) => rows.map((x) => (x.ref === o.ref ? { ...x, liveEmailAt: at } : x)));
    if (isRemote(o.ref) && token) await markLiveEmailSent(token, o.ref);
  };

  // Marking one item ready. An approved order stays on the bench until every
  // line on it is ticked — that is what makes "בעבודה" a real list and not a
  // second name for "approved".
  const markLine = async (o: PlacedOrder, index: number, done: boolean) => {
    const next = o.lines.map((_l, i) => (i === index ? done : lineDone(o, i)));
    const after: PlacedOrder = { ...o, progress: next };
    if (isRemote(o.ref) && token) {
      setRemote((rows) => rows.map((r) => (r.ref === o.ref ? { ...r, progress: next } : r)));
      const ok = await adminProgress(token, o.ref, next);
      if (!ok) { setLoadErr("הסימון לא נשמר. נסה שוב."); await load(token); return; }
      await tellCustomer(after);
      return;
    }
    setOrderProgress(o.ref, next);
    await tellCustomer(after);
  };

  /**
   * The parcel has a carrier and a number now.
   *
   * Written before the "ready" letter goes out, so the letter can carry a link
   * instead of a promise — which is why this is a save of its own and not a
   * field on the email form. The order can be handed over today and the letter
   * sent tomorrow, or the number corrected after the letter went, and neither
   * has to wait for the other.
   *
   * A failed remote save reloads rather than leaving the screen showing a
   * number the database does not have. The `shipment` column is added by hand
   * (docs/supabase-orders.md), so "failed" here usually means "not added yet".
   */
  const ship = async (o: PlacedOrder, shipment: Shipment | null) => {
    if (isRemote(o.ref) && token) {
      setRemote((rows) => rows.map((r) => (r.ref === o.ref ? { ...r, shipment: shipment ?? undefined } : r)));
      const ok = await saveShipment(token, o.ref, shipment);
      if (!ok) { setLoadErr("פרטי המשלוח לא נשמרו. ודא שעמודת shipment קיימת בטבלה."); await load(token); }
      return;
    }
    setOrderShipment(o.ref, shipment);
  };

  /**
   * The last tick is the one the customer has been waiting for.
   *
   * The confirmation email promised "מעדכן אותך כשהכל מוכן"; until now that
   * update happened only if Erez remembered to write. Ticking the final item
   * is exactly the moment it becomes true, so that is where the letter is sent
   * from — and only once, which is what `readyEmailAt` is for. A re-tick of an
   * item, or a correction, must not mail the customer again.
   */
  const tellCustomer = async (o: PlacedOrder, force = false) => {
    if (!force && (fulfilment(o) !== "ready" || o.readyEmailAt)) return;
    setMailing(o.ref);
    const r = await sendReadyEmail(o, isRemote(o.ref) ? token : null);
    setMailing("");
    setMailed((m) => ({ ...m, [o.ref]: r }));
    if (r !== "sent") return;
    const at = new Date().toISOString();
    setRemote((rows) => rows.map((x) => (x.ref === o.ref ? { ...x, readyEmailAt: at } : x)));
    // Its own write, so a missing column costs the flag and not the tick.
    if (isRemote(o.ref) && token) await markReadyEmailSent(token, o.ref);
  };

  const file = () => {
    const order = parseOrderMessage(paste);
    if (!order) { setPasteErr(true); return; }
    addOrder(order);
    setPaste("");
    setPasteErr(false);
  };

  const needsSetup = cfg !== null && !isConfigured(cfg);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold mb-1">הזמנות</h2>
        <p className="text-xs text-ink-500">
          כל הזמנה נכנסת לכאן לבד ברגע שהלקוח שולח אותה. פותחים לפי מספר הזמנה, רואים את כל
          הפירוט — ומאשרים, דוחים או מסמנים החזר, עם הערה.
        </p>
      </div>

      {needsSetup && (
        <div className="p-3 rounded-xl border border-amber-400/40 bg-amber-400/10 text-xs text-amber-200">
          מאגר ההזמנות עוד לא חובר. עד אז הזמנה מגיעה רק בוואטסאפ, ואפשר לקלוט אותה ידנית למטה.
        </div>
      )}

      {!needsSetup && !token && tried && (
        <div className="p-4 rounded-2xl border border-ink-800 bg-ink-900/40 space-y-3 max-w-sm">
          <div className="text-sm font-bold">כניסה להזמנות</div>
          <p className="text-[11px] text-ink-500">
            בהזמנות יש שם, טלפון ומייל של לקוחות — לכן הן נפתחות רק אחרי כניסה.
            אחרי כניסה אחת המחשב הזה זוכר אותך, עד שתלחץ &quot;יציאה&quot;.
          </p>
          <Input
            type="email" dir="ltr" placeholder="מייל" value={email}
            onChange={(e) => { setEmail(e.target.value); setAuthErr(""); }}
          />
          <Input
            type="password" dir="ltr" placeholder="סיסמה" value={pw}
            onChange={(e) => { setPw(e.target.value); setAuthErr(""); }}
            onKeyDown={(e) => { if (e.key === "Enter") void signIn(); }}
          />
          <div className="flex items-center gap-2">
            <Btn size="sm" onClick={() => void signIn()} disabled={busy || !email.trim() || !pw}>
              {busy ? "רגע…" : "כניסה"}
            </Btn>
            {authErr && <span className="text-xs text-bad">{authErr}</span>}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1">
        {([
          ["waiting", `ממתינות (${count("waiting")})`],
          ["active", `בעבודה (${count("active")})`],
          ["ready", `מוכנות (${count("ready")})`],
          ["all", `הכל (${orders.length})`],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setOnly(id)}
            className={cn(
              "px-2.5 h-9 rounded-lg text-xs border",
              only === id ? "border-flame text-flame bg-flame/10" : "border-ink-800 text-ink-400 hover:border-ink-700",
            )}
          >
            {label}
          </button>
        ))}
        <select
          aria-label="סינון לפי משלוח"
          value={deliveryShow}
          onChange={(e) => setDeliveryShow(e.target.value as DeliveryId | "all")}
          className="h-9 px-2 rounded-lg bg-ink-950 border border-ink-800 text-xs text-ink-200"
        >
          <option value="all">כל סוגי המשלוח</option>
          {DELIVERY.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
        </select>
        <select
          aria-label="סידור"
          value={sort}
          onChange={(e) => setSort(e.target.value as SortId)}
          className="h-9 px-2 rounded-lg bg-ink-950 border border-ink-800 text-xs text-ink-200"
        >
          {(Object.keys(SORT_HE) as SortId[]).map((k) => <option key={k} value={k}>{SORT_HE[k]}</option>)}
        </select>
        <span className="flex-1" />
        {token && (
          <>
            <Btn size="sm" variant="ghost" icon="rotate" onClick={() => void load(token)}>רענון</Btn>
            <button
              type="button"
              onClick={signOut}
              title="שכח את הכניסה במחשב הזה"
              className="text-[11px] text-ink-500 hover:text-bad underline px-1"
            >
              יציאה
            </button>
          </>
        )}
      </div>

      {loadErr && <div className="text-xs text-bad">{loadErr}</div>}

      {shown.length === 0 ? (
        <div className="p-8 text-center text-sm text-ink-500 rounded-2xl border border-ink-800">
          {orders.length ? "אין הזמנות בקטגוריה הזו." : token || needsSetup ? "עדיין לא נכנסה הזמנה." : "התחבר כדי לראות את ההזמנות."}
        </div>
      ) : (
        <div className="space-y-2">
          {shown.map((o) => (
            <RowBoundary key={o.ref}>
            <OrderRow
              order={o}
              open={openRef === o.ref}
              onToggle={() => setOpenRef(openRef === o.ref ? null : o.ref)}
              note={notes[o.ref] ?? o.decisionNote ?? ""}
              onNote={(v) => setNotes((n) => ({ ...n, [o.ref]: v }))}
              onDecide={(d) => void decide(o, d)}
              onMarkLine={(i, done) => void markLine(o, i, done)}
              mailing={mailing === o.ref}
              mailed={mailed[o.ref]}
              onShip={(sh) => void ship(o, sh)}
              onSendReady={() => void tellCustomer(o, true)}
              onSendLive={() => void tellLive(o, true)}
              onRemove={isRemote(o.ref) ? null : () => removeLocal(o.ref)}
            />
            </RowBoundary>
          ))}
        </div>
      )}

      <div className="p-4 rounded-2xl border border-ink-800 bg-ink-900/40 space-y-2">
        <div className="text-xs font-bold text-ink-300">בדיקת מייל האישור</div>
        <p className="text-[11px] text-ink-500">
          שולח לכתובת שתקליד את אותו מייל בדיוק שלקוח מקבל אחרי הזמנה — בלי ליצור הזמנה.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="email" dir="ltr" placeholder="you@example.com" className="max-w-xs"
            value={testTo}
            onChange={(e) => { setTestTo(e.target.value); setTestState(""); }}
          />
          <Btn size="sm" variant="ghost" onClick={() => void sendTest()} disabled={!testTo.includes("@") || testState === "sending"}>
            {testState === "sending" ? "שולח…" : "שליחת בדיקה"}
          </Btn>
          {testState === "sent" && <span className="text-xs text-good">נשלח. אם לא הגיע — לבדוק בספאם.</span>}
          {testState === "failed" && <span className="text-xs text-bad">השליחה נכשלה. בדוק את הרשימה המורשית ב-EmailJS.</span>}
          {testState === "not-configured" && <span className="text-xs text-bad">EmailJS עוד לא מחובר.</span>}
        </div>
      </div>

      <div className="pt-2">
        <button
          type="button"
          onClick={() => setManual(!manual)}
          className="text-[11px] text-ink-500 hover:text-ink-300 underline"
        >
          קליטה ידנית מהודעת וואטסאפ {manual ? "▲" : "▼"}
        </button>
        {manual && (
          <div className="mt-2 p-3 rounded-2xl border border-ink-800 bg-ink-900/40 space-y-2">
            <p className="text-[11px] text-ink-500">
              גיבוי בלבד — אם הזמנה לא נכנסה לבד, הדבק כאן את ההודעה שקיבלת.
            </p>
            <Textarea
              rows={4} dir="rtl" value={paste}
              onChange={(e) => { setPaste(e.target.value); setPasteErr(false); }}
              placeholder="הדבק כאן את ההודעה"
            />
            <div className="flex items-center gap-2">
              <Btn size="sm" variant="ghost" onClick={file} disabled={!paste.trim()}>קליטת הזמנה</Btn>
              {pasteErr && <span className="text-xs text-bad">לא זוהתה הזמנה בהודעה הזו.</span>}
            </div>
            {localOrders.length > 0 && (
              <p className="text-[11px] text-ink-500 leading-relaxed">
                הזמנות שנקלטו ידנית נשארות בחלון הזה בלבד. הכפתור ששמר אותן ל-
                <code dir="ltr">public/orders.json</code> הוסר: הקובץ הזה מוגש לכל מי שמבקר באתר
                ויושב במאגר ציבורי, ושם היו נכתבים שם, טלפון וכתובת של לקוח.
              </p>
            )}
          </div>
        )}

      </div>
    </div>
  );
}

const FULFIL: Record<Fulfilment, { label: string; tone: "good" | "flame" | "neutral" | "bad" }> = {
  waiting: { label: "ממתינה לאישור", tone: "flame" },
  active: { label: "בעבודה", tone: "bad" },
  ready: { label: "מוכנה", tone: "good" },
  closed: { label: "סגורה", tone: "neutral" },
};

/**
 * Carrier and tracking number, on an order that ships.
 *
 * Saved by a button and not on every keystroke: a tracking number is copied in
 * one piece, and a save per character would write a dozen half-numbers to the
 * database and mail none of them correctly.
 *
 * The URL field appears only for a carrier this shop cannot build a link for.
 * Asking for it always would be asking him to paste something the code
 * already knows, and lib/couriers.ts says which is which.
 */
function ShipmentBox({ order: o, onShip }: { order: PlacedOrder; onShip: (s: Shipment | null) => void }) {
  const [courier, setCourier] = useState<CourierId>(o.shipment?.courier ?? "israel-post");
  const [code, setCode] = useState(o.shipment?.code ?? "");
  const [url, setUrl] = useState(o.shipment?.url ?? "");
  const known = !!COURIER_BY_ID[courier]?.track;
  const saved = o.shipment;
  // A pasted link on a row the owner never touched may have come from whoever
  // inserted the order: show it only once he has decided on it.
  const link = trackUrl(saved, { trustPasted: o.decision !== "pending" && !!o.decidedAt });
  const dirty =
    courier !== (saved?.courier ?? "israel-post") ||
    code.trim() !== (saved?.code ?? "") ||
    url.trim() !== (saved?.url ?? "");

  const save = () => {
    if (!code.trim() && !url.trim()) { onShip(null); return; }
    onShip({ courier, code: code.trim(), ...(url.trim() ? { url: url.trim() } : {}), at: new Date().toISOString() });
  };

  return (
    <div className="rounded-lg border border-ink-800 p-2.5 space-y-2">
      <div className="text-[11px] font-mono tracking-widest uppercase text-ink-500">משלוח</div>

      <div className="flex flex-wrap gap-2">
        <select
          value={courier}
          onChange={(e) => setCourier(e.target.value as CourierId)}
          className="h-8 px-2 rounded-lg bg-ink-950 border border-ink-800 text-[12px] text-ink-100"
        >
          {COURIERS.map((c) => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </select>
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="מספר מעקב"
          dir="ltr"
          className="flex-1 min-w-[160px] h-8 px-2 rounded-lg bg-ink-950 border border-ink-800 text-[12px] font-mono text-ink-100 text-left placeholder:text-ink-600"
        />
      </div>

      {!known && (
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="קישור מעקב (אצל החברה הזו אין לי תבנית קישור)"
          dir="ltr"
          className="w-full h-8 px-2 rounded-lg bg-ink-950 border border-ink-800 text-[12px] text-ink-100 text-left placeholder:text-ink-600"
        />
      )}

      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        {saved ? (
          <span className="text-ink-400">
            נשמר: {courierName(saved)}
            {saved.code ? <> · <span dir="ltr" className="font-mono">{saved.code}</span></> : null}
          </span>
        ) : (
          <span className="text-ink-500">עוד לא נשלח</span>
        )}
        {link && (
          <a href={link} target="_blank" rel="noopener noreferrer" className="text-flame hover:underline">
            פתח מעקב ←
          </a>
        )}
        <span className="flex-1" />
        <button
          type="button"
          onClick={save}
          disabled={!dirty}
          className="px-2.5 h-7 rounded-lg border border-ink-700 text-ink-300 hover:border-ink-600 transition-colors disabled:opacity-40"
        >
          שמור
        </button>
      </div>

      {saved && !link && (
        <p className="text-[10px] text-ink-500">
          אין קישור מעקב — המייל ללקוח יציג את המספר בלבד.
        </p>
      )}
    </div>
  );
}

function OrderRow({
  order: o, open, onToggle, note, onNote, onDecide, onMarkLine, onRemove, mailing, mailed, onShip, onSendReady, onSendLive,
}: {
  order: PlacedOrder;
  open: boolean;
  onToggle: () => void;
  note: string;
  onNote: (v: string) => void;
  onDecide: (d: OrderDecision) => void;
  onMarkLine: (index: number, done: boolean) => void;
  /** A letter to the customer (live or ready) is on its way out right now. */
  mailing: boolean;
  /** How the last attempt for this order went, this session. */
  mailed?: EmailResult;
  onShip: (s: Shipment | null) => void;
  onSendReady: () => void;
  onSendLive: () => void;
  onRemove: (() => void) | null;
}) {
  const d = DELIVERY_BY_ID[o.delivery];
  const total = orderTotal(o);
  const state = o.decision ?? "pending";
  const stage = fulfilment(o);
  const ready = doneCount(o);
  const parts = useAdminStore((s) => s.parts);
  // Parts this order is short of, across all its lines — shown on the
  // collapsed row too, so it is seen before the order is opened.
  const shortHere = [...new Map(o.lines.flatMap((l) => missingForLine(l, parts)).map((p) => [p.id, p])).values()];

  return (
    <div className={cn("rounded-2xl border bg-ink-900 overflow-hidden", open ? "border-flame/50" : "border-ink-800")}>
      {/* A div, not a <button>: the copy button sits inside the row, and a
          button inside a button is invalid HTML (and swallows the click). */}
      <div
        role="button"
        tabIndex={0}
        aria-expanded={open}
        onClick={onToggle}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onToggle(); }
        }}
        className="w-full flex flex-wrap items-center gap-2 px-4 py-3 text-right cursor-pointer hover:bg-ink-800/40 transition-colors"
      >
        <Icon name={open ? "minus" : "chevDown"} size={14} className="text-ink-500" />
        <span className="font-mono text-sm text-flame" dir="ltr">{o.ref}</span>
        <CopyRef value={o.ref} />
        <Pill tone={FULFIL[stage].tone} className="text-[10px]">{FULFIL[stage].label}</Pill>
        {stage === "active" && (
          <span className="font-mono text-[11px] text-ink-400" dir="ltr">{ready}/{o.lines.length}</span>
        )}
        <span className="text-sm text-ink-200">{o.customer.name || o.customer.phone || "—"}</span>
        <span className="text-[11px] text-ink-500">{when(o.at)}</span>
        <span className="flex-1" />
        <span className="text-[11px] text-ink-500">{o.lines.length} פריטים</span>
        {shortHere.length > 0 && state !== "rejected" && (
          <span className="text-[11px] text-amber-300">· {restockLine(shortHere)}</span>
        )}
        <span className="font-black">{total == null ? "לפי הזמנה" : fmtILS(total)}</span>
      </div>

      {open && (
        <>
          <div className="p-4 grid md:grid-cols-2 gap-4 text-sm border-t border-ink-800">
            <div className="space-y-1">
              <div className="text-[11px] font-mono tracking-widest uppercase text-ink-500 mb-1.5">הלקוח</div>
              <div className="font-bold text-ink-50">{o.customer.name || o.customer.phone || "—"}</div>
              <a href={`tel:${o.customer.phone}`} className="block text-cyan2 hover:underline" dir="ltr">{o.customer.phone}</a>
              {o.customer.email && <a href={`mailto:${o.customer.email}`} className="block text-ink-300 hover:underline" dir="ltr">{o.customer.email}</a>}
              <div className="text-ink-400">{o.customer.kind}{o.inquiry ? ` · ${o.inquiry}` : ""}</div>
              {o.customer.unit && <div className="text-ink-400">יחידה: {o.customer.unit}</div>}
              {o.customer.company && <div className="text-ink-400">{o.customer.company}</div>}
              {o.discount && (
                <div className="pt-1">
                  הנחה: <span className="text-good font-mono" dir="ltr">{o.discount.code}</span>
                  <span className="text-ink-500"> · {o.discount.label} · -{fmtILS(o.discount.off)}</span>
                </div>
              )}
              {o.customer.address && (
                <div className="pt-1">
                  כתובת: <span className="text-ink-100">{o.customer.address}</span>
                </div>
              )}
              <div className="pt-1">
                מסירה: <span className="text-ink-100">{d.label}</span>
                <span className="text-ink-500"> · {deliveryPrice(d, orderShipFree(o))} · {d.note}</span>
              </div>
            </div>

            {/* Did the customer actually hear about it?
                The letter goes out by itself on the last tick, which is the
                point — but "by itself" is also how a silent failure looks, so
                the answer is printed here either way: sent and when, or what
                went wrong and a button to try again. */}
            {/* The same answer for the letter that goes out at approval: an
                approved order with no live mail behind it is a customer who
                is waiting in silence, and that is printed here in amber. */}
            {stage === "active" && (
              <div className={cn(
                "rounded-lg border p-2.5 text-[11px] flex flex-wrap items-center gap-2",
                o.liveEmailAt ? "border-good/40 bg-good/5" : o.customer.email && !mailed ? "border-ink-700 bg-ink-900/40" : "border-amber-500/40 bg-amber-500/5",
              )}>
                <Icon name={o.liveEmailAt ? "check" : "mail"} size={13} className={o.liveEmailAt ? "text-good" : "text-amber-500"} />
                <span className="text-ink-200">
                  {mailing
                    ? "שולח ללקוח מייל…"
                    : o.liveEmailAt
                      ? `הלקוח קיבל מייל שההזמנה עלתה למדפסת, עם קישור לשידור החי · ${when(o.liveEmailAt)}`
                      : mailed
                        ? MAIL_PROBLEM[mailed]
                        : o.customer.email
                          ? "המייל \"עלתה למדפסת\" יישלח לבד כשההדפסה תתחיל (קובץ בשם ההזמנה)."
                          : MAIL_PROBLEM["no-address"]}
                </span>
                <span className="flex-1" />
                {!mailing && (
                  <button
                    type="button"
                    onClick={onSendLive}
                    disabled={!o.customer.email}
                    className="px-2.5 h-7 rounded-lg border border-ink-700 text-ink-300 hover:border-ink-600 transition-colors disabled:opacity-40"
                  >
                    {o.liveEmailAt ? "שלח שוב" : "שלח עכשיו"}
                  </button>
                )}
              </div>
            )}

            {/* A parcel exists from the moment the order is approved, not only
                when the last item is ticked: he books the courier while the
                rest is still printing. So this shows from "active" onward,
                and never for a pickup, which has nothing travelling. */}
            {o.delivery !== "pickup" && (stage === "active" || stage === "ready") && (
              <ShipmentBox order={o} onShip={onShip} />
            )}

            {stage === "ready" && (
              <div className={cn(
                "rounded-lg border p-2.5 text-[11px] flex flex-wrap items-center gap-2",
                o.readyEmailAt ? "border-good/40 bg-good/5" : "border-amber-500/40 bg-amber-500/5",
              )}>
                <Icon name={o.readyEmailAt ? "check" : "mail"} size={13} className={o.readyEmailAt ? "text-good" : "text-amber-500"} />
                <span className="text-ink-200">
                  {mailing
                    ? "שולח ללקוח מייל…"
                    : o.readyEmailAt
                      ? `הלקוח קיבל מייל ש${o.delivery === "pickup" ? "מוכן לאיסוף" : "יוצא למשלוח"} · ${when(o.readyEmailAt)}`
                      : mailed
                        ? MAIL_PROBLEM[mailed]
                        : o.customer.email
                          ? "המייל \"עלתה למדפסת\" יישלח לבד כשההדפסה תתחיל (קובץ בשם ההזמנה)."
                          : MAIL_PROBLEM["no-address"]}
                </span>
                <span className="flex-1" />
                {!mailing && (
                  <button
                    type="button"
                    onClick={onSendReady}
                    disabled={!o.customer.email}
                    className="px-2.5 h-7 rounded-lg border border-ink-700 text-ink-300 hover:border-ink-600 transition-colors disabled:opacity-40"
                  >
                    {o.readyEmailAt ? "שלח שוב" : "שלח עכשיו"}
                  </button>
                )}
              </div>
            )}

            <div className="space-y-2">
              <div className="text-[11px] font-mono tracking-widest uppercase text-ink-500">ההזמנה</div>
              {o.lines.length === 0 && <div className="text-ink-400">פנייה בלי פריטים — ראה הערות.</div>}
              {o.lines.map((l, i) => (
                <div
                  key={`${l.title}-${i}`}
                  className={cn(
                    "rounded-lg border p-2.5",
                    lineDone(o, i) ? "border-good/40 bg-good/5" : "border-ink-800",
                  )}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className={cn("font-semibold", lineDone(o, i) ? "text-ink-400 line-through" : "text-ink-50")}>
                      {l.title}{l.qty > 1 ? ` × ${l.qty}` : ""}
                    </span>
                    <span className="font-mono text-xs">{l.price == null ? "לפי הזמנה" : fmtILS(l.price)}</span>
                  </div>
                  {/* A part this line needs (ring, chain, magnet…) that is not on
                      the shelf — filament shortages are shown elsewhere. */}
                  {(() => {
                    const short = missingForLine(l, parts);
                    return short.length ? (
                      <div className="mt-1.5 text-[12px] text-amber-300">{restockLine(short)}</div>
                    ) : null;
                  })()}
                  {/* The file to print, on the line that needs it — at every
                      stage, not only after approval: deciding whether to take
                      an order often means looking at the model first. */}
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <ModelDownload model={modelSourceForLine(l)} size="sm" />
                    {/* Several lines → one name each, all carrying the ref. */}
                    <StampFile name={o.lines.length > 1 ? `${o.ref}-${i + 1}` : o.ref} />
                    {state === "approved" && (
                      <button
                        type="button"
                        onClick={() => onMarkLine(i, !lineDone(o, i))}
                        className={cn(
                          "inline-flex items-center gap-1.5 px-2.5 h-7 rounded-lg text-[11px] border transition-colors",
                          lineDone(o, i)
                            ? "border-good text-good bg-good/10"
                            : "border-ink-700 text-ink-300 hover:border-ink-600",
                        )}
                      >
                        <Icon name="check" size={11} strokeWidth={3} />
                        {lineDone(o, i) ? "מוכן" : "סמן כמוכן"}
                      </button>
                    )}
                  </div>
                  <ul className="mt-1 space-y-0.5 text-[11px] text-ink-400">
                    {l.summary.map((x) => <li key={x}>{x}</li>)}
                  </ul>

                  {/* What the customer actually drew.
                      The configurator already carries the design as an SVG on
                      the order, and the customer sees it on his own cart — but
                      the only person who has to PRINT it saw a list of words:
                      "טקסט בגודל 8mm, שתי צורות". Reading an order meant
                      imagining it. Here it is, the way he left it. */}
                  {l.designSvg && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`data:image/svg+xml;utf8,${encodeURIComponent(l.designSvg)}`}
                      alt="העיצוב שהלקוח הכין"
                      className="mt-2 w-full max-w-[260px] rounded-lg border border-ink-700 bg-ink-950"
                    />
                  )}
                </div>
              ))}
              {o.note && (
                <div className="rounded-lg border border-ink-800 p-2.5">
                  <div className="text-[11px] text-ink-500 mb-0.5">הערות הלקוח</div>
                  <div className="text-ink-200 whitespace-pre-wrap">{o.note}</div>
                </div>
              )}
            </div>
          </div>

          <div className="px-4 pb-4 space-y-2">
            <Textarea
              value={note}
              onChange={(e) => onNote(e.target.value)}
              rows={2}
              placeholder="הערה להחלטה — למה אושר, למה נדחה, על מה ההחזר…"
            />
            <div className="flex flex-wrap gap-2">
              {DECISION.map((x) => (
                <Btn
                  key={x.id}
                  size="sm"
                  variant="ghost"
                  onClick={() => onDecide(x.id)}
                  className={cn(state === x.id && x.tone)}
                >
                  {x.label}
                </Btn>
              ))}
              {state !== "pending" && (
                <Btn size="sm" variant="ghost" onClick={() => onDecide("pending")}>החזרה לממתין</Btn>
              )}
              <span className="flex-1" />
              {onRemove && (
                <button type="button" onClick={onRemove} title="מחיקה" className="text-ink-600 hover:text-bad">
                  <Icon name="x" size={14} />
                </button>
              )}
            </div>
            {o.decidedAt && (
              <div className="text-[11px] text-ink-500">
                {LABEL[state]} · {when(o.decidedAt)}{o.decisionNote ? ` · ${o.decisionNote}` : ""}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

/**
 * One click puts the order number on the clipboard — it is pasted as the
 * model's name in the slicer, so the plate on the printer says whose it is.
 */
function CopyRef({ value }: { value: string }) {
  const [done, setDone] = useState(false);
  const copy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Older Safari / no permission: fall back to a hidden selection.
      const t = document.createElement("textarea");
      t.value = value;
      t.style.position = "fixed";
      t.style.opacity = "0";
      document.body.appendChild(t);
      t.select();
      document.execCommand("copy");
      t.remove();
    }
    setDone(true);
    setTimeout(() => setDone(false), 1500);
  };
  return (
    <button
      type="button"
      onClick={copy}
      title="העתק מספר הזמנה"
      aria-label={`העתק ${value}`}
      className={cn(
        "inline-flex items-center gap-1 h-7 px-2 rounded-lg border text-[11px] font-semibold transition-colors",
        done ? "border-good/50 text-good bg-good/10" : "border-ink-700 text-ink-400 hover:border-flame hover:text-flame",
      )}
    >
      <Icon name={done ? "check" : "copy"} size={13} />
      {done ? "הועתק" : "העתק"}
    </button>
  );
}
