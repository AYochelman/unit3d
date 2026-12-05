// Saves the collector login and proves it by signing in once.
const SB = "https://cdofuziwdmerbfivivpl.supabase.co";
const SB_KEY = "sb_publishable_cBFI-BB4t3ERdVGKbKx9BQ_zKDC1KSG";
const $ = (id) => document.getElementById(id);
const say = (t) => { $("status").textContent = t; };

chrome.storage.local.get("collector").then(({ collector }) => {
  if (collector?.email) { $("email").value = collector.email; say("מחובר כ-" + collector.email); }
});

$("save").addEventListener("click", async () => {
  const email = $("email").value.trim();
  const password = $("password").value;
  if (!email || !password) return say("צריך מייל וסיסמה.");
  say("בודק…");
  const res = await fetch(`${SB}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: SB_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  }).catch(() => null);
  if (!res?.ok) return say("הכניסה נכשלה. בדוק את המייל והסיסמה.");
  const j = await res.json();
  await chrome.storage.local.set({
    collector: { email, password },
    session: { access: j.access_token, refresh: j.refresh_token, exp: Date.now() + (j.expires_in ?? 3600) * 1000 },
  });
  $("password").value = "";
  say("נשמר. התוסף כותב מעכשיו כמשתמש האיסוף.");
});

$("clear").addEventListener("click", async () => {
  await chrome.storage.local.remove(["collector", "session"]);
  $("email").value = ""; $("password").value = "";
  say("נותק. התוסף חוזר לכתוב עם המפתח הציבורי.");
});
