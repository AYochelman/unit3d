"use client";
import { useEffect, useMemo, useState } from "react";
import Btn from "@/components/ui/Btn";
import { Input } from "@/components/ui/Field";
import { useAdminStore } from "@/lib/admin-store";
import { SITE_URL, orderTotal, type PlacedOrder } from "@/lib/orders";
import { adminOptOut, adminOrders } from "@/lib/orders-remote";
import { useSupabaseSession } from "@/lib/use-supabase-session";
import { fmtILS } from "@/lib/format";
import { cn } from "@/lib/cn";

/** The returning-customer code, published in public/coupons.json. */
const CODE = "BACK5";
// Gmail and most clients cut a mailto link somewhere past 2,000 characters.
const BATCH = 40;

type Customer = {
  key: string;
  name: string;
  phone: string;
  email: string;
  orders: PlacedOrder[];
  spent: number;
  last: string;
  /** The choice on their latest order that asked; old orders never asked. */
  consent: boolean;
};

const keyOf = (o: PlacedOrder) => o.customer.email?.trim().toLowerCase() || o.customer.phone.replace(/\D/g, "") || o.ref;

function group(orders: PlacedOrder[]): Customer[] {
  const by = new Map<string, PlacedOrder[]>();
  for (const o of orders) by.set(keyOf(o), [...(by.get(keyOf(o)) ?? []), o]);
  return [...by.entries()].map(([key, list]) => {
    list.sort((a, b) => b.at.localeCompare(a.at));
    const pick = (f: (o: PlacedOrder) => string | undefined) => list.map(f).find((v) => v?.trim()) ?? "";
    return {
      key,
      name: pick((o) => o.customer.name),
      phone: pick((o) => o.customer.phone),
      email: pick((o) => o.customer.email),
      orders: list,
      spent: list.filter((o) => o.decision !== "rejected" && o.decision !== "refunded").reduce((s, o) => s + (orderTotal(o) ?? 0), 0),
      last: list[0].at,
      consent: list.find((o) => o.marketing != null)?.marketing === true,
    };
  });
}

const SUBJECT = "פרסומת: 5% הנחה להזמנה הבאה שלך ב-Unit 3D";
const BODY = [
  "היי,",
  "",
  "תודה שהזמנת אצלנו. כדי שיהיה לך סיבה לחזור, הנה 5% הנחה על ההזמנה הבאה:",
  "",
  `קוד הנחה: ${CODE}`,
  "",
  `מכניסים את הקוד בטופס ההזמנה: ${SITE_URL}`,
  "",
  "Unit 3D · גבעתיים",
  "",
  "לא רוצה לקבל מאיתנו מיילים? משיבים למייל הזה עם המילה \"הסר\" ונוריד אותך מהרשימה.",
].join("\n");

// Starts with "פרסומת" and says how to stop, as §30A asks of an SMS too.
const SMS_BODY = `פרסומת: 5% הנחה בהזמנה הבאה ב-Unit 3D עם הקוד ${CODE} באתר unit-3d.com. להסרה השיבו "הסר"`;
const intl = (phone: string) => phone.replace(/\D/g, "").replace(/^0/, "+972");
// "?&body=" is the one form both iPhone and Android read.
const smsto = (phone: string) => `sms:${intl(phone)}?&body=${encodeURIComponent(SMS_BODY)}`;

const mailto = (bcc: string[]) =>
  `mailto:?bcc=${encodeURIComponent(bcc.join(","))}&subject=${encodeURIComponent(SUBJECT)}&body=${encodeURIComponent(BODY)}`;

/**
 * Everyone who ever ordered, one row per person, and a mailing to those who
 * said yes at checkout. The shop has no mail server, so the send opens the
 * owner's own mail app with the list in BCC, in batches a mailto link can hold.
 */
export default function RetentionTab() {
  const localOrders = useAdminStore((s) => s.orders);
  const { token } = useSupabaseSession();
  const [remote, setRemote] = useState<PlacedOrder[]>([]);
  const [err, setErr] = useState("");
  const [only, setOnly] = useState<"all" | "consent" | "repeat">("consent");
  const [q, setQ] = useState("");
  const [copied, setCopied] = useState(false);
  const [smsCopied, setSmsCopied] = useState("");
  const [removing, setRemoving] = useState("");
  /** Who gets the next mail: ticked by hand, only among those who agreed. */
  const [picked, setPicked] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!token) return;
    adminOrders(token).then(setRemote, () => setErr("לא הצלחנו לטעון את ההזמנות. נסה לרענן."));
  }, [token]);

  const customers = useMemo(() => {
    const seen = new Set(remote.map((o) => o.ref));
    return group([...remote, ...localOrders.filter((o) => !seen.has(o.ref))]).sort((a, b) => b.last.localeCompare(a.last));
  }, [remote, localOrders]);

  const shown = customers.filter((c) =>
    (only === "all" || (only === "consent" ? c.consent : c.orders.length > 1)) &&
    (!q.trim() || `${c.name} ${c.phone} ${c.email}`.toLowerCase().includes(q.trim().toLowerCase())));

  const canMail = (c: Customer) => c.consent && (!!c.email || !!c.phone);
  const agreed = customers.filter(canMail);
  const chosen = agreed.filter((c) => picked.has(c.key));
  const list = chosen.filter((c) => c.email).map((c) => c.email);
  const phones = chosen.filter((c) => c.phone);
  const shownMailable = shown.filter(canMail);
  const allShownPicked = shownMailable.length > 0 && shownMailable.every((c) => picked.has(c.key));
  const toggle = (keys: string[], on: boolean) => {
    setCopied(false);
    setSmsCopied("");
    setPicked((p) => {
      const n = new Set(p);
      for (const k of keys) if (on) n.add(k); else n.delete(k);
      return n;
    });
  };
  const batches = Array.from({ length: Math.ceil(list.length / BATCH) }, (_, i) => list.slice(i * BATCH, (i + 1) * BATCH));

  async function optOut(c: Customer) {
    if (!token || !confirm(`להסיר את ${c.name || c.email} מרשימת הדיוור?`)) return;
    setRemoving(c.key);
    const remoteOnes = c.orders.filter((o) => remote.some((r) => r.ref === o.ref));
    const ok = await adminOptOut(token, remoteOnes);
    setRemoving("");
    if (!ok) return setErr("ההסרה לא נשמרה. נסה שוב.");
    const refs = new Set(remoteOnes.map((o) => o.ref));
    setRemote((rs) => rs.map((o) => (refs.has(o.ref) ? { ...o, marketing: false } : o)));
  }

  return (
    <div className="space-y-6">
      {!token && (
        <p className="rounded-xl border border-ink-800 p-4 text-sm text-ink-300">
          כדי לראות את כל ההזמנות מהאתר צריך להתחבר בלשונית &quot;הזמנות&quot;. בינתיים מוצגות רק הזמנות שהודבקו ידנית.
        </p>
      )}
      {err && <p className="text-sm text-red-400" role="alert">{err}</p>}

      <section className="rounded-2xl border border-ink-800 p-5 space-y-3">
        <h3 className="text-lg font-bold">דיוור ללקוחות שאישרו</h3>
        <p className="text-sm text-ink-300">
          {agreed.length} לקוחות אישרו לקבל מיילים, נבחרו <span className="font-bold text-ink-100">{chosen.length}</span>. מסמנים בטבלה למטה למי לשלוח. המייל כולל קוד <bdi dir="ltr" className="font-mono text-flame-300">{CODE}</bdi> ל-5% הנחה.
          הנושא מתחיל ב&quot;פרסומת&quot; ויש בו שורת הסרה, כמו שהחוק דורש.
        </p>
        <pre className="whitespace-pre-wrap rounded-xl bg-ink-900 p-3 font-sans text-sm leading-relaxed text-ink-300">{SUBJECT}{"\n\n"}{BODY}</pre>
        <div className="flex flex-wrap gap-2">
          {!list.length && <span className="inline-flex h-10 items-center text-sm text-ink-500">עוד לא נבחר אף לקוח</span>}
          {batches.map((b, i) => (
            <a key={i} href={mailto(b)} className="inline-flex h-10 items-center rounded-xl bg-[#089a47] px-4 text-sm font-bold text-white hover:bg-[#0bb455]">
              {batches.length > 1 ? `פתיחת מייל · קבוצה ${i + 1} (${b.length})` : `פתיחת מייל ל-${b.length} לקוחות`}
            </a>
          ))}
          <Btn
            variant="outline"
            size="sm"
            disabled={!list.length}
            onClick={() => navigator.clipboard.writeText(list.join(", ")).then(() => setCopied(true))}
          >
            {copied ? "הועתק" : "העתקת הכתובות"}
          </Btn>
        </div>
        <p className="text-xs text-ink-500">הכתובות נכנסות ל-BCC, כך שאף לקוח לא רואה את האחרים. מי שלא סימן אישור בטופס לא נכנס לרשימה.</p>
      </section>

      <section className="rounded-2xl border border-ink-800 p-5 space-y-3">
        <h3 className="text-lg font-bold">SMS ללקוחות שסומנו</h3>
        <p className="rounded-xl bg-ink-900 p-3 text-sm leading-relaxed text-ink-300">{SMS_BODY}</p>
        <div className="flex flex-wrap gap-2">
          {!phones.length && <span className="inline-flex h-10 items-center text-sm text-ink-500">עוד לא נבחר לקוח עם טלפון</span>}
          {phones.map((c) => (
            <a key={c.key} href={smsto(c.phone)} className="inline-flex h-10 items-center rounded-xl border border-[#089a47] px-4 text-sm font-bold text-flame-300 hover:bg-[#089a47]/10">
              SMS ל{c.name || c.phone}
            </a>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Btn variant="outline" size="sm" onClick={() => navigator.clipboard.writeText(SMS_BODY).then(() => setSmsCopied("text"))}>
            {smsCopied === "text" ? "הועתק" : "העתקת הנוסח"}
          </Btn>
          <Btn variant="outline" size="sm" disabled={!phones.length} onClick={() => navigator.clipboard.writeText(phones.map((c) => c.phone).join(", ")).then(() => setSmsCopied("phones"))}>
            {smsCopied === "phones" ? "הועתק" : "העתקת הטלפונים"}
          </Btn>
        </div>
        <p className="text-xs text-ink-500">
          כל כפתור פותח הודעה ללקוח אחד, מהטלפון שלך. לא שולחים לכולם בהודעה קבוצתית, כי אז כל לקוח רואה את המספרים של האחרים. עובד מהטלפון, לא מהמחשב.
        </p>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {([["all", `כולם (${customers.length})`], ["consent", `אישרו דיוור (${customers.filter((c) => c.consent).length})`], ["repeat", `חוזרים (${customers.filter((c) => c.orders.length > 1).length})`]] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setOnly(id)}
              className={cn("h-9 rounded-full border px-4 text-sm", only === id ? "border-flame text-flame-300" : "border-ink-800 text-ink-300")}
            >
              {label}
            </button>
          ))}
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש לפי שם, טלפון או מייל" className="max-w-xs" />
        </div>

        <div className="overflow-x-auto rounded-2xl border border-ink-800">
          <table className="w-full text-sm">
            <thead className="text-ink-500">
              <tr className="border-b border-ink-800 text-right">
                <th className="p-3 w-10">
                  <input
                    type="checkbox"
                    aria-label="בחירת כל מי שאישר ברשימה"
                    checked={allShownPicked}
                    disabled={!shownMailable.length}
                    onChange={(e) => toggle(shownMailable.map((c) => c.key), e.target.checked)}
                    className="h-4 w-4 accent-[#089a47]"
                  />
                </th>
                <th className="p-3">לקוח</th>
                <th className="p-3">טלפון</th>
                <th className="p-3">מייל</th>
                <th className="p-3">הזמנות</th>
                <th className="p-3">סה״כ</th>
                <th className="p-3">אחרונה</th>
                <th className="p-3">דיוור</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((c) => (
                <tr key={c.key} className="border-b border-ink-900 last:border-0">
                  <td className="p-3">
                    {canMail(c) && (
                      <input
                        type="checkbox"
                        aria-label={`לשלוח ל${c.name || c.email}`}
                        checked={picked.has(c.key)}
                        onChange={(e) => toggle([c.key], e.target.checked)}
                        className="h-4 w-4 accent-[#089a47]"
                      />
                    )}
                  </td>
                  <td className="p-3">{c.name || "—"}</td>
                  <td className="p-3"><bdi dir="ltr" className="font-mono">{c.phone || "—"}</bdi></td>
                  <td className="p-3"><bdi dir="ltr">{c.email || "—"}</bdi></td>
                  <td className="p-3 font-mono">{c.orders.length}</td>
                  <td className="p-3 font-mono">{fmtILS(c.spent)}</td>
                  <td className="p-3">{new Date(c.last).toLocaleDateString("he-IL")}</td>
                  <td className="p-3">
                    {c.consent ? (
                      <span className="inline-flex items-center gap-2">
                        <span className="text-good">אישר/ה</span>
                        {token && (
                          <button type="button" disabled={removing === c.key} onClick={() => optOut(c)} className="text-xs text-ink-500 underline hover:text-red-400">
                            הסרה
                          </button>
                        )}
                      </span>
                    ) : (
                      <span className="text-ink-500">לא</span>
                    )}
                  </td>
                </tr>
              ))}
              {!shown.length && (
                <tr><td colSpan={8} className="p-6 text-center text-ink-500">אין לקוחות להצגה.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
