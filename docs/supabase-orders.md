# מאגר ההזמנות (Supabase)

> **⚠ מ-5.12.2026:** ההרשאות שבקובץ הזה (`to authenticated using (true)`) פתחו את הנתונים לכל מי שנרשם. הן הוחלפו ב-`supabase/migrations/20261205_01_security_lockdown.sql`. **לא להריץ שוב את שורות ה-`create policy` שכאן**, אחרת הפרצה חוזרת.

האתר סטטי ואין לו שרת משלו, אז ההזמנה נשמרת בטבלה אחת ב-Supabase:
הדפדפן של הלקוח כותב שורה, ואריאל — אחרי כניסה — קורא אותה ומחליט.

## 1. יצירת הטבלה

Supabase → הפרויקט → **SQL Editor** → הדבקה והרצה:

```sql
create table if not exists public.orders (
  id            uuid primary key default gen_random_uuid(),
  ref           text not null unique,
  placed_at     timestamptz not null default now(),
  customer      jsonb not null default '{}'::jsonb,
  inquiry       text default '',
  delivery      text default 'pickup',
  note          text default '',
  lines         jsonb not null default '[]'::jsonb,
  items_total   numeric,
  decision      text not null default 'pending',
  decision_note text default '',
  decided_at    timestamptz
);

alter table public.orders enable row level security;

-- כל אחד יכול להזמין…
create policy "place an order" on public.orders
  for insert to anon
  with check (char_length(ref) between 6 and 40);

-- …אבל רק מי שמחובר רואה את הפרטים ומחליט.
create policy "read orders" on public.orders
  for select to authenticated using (true);

create policy "decide orders" on public.orders
  for update to authenticated using (true) with check (true);
```

## 2. משתמש לכניסה

Authentication → Users → **Add user** → מייל + סיסמה, עם *Auto Confirm User*.
זה המייל והסיסמה שמזינים בלשונית "הזמנות" באדמין.

## 3. חיבור האתר

Project Settings → API → להעתיק **Project URL** ואת המפתח **anon public**,
ולמלא אותם ב-`public/shop.json`:

```json
{ "supabaseUrl": "https://xxxx.supabase.co", "supabaseAnonKey": "eyJ..." }
```

מפתח ה-anon נועד להיות פומבי — מה שמגן על הנתונים הוא ה-RLS למעלה,
לא סודיות המפתח. כל עוד הקובץ ריק, הזמנה מגיעה רק בוואטסאפ ואפשר
לקלוט אותה ידנית בלשונית ההזמנות.

---

# מייל אישור ללקוח (EmailJS)

האתר סטטי, אז אין לנו איפה להחזיק סיסמת SMTP. EmailJS מחזיק את
החשבון; הדף מחזיק רק מפתח פומבי, והמייל עצמו נבנה אצלנו בקוד
(`lib/order-email.ts`) בעיצוב של החנות.

1. נרשמים ב-emailjs.com (חינם, 200 מיילים בחודש).
2. **Email Services** → Add New Service → Gmail (או כל ספק) → מאשרים.
   שומרים את ה-**Service ID**.
3. **Email Templates** → Create New Template:
   - To: `{{to_email}}`
   - Subject: `{{subject}}`
   - Content: לעבור ל-Code / HTML ולהשאיר **שורה אחת בלבד**: `{{{message_html}}}`
     (שלושה סוגריים — כך ה-HTML לא נמלט)
   שומרים את ה-**Template ID**.
4. **Account** → **General** → ה-**Public Key**.
   באותו מסך, Security → להוסיף את `unit-3d.com` ל-allowlist.
5. את שלושת הערכים ל-`public/shop.json`:

```json
"emailjs": { "serviceId": "service_xxx", "templateId": "template_xxx", "publicKey": "xxxx" }
```

כל עוד הם ריקים, לא נשלח מייל ושום דבר אחר לא נשבר.

**כדי שהמיילים לא ינחתו בספאם** — לשלוח מכתובת בדומיין unit-3d.com דרך Brevo
ולא מ-Gmail. ההתקנה, רשומות ה-DNS והחיבור ל-EmailJS: `docs/email-deliverability.md`.
בתבנית ב-EmailJS, השדה **Reply To** צריך להיות `{{reply_to}}` — הקוד שולח בו
את כתובת המייל של החנות, כך שתשובה של לקוח מגיעה אליך ולא לשירות השליחה.

---

# הזמנות פעילות (סימון פריט כמוכן)

הזמנה שאושרה עוברת ל"בעבודה" ויושבת שם עד שכל פריט בה סומן כמוכן.
הסימון נשמר בשורה עצמה, בעמודה נוספת:

```sql
alter table public.orders
  add column if not exists progress jsonb default '[]'::jsonb;
```

מערך של true/false לפי סדר הפריטים. כשכולם true ההזמנה עוברת ל"מוכנות".

---

# מיילים ללקוח לאורך הדרך (עלתה למדפסת · מוכנה)

הלקוח מקבל שלושה מיילים: אישור כשהוא שולח, **"אושרה ועולה למדפסת"** עם קישור
לשידור החי ברגע האישור באדמין, ו"מוכנה" כשהפריט האחרון מסומן. שני האחרונים
יוצאים מהדפדפן של אריאל, פעם אחת בלבד לכל הזמנה — החותמת נשמרת בשורה:

```sql
alter table public.orders
  add column if not exists live_email_at  timestamptz,
  add column if not exists ready_email_at timestamptz;
```

בלי העמודות ההחלטה והסימון עדיין נשמרים; רק החותמת נופלת, והאדמין יציע
לשלוח שוב. הערה שנכתבת עם האישור נכנסת לגוף המייל.

---

# מספר מעקב וחברת שליחויות

כשהחבילה יוצאת, האדמין בוחר חברה ומזין מספר מעקב. זה נשמר בשורת ההזמנה,
והמייל "מוכנה" נושא את המספר — ואם החברה מוכרת לנו, גם קישור שהלקוח לוחץ.

```sql
alter table public.orders
  add column if not exists shipment jsonb;
```

המבנה: `{"courier":"israel-post","code":"RR123456789IL","url":null,"at":"..."}`.

**למה לא לכל חברה יש קישור.** `lib/couriers.ts` בונה קישור רק לחברות שכתובת
דף המעקב שלהן ידועה — דואר ישראל, UPS, FedEx, DHL. לצ'יטה, HFD ובלדר יש דף
מעקב שכתובתו אינה משהו לנחש: קישור שנבנה מתבנית שגויה נראה בדיוק כמו קישור
תקין עד שהלקוח לוחץ ונוחת בשגיאה. לחברות האלה נפתח שדה שבו מדביקים את
הקישור האמיתי פעם אחת, ואם אין — המייל מציג את המספר בלבד.

בלי העמודה שאר ההזמנה עובדת כרגיל; רק השמירה הזו תיכשל, והאדמין יגיד את זה
במפורש.

---

# הוצאות (פרטי — רק אחרי כניסה)

הוצאות העסק לא יושבות בקובץ ציבורי אלא בטבלה שנפתחת רק למי שמחובר.

```sql
create table if not exists public.expenses (
  id         text primary key,
  name       text not null,
  amount     numeric not null,
  currency   text not null default 'ILS',
  cycle      text not null default 'monthly',
  date       date,
  note       text,
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.shop_settings (
  key   text primary key,
  value jsonb
);

alter table public.expenses      enable row level security;
alter table public.shop_settings enable row level security;

-- אין ל-anon שום גישה כאן, גם לא קריאה.
create policy "owner reads expenses"   on public.expenses for select to authenticated using (true);
create policy "owner adds expenses"    on public.expenses for insert to authenticated with check (true);
create policy "owner edits expenses"   on public.expenses for update to authenticated using (true) with check (true);
create policy "owner deletes expenses" on public.expenses for delete to authenticated using (true);

create policy "owner reads settings"  on public.shop_settings for select to authenticated using (true);
create policy "owner writes settings" on public.shop_settings for insert to authenticated with check (true);
create policy "owner edits settings"  on public.shop_settings for update to authenticated using (true) with check (true);

-- כל מה שהיה בקובץ עד עכשיו, כדי ששום שורה לא תאבד:
insert into public.expenses (id, name, amount, currency, cycle, date, note) values
  ('x-emailjs',   'EmailJS',             11,    'USD', 'monthly', '2026-09-09', 'מייל אישור הזמנה ללקוחות'),
  ('x-domain',    'דומיין unit-3d.com',  10.44, 'USD', 'yearly',  '2026-09-08', 'Cloudflare Registrar · חידוש שנתי'),
  ('xmtuaai5zcg', 'P2S Printer',         3000,  'ILS', 'once',    '2026-09-09', null),
  ('xmtuadxjdly', 'גליל PLA עשרה',       1000,  'ILS', 'once',    '2026-09-09', null),
  ('xmtuacsksok', 'גליל PLA זוג',        200,   'ILS', 'once',    '2026-09-09', null),
  ('xmtuab5fkr6', 'מוצרי אריזה',         200,   'ILS', 'once',    '2026-09-09', null)
on conflict (id) do nothing;
```

`public/expenses.json` נשאר ריק בכוונה: הוא רק ברירת המחדל של שער הדולר
לפני הכניסה, ואין בו שום נתון עסקי.

## מתי הלקוח קיבל הודעה שההזמנה מוכנה

ברגע שמסמנים את הפריט האחרון בהזמנה כמוכן, האדמין שולח ללקוח מייל ("מוכנה
לאיסוף" או "יוצאת למשלוח", לפי אופן המסירה). כדי שזה יקרה **פעם אחת בלבד** —
ולא שוב בכל פעם שמסמנים ומבטלים פריט — נשמר חותם זמן על ההזמנה:

```sql
alter table public.orders
  add column if not exists ready_email_at timestamptz;
```

בלי העמודה הזאת המייל עדיין נשלח והכל עובד; מה שלא עובד הוא הזיכרון — האתר לא
ידע שכבר הודיע, ובכל סימון מחדש הלקוח יקבל מייל נוסף. הכתיבה של החותם היא
בקשה נפרדת משלה בכוונה, כך שעמודה חסרה מפילה את הזיכרון ולא את סימון הפריט
עצמו.

---

# מ-5.12.2026: המיילים יוצאים מהשרת (`order-email`)

עד עכשיו הדפדפן שלח ל-EmailJS נמען, נושא ו-HTML מלא, ולכן כל מי שהחזיק את
המפתח הציבורי יכול היה לשלוח כל מייל לכל כתובת בשם החנות. עכשיו הדפדפן אומר
רק "הזמנה X, מייל Y", והפונקציה `supabase/functions/order-email` קוראת את
ההזמנה מהמסד וכותבת את המייל בעצמה.

הפעלה, פעם אחת (אחרי `supabase/migrations/20261205_01_security_lockdown.sql`):

```bash
supabase secrets set EMAILJS_SERVICE_ID=service_xxx EMAILJS_TEMPLATE_ID=template_xxx \
  EMAILJS_PUBLIC_KEY=xxxx EMAILJS_PRIVATE_KEY=xxxx
supabase functions deploy order-email --no-verify-jwt
```

ואז ב-EmailJS → Account → Security: להדליק **Use Private Key** ו-**Allow EmailJS
API for non-browser applications**. מהרגע הזה המפתח הציבורי לבד כבר לא שולח כלום.

עד שהפונקציה עולה, האתר שולח בדרך הישנה. שום דבר לא נשבר בדרך.
שינוי בעיצוב מייל ב-`lib/order-email.ts`: `npm run build:email-fn`, קומיט ופריסה מחדש של הפונקציה.
