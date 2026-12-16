"use client";
import { useEffect, useMemo, useState } from "react";
import Btn from "@/components/ui/Btn";
import Icon from "@/components/ui/Icon";
import Pill from "@/components/ui/Pill";
import { Field, Input, Select } from "@/components/ui/Field";
import { useAdminStore } from "@/lib/admin-store";
import { useSupabaseSession } from "@/lib/use-supabase-session";
import FinanceBoard from "@/components/admin/FinanceBoard";
import { adminOrders } from "@/lib/orders-remote";
import type { PlacedOrder } from "@/lib/orders";
import { deleteExpenseRow, loadExpenses, saveExpenseRow, saveUsdRate, type ExpensesLoad } from "@/lib/expenses-remote";
import {
  CYCLE_HE, EXPENSES_SQL, EXPENSE_PRESETS, INCOME_PRESETS, RECOVERED_EXPENSES, expenseTotals, inILS, monthlyILS, newExpenseId,
  type Currency, type Cycle, type Expense, type ExpensePreset, type Kind,
} from "@/lib/expenses";
import { fmtILS } from "@/lib/format";
import { cn } from "@/lib/cn";

const today = () => new Date().toISOString().slice(0, 10);

type SortId = "new" | "old" | "high" | "low" | "name";
const SORT_HE: Record<SortId, string> = {
  new: "מהחדש לישן",
  old: "מהישן לחדש",
  high: "סכום: גבוה לנמוך",
  low: "סכום: נמוך לגבוה",
  name: "לפי שם",
};

/**
 * The money going out.
 *
 * Costs arrive on three different clocks — a subscription every month, a domain
 * once a year, a spool bought on a Tuesday — which is what makes them easy to
 * lose. Everything entered here is turned into one comparable number, what it
 * costs per month, so the total at the top is the real answer to "what does
 * this shop cost me to keep open".
 *
 * It lives in the database rather than in a file beside the site: spool prices
 * are the shop's price list and may be public, but what the business pays out
 * is nobody else's business. The table opens only to the signed-in owner — the
 * same sign-in as the orders — and every change is written the moment it is
 * made, so there is nothing left to remember to save.
 */
export default function ExpensesTab() {
  const expenses = useAdminStore((s) => s.expenses);
  const usdRate = useAdminStore((s) => s.usdRate);
  const saveExpense = useAdminStore((s) => s.saveExpense);
  const removeExpense = useAdminStore((s) => s.removeExpense);
  const setExpenses = useAdminStore((s) => s.setExpenses);
  const setUsdRate = useAdminStore((s) => s.setUsdRate);

  const { token, email, setEmail, busy: authBusy, error: authErr, setError: setAuthErr, tried, signIn, signOut } = useSupabaseSession();
  const [pw, setPw] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [saveErr, setSaveErr] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [loadProblem, setLoadProblem] = useState<Exclude<ExpensesLoad, { ok: true }> | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [restored, setRestored] = useState(false);
  const [orders, setOrders] = useState<PlacedOrder[]>([]);
  const [ordersNote, setOrdersNote] = useState("");
  const [show, setShow] = useState<"all" | Kind>("all");
  const [cycleShow, setCycleShow] = useState<"all" | Cycle>("all");
  const [sort, setSort] = useState<SortId>("new");
  const [kind, setKind] = useState<Kind>("expense");

  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<Currency>("ILS");
  const [cycle, setCycle] = useState<Cycle>("monthly");
  const [date, setDate] = useState(today());
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");

  // The saved list, read when the tab opens with a signed-in owner.
  useEffect(() => {
    if (!token) return;
    let alive = true;
    void loadExpenses(token).then((res) => {
      if (!alive) return;
      if (res.ok) {
        setExpenses(res.expenses, res.usdRate);
        setLoadProblem(null);
      } else {
        setLoadProblem(res);
      }
      // Loaded either way: a failure that leaves the page saying "loading" is
      // how a missing table came to look like deleted data.
      setLoaded(true);
    });
    // Approved orders are income on their own — nothing to type twice.
    adminOrders(token).then(
      (list) => { if (alive) { setOrders(list); setOrdersNote(""); } },
      () => { if (alive) setOrdersNote("לא הצלחתי לקרוא את ההזמנות — ההכנסות כאן הן רק מה שהקלדת."); },
    );
    return () => { alive = false; };
  }, [token, setExpenses]);

  const totals = useMemo(() => expenseTotals(expenses, usdRate), [expenses, usdRate]);

  const reset = () => {
    setEditing(null);
    setName(""); setAmount(""); setCurrency("ILS"); setCycle(kind === "income" ? "once" : "monthly"); setDate(today()); setNote(""); setErr("");
  };

  const submit = () => {
    const v = Number(amount);
    if (!name.trim()) { setErr("צריך שם."); return; }
    if (!Number.isFinite(v) || v <= 0) { setErr("צריך סכום גדול מאפס."); return; }
    const row: Expense = {
      id: editing ?? newExpenseId(kind),
      kind,
      name: name.trim(),
      amount: Math.round(v * 100) / 100,
      currency,
      cycle,
      date: date || today(),
      note: note.trim() || undefined,
      active: true,
    };
    saveExpense(row);
    void write(row);
    reset();
  };

  // A preset fills in everything except the amount — that is always typed,
  // because it is the only part that differs from one invoice to the next.
  const applyPreset = (p: ExpensePreset) => {
    setEditing(null);
    setName(p.name);
    setAmount(p.amount != null ? String(p.amount) : "");
    setCurrency(p.currency);
    setCycle(p.cycle);
    setDate(today());
    setNote(p.note ?? "");
    setErr("");
  };

  /**
   * Put the pre-move expenses back.
   *
   * Only offered while the table is empty, and only once: a full table is
   * either the restored one or a newer one, and either way these rows would be
   * duplicates rather than a rescue.
   */
  const restore = async () => {
    if (!token) return;
    setRestoring(true);
    let failed = 0;
    for (const row of RECOVERED_EXPENSES) {
      saveExpense(row);
      if (!(await saveExpenseRow(token, row))) failed++;
    }
    setRestoring(false);
    setRestored(true);
    setSaveErr(failed ? `${failed} מתוך ${RECOVERED_EXPENSES.length} לא נשמרו. נסה שוב.` : "");
  };

  const edit = (e: Expense) => {
    setEditing(e.id);
    setKind(e.kind);
    setName(e.name); setAmount(String(e.amount)); setCurrency(e.currency);
    setCycle(e.cycle); setDate(e.date || today()); setNote(e.note ?? ""); setErr("");
  };

  // Every change goes straight to the database; a failure says so rather than
  // leaving a number on screen that exists nowhere else.
  const write = async (row: Expense) => {
    if (!token) return;
    if (!(await saveExpenseRow(token, row))) setSaveErr("השמירה נכשלה. נסה שוב.");
    else setSaveErr("");
  };

  const drop = async (id: string) => {
    removeExpense(id);
    if (token && !(await deleteExpenseRow(token, id))) setSaveErr("המחיקה נכשלה. נסה שוב.");
  };

  const rate = (v: number) => {
    setUsdRate(v);
    if (token && v > 0) void saveUsdRate(token, v);
  };

  const ordered = useMemo(
    () =>
      expenses
        .filter((e) => (show === "all" || e.kind === show) && (cycleShow === "all" || e.cycle === cycleShow))
        .sort((a, b) => {
          const byName = a.name.localeCompare(b.name, "he");
          switch (sort) {
            case "old": return a.date.localeCompare(b.date) || byName;
            case "high": return inILS(b, usdRate) - inILS(a, usdRate) || byName;
            case "low": return inILS(a, usdRate) - inILS(b, usdRate) || byName;
            case "name": return byName;
            default: return b.date.localeCompare(a.date) || byName;
          }
        }),
    [expenses, usdRate, show, cycleShow, sort],
  );

  const header = (
    <div>
      <h2 className="text-lg font-semibold mb-1">הוצאות והכנסות</h2>
      <p className="text-xs text-ink-500">
        כל מה שהחנות משלמת וכל מה שנכנס. הזמנות מאושרות מהאתר נספרות כהכנסה לבד;
        כאן מוסיפים רק מה שנכנס בדרך אחרת — וואטסאפ, יריד, מזומן. למטה: רווח או הפסד לכל חודש, ומאז ההתחלה.
      </p>
    </div>
  );

  // Money going out is the owner's business alone, so the tab shows nothing at
  // all until he is signed in — the same sign-in the orders use.
  if (!token) {
    return (
      <div className="space-y-4">
        {header}
        {!tried ? (
          <div className="p-8 text-center text-sm text-ink-500 rounded-2xl border border-ink-800">טוען…</div>
        ) : (
          <div className="p-4 rounded-2xl border border-ink-800 bg-ink-900/40 space-y-3 max-w-sm">
            <div className="text-sm font-bold">כניסה</div>
            <p className="text-[11px] text-ink-500">ההוצאות פרטיות. אותה כניסה של ההזמנות.</p>
            <Input
              type="email" dir="ltr" placeholder="מייל" value={email}
              onChange={(e) => { setEmail(e.target.value); setAuthErr(""); }}
            />
            <Input
              type="password" dir="ltr" placeholder="סיסמה" value={pw}
              onChange={(e) => { setPw(e.target.value); setAuthErr(""); }}
              onKeyDown={(e) => { if (e.key === "Enter") void signIn(email, pw).then((ok) => ok && setPw("")); }}
            />
            <div className="flex items-center gap-2">
              <Btn size="sm" onClick={() => void signIn(email, pw).then((ok) => ok && setPw(""))} disabled={authBusy || !email.trim() || !pw}>
                {authBusy ? "רגע…" : "כניסה"}
              </Btn>
              {authErr && <span className="text-xs text-bad">{authErr}</span>}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {header}
      <div className="flex items-center gap-2">
        <span className="text-[11px] text-ink-500">מחובר{email ? ` · ${email}` : ""}</span>
        <button type="button" onClick={signOut} className="text-[11px] text-ink-500 hover:text-bad underline">יציאה</button>
        {saveErr && <span className="text-xs text-bad">{saveErr}</span>}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "עלות חודשית", value: fmtILS(totals.monthly) },
          { label: "בשנה (מנויים)", value: fmtILS(totals.yearly) },
          { label: "חד פעמיים השנה", value: fmtILS(totals.oneOffYear) },
          { label: "סה\"כ השנה", value: fmtILS(totals.yearAll) },
        ].map((s) => (
          <div key={s.label} className="p-4 rounded-2xl bg-ink-900 border border-ink-800">
            <div className="font-mono text-2xl font-black tabular-nums text-bad" dir="ltr">
              {s.value}
            </div>
            <div className="text-[11px] text-ink-400 mt-1">{s.label}</div>
          </div>
        ))}
      </div>

      {loaded && !loadProblem && <FinanceBoard rows={expenses} orders={orders} usdRate={usdRate} ordersNote={ordersNote} />}

      {loadProblem && (
        <div className="p-4 rounded-2xl border border-bad/40 bg-bad/5">
          <div className="font-bold text-sm mb-1">
            {loadProblem.reason === "no-table"
              ? "טבלת ההוצאות עוד לא נוצרה במסד הנתונים"
              : loadProblem.reason === "denied"
                ? "אין הרשאה לקרוא את ההוצאות"
                : "לא הצלחתי להגיע למסד הנתונים"}
          </div>
          {loadProblem.reason === "no-table" ? (
            <>
              <p className="text-[13px] text-ink-300 mb-2">
                לכן העמוד נראה ריק — לא נמחק כלום, פשוט אין לאן לכתוב. פתח את Supabase ←
                SQL Editor, הדבק את זה והרץ. זה יוצר את הטבלה <b>וגם מחזיר את כל ההוצאות</b>.
              </p>
              <pre
                dir="ltr"
                className="text-left overflow-x-auto text-[11px] leading-relaxed bg-ink-950 border border-ink-800 rounded-xl p-3 font-mono max-h-56"
              >{EXPENSES_SQL}</pre>
              <div className="flex flex-wrap gap-2 mt-2">
                <Btn size="sm" icon="file" onClick={() => void navigator.clipboard?.writeText(EXPENSES_SQL)}>
                  העתקת ה-SQL
                </Btn>
                <Btn size="sm" variant="ghost" onClick={() => window.location.reload()}>
                  הרצתי — רענן
                </Btn>
              </div>
            </>
          ) : (
            <p className="text-[13px] text-ink-400" dir="ltr">{loadProblem.detail}</p>
          )}
        </div>
      )}

      {loaded && !loadProblem && expenses.length === 0 && !restored && (
        <div className="p-4 rounded-2xl border border-flame/40 bg-flame/5">
          <div className="font-bold text-sm mb-1">נמצאה היסטוריית הוצאות קודמת</div>
          <p className="text-[13px] text-ink-300 mb-3">
            {RECOVERED_EXPENSES.length} הוצאות שהיו רשומות לפני שהספרים עברו מאחורי ההתחברות —
            המדפסת, הגלילים, האריזות, EmailJS והדומיין. הן לא עברו יחד עם המעבר.
          </p>
          <Btn size="sm" icon="rotate" onClick={() => void restore()} disabled={restoring}>
            {restoring ? "משחזר…" : "שחזור ההוצאות"}
          </Btn>
        </div>
      )}

      <div className="p-4 rounded-2xl border border-ink-800 bg-ink-900/40 space-y-3">
        <div className="flex gap-1.5" role="radiogroup" aria-label="סוג">
          {(["expense", "income"] as Kind[]).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              disabled={!!editing && kind !== k}
              onClick={() => { setKind(k); if (!editing) setCycle(k === "income" ? "once" : "monthly"); }}
              className={cn(
                "px-4 h-9 rounded-xl border text-sm font-bold transition-colors disabled:opacity-40",
                kind === k
                  ? k === "income" ? "border-good bg-good/10 text-good" : "border-bad bg-bad/10 text-bad"
                  : "border-ink-800 text-ink-400 hover:text-ink-100",
              )}
            >
              {k === "income" ? "+ הכנסה" : "− הוצאה"}
            </button>
          ))}
        </div>
        {!editing && (
          <div>
            <div className="text-[11px] text-ink-500 mb-1.5">
              {kind === "income" ? "הכנסות נפוצות" : "הוצאות נפוצות"} — לחיצה ממלאת את הטופס, נשאר רק להקליד סכום:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(kind === "income" ? INCOME_PRESETS : EXPENSE_PRESETS).map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className="px-2.5 py-1 rounded-full border border-ink-800 bg-ink-950 text-[12px] text-ink-300 hover:border-flame hover:text-ink-50 transition-colors"
                >
                  {p.name}
                  <span className="text-ink-600 text-[10px]"> · {CYCLE_HE[p.cycle]}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label={kind === "income" ? "ממה" : "על מה"}>
            <Input placeholder={kind === "income" ? "מכירה ביריד · הזמנה בוואטסאפ" : "EmailJS · דומיין · גליל PLA"} value={name} onChange={(e) => { setName(e.target.value); setErr(""); }} />
          </Field>
          <Field label="כמה">
            <div className="flex gap-2">
              <Input
                type="number" min={0} step="0.01" dir="ltr" value={amount}
                onChange={(e) => { setAmount(e.target.value); setErr(""); }}
              />
              <Select value={currency} onChange={(e) => setCurrency(e.target.value as Currency)} className="w-24">
                <option value="ILS">₪</option>
                <option value="USD">$</option>
              </Select>
            </div>
          </Field>
          <Field label="כל כמה זמן">
            <Select value={cycle} onChange={(e) => setCycle(e.target.value as Cycle)}>
              <option value="monthly">{CYCLE_HE.monthly}</option>
              <option value="yearly">{CYCLE_HE.yearly}</option>
              <option value="once">{CYCLE_HE.once}</option>
            </Select>
          </Field>
          <Field label={cycle === "once" ? (kind === "income" ? "תאריך" : "תאריך התשלום") : "מאיזה תאריך"}>
            <Input type="date" dir="ltr" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        <Field label="הערה" optional>
          <Input placeholder="לצד מה זה משמש, מספר חשבונית, כל דבר" value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <div className="flex flex-wrap items-center gap-2">
          <Btn size="sm" icon={editing ? "check" : "plus"} onClick={submit}>
            {editing ? "שמירת שינוי" : kind === "income" ? "הוספת הכנסה" : "הוספת הוצאה"}
          </Btn>
          {editing && <Btn size="sm" variant="ghost" onClick={reset}>ביטול</Btn>}
          {err && <span className="text-xs text-bad">{err}</span>}
          <span className="flex-1" />
          <label className="flex items-center gap-2 text-[11px] text-ink-500">
            שער דולר
            <input
              type="number" step="0.01" min={1} dir="ltr"
              value={usdRate}
              onChange={(e) => rate(Number(e.target.value))}
              className="h-8 w-20 px-2 rounded-lg bg-ink-950 border border-ink-800 text-xs font-mono text-ink-100 focus:outline-none focus:border-flame/60"
            />
          </label>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {([["all", "הכל"], ["expense", "הוצאות"], ["income", "הכנסות"]] as const).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setShow(k)}
            className={cn(
              "px-3 h-8 rounded-full border text-[12px]",
              show === k ? "border-flame bg-flame/10 text-ink-50 font-bold" : "border-ink-800 text-ink-400 hover:text-ink-100",
            )}
          >
            {label}
          </button>
        ))}
        <span className="flex-1" />
        <Select aria-label="סינון לפי תדירות" value={cycleShow} onChange={(e) => setCycleShow(e.target.value as "all" | Cycle)} className="w-32 h-8 text-[12px]">
          <option value="all">כל התדירויות</option>
          <option value="monthly">{CYCLE_HE.monthly}</option>
          <option value="yearly">{CYCLE_HE.yearly}</option>
          <option value="once">{CYCLE_HE.once}</option>
        </Select>
        <Select aria-label="סידור" value={sort} onChange={(e) => setSort(e.target.value as SortId)} className="w-36 h-8 text-[12px]">
          {(Object.keys(SORT_HE) as SortId[]).map((k) => <option key={k} value={k}>{SORT_HE[k]}</option>)}
        </Select>
      </div>

      {ordered.length === 0 ? (
        <div className="p-8 text-center text-sm text-ink-500 rounded-2xl border border-ink-800">
          {loaded ? (show === "income" ? "עדיין אין הכנסות שהוקלדו. הזמנות מהאתר נספרות לבד." : "עדיין אין כלום כאן. הראשון נוסף למעלה.") : "טוען…"}
        </div>
      ) : (
        <div className="space-y-2">
          {ordered.map((e) => {
            const perMonth = monthlyILS(e, usdRate);
            return (
              <div key={e.id} className="rounded-2xl border border-ink-800 bg-ink-900 px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  {e.kind === "income" && <Pill tone="good" className="text-[10px]">הכנסה</Pill>}
                  <span className="font-bold text-sm">{e.name}</span>
                  <Pill tone={e.cycle === "once" ? "neutral" : e.active ? "good" : "neutral"} className="text-[10px]">
                    {CYCLE_HE[e.cycle]}
                  </Pill>
                  {!e.active && <span className="text-[10px] text-ink-500">מושהה</span>}
                  <span className={cn("font-mono text-sm", e.kind === "income" && "text-good")} dir="ltr">
                    {e.kind === "income" ? "+" : ""}{e.currency === "USD" ? `$${e.amount}` : fmtILS(e.amount)}
                  </span>
                  {e.currency === "USD" && (
                    <span className="text-[11px] text-ink-500" dir="ltr">≈ {fmtILS(Math.round(inILS(e, usdRate)))}</span>
                  )}
                  <span className="flex-1" />
                  {perMonth > 0 && (
                    <span className="font-mono text-[11px] text-flame" dir="ltr">{fmtILS(Math.round(perMonth))} / חודש</span>
                  )}
                  {(e.cycle !== "once" || !e.active) && <button
                    type="button"
                    onClick={() => { const next = { ...e, active: !e.active }; saveExpense(next); void write(next); }}
                    className={cn(
                      "px-2.5 h-8 rounded-lg text-xs border",
                      e.active ? "border-ink-700 text-ink-300 hover:border-ink-600" : "border-good text-good bg-good/10",
                    )}
                  >
                    {e.active ? "השהיה" : "הפעלה"}
                  </button>}
                  <button type="button" onClick={() => edit(e)} title="עריכה" className="text-ink-500 hover:text-ink-200">
                    <Icon name="settings" size={14} />
                  </button>
                  <button type="button" onClick={() => void drop(e.id)} title="מחיקה" className="text-ink-600 hover:text-bad">
                    <Icon name="x" size={14} />
                  </button>
                </div>
                <div className="text-[11px] text-ink-500 mt-1">
                  {e.date}{e.note ? ` · ${e.note}` : ""}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="text-[11px] text-ink-600">
        ההוצאות וההכנסות נשמרות במאגר הפרטי שלך, מאחורי הכניסה — לא בקובץ באתר. כל שינוי נשמר מיד.
      </p>
    </div>
  );
}
