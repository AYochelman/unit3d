/* ============================================================================
   Unit 3D — the collection list, collected by a browser that is simply his.

   WHY AN EXTENSION AND NOT A SCRIPT

   MakerWorld's collection pages are served the Cloudflare challenge with a box
   to tick, and a driven browser cannot tick it — that is exactly what the box
   is checking. Measured over one evening: hidden Chromium, visible Chromium,
   real Chrome, a signed-in profile, and letting the owner click the box
   himself. None of them got through, and none of them was ever going to.

   His own Chrome is not challenged, because it is not being driven. An
   extension runs inside it: same browser, same cookies, same address, nothing
   announcing itself. The pages open as tabs he did not ask for and close again
   a few seconds later, which is the only visible cost.

   WHERE THE RESULT GOES

   To the Downloads folder, and nowhere else. No server, no token, no new key
   to keep. scripts/sync-daily.bat reads the file each morning and deletes it.
   The project has no backend by design and this does not give it one.

   WHAT IT DOES NOT DO

   It does not decide anything. It reports which collection each model came
   from, and the shop's own rules take it from there: a model saved to a
   collection is approved, a model merely liked waits, and a non-commercial
   licence or a weapon waits whatever collection it sits in.
   ========================================================================== */

const PROFILE = "Erez.yoch";
const ORIGIN = "https://makerworld.com";
const MODEL = /\/models\/(\d{3,9})/g;
const COLLECTION = /\/collections\/(\d+)-([a-z0-9-]*)/gi;

// Once a day is plenty: he saves a model now and then, not by the hour. The
// run costs a handful of background tabs, so doing it on every visit to the
// site would be rude.
const EVERY_MS = 20 * 60 * 60 * 1000;

const idsIn = (text) => [...new Set([...text.matchAll(MODEL)].map((m) => m[1]))];
const challenged = (t) => /just a moment|cf-chl|challenge-platform/i.test(t);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Read one page by opening it in a tab that is never focused.
 *
 * The pages are a React app, so their HTML has to be RENDERED before the model
 * links exist — a plain fetch returns the shell. The tab is scrolled to the
 * bottom repeatedly because the list loads as you go, and the read stops when
 * a few passes in a row stop finding anything new.
 */
/**
 * A tab to read a page in, whether or not a Chrome window is open.
 *
 * "No current window" (16.11): the extension runs in the background with every
 * Chrome window closed, and chrome.tabs.create with no windowId means "in the
 * current window" -- of which there was none. So: an existing normal window if
 * there is one, named by id, and otherwise a window of our own, minimized and
 * unfocused, closed again with the tab.
 */
async function openTab(url) {
  const wins = await chrome.windows.getAll({ windowTypes: ["normal"] });
  if (wins.length) {
    const tab = await chrome.tabs.create({ windowId: wins[0].id, url, active: false, pinned: true });
    return { tabId: tab.id, close: () => chrome.tabs.remove(tab.id) };
  }
  let w;
  try {
    w = await chrome.windows.create({ url, focused: false, state: "minimized" });
  } catch {
    w = await chrome.windows.create({ url, focused: false, width: 480, height: 640 });
  }
  return { tabId: w.tabs[0].id, close: () => chrome.windows.remove(w.id) };
}

async function readPage(url) {
  const tab = await openTab(url);
  const tabId = tab.tabId;
  try {
    let best = [];
    let quiet = 0;
    for (let i = 0; i < 40 && quiet < 4; i++) {
      await wait(900);
      let html = "";
      try {
        const [res] = await chrome.scripting.executeScript({
          target: { tabId },
          func: () => {
            window.scrollTo(0, document.body.scrollHeight);
            return document.documentElement.innerHTML;
          },
        });
        html = res?.result || "";
      } catch {
        continue; // the tab is still navigating
      }
      if (!html || challenged(html)) continue;
      const ids = idsIn(html);
      if (ids.length > best.length) { best = ids; quiet = 0; } else if (best.length) quiet++;
    }
    return best;
  } finally {
    try { await tab.close(); } catch { /* already gone */ }
  }
}

/** Every collection on his profile, id and slug. */
async function collections() {
  const res = await fetch(`${ORIGIN}/en/@${PROFILE}/collections`, { credentials: "include" });
  const html = await res.text();
  // The profile page answers a plain fetch — it is the collection pages that
  // do not. Rendering it in a tab would work too and costs a tab; this does
  // not need one.
  const found = new Map([...html.matchAll(COLLECTION)].map((m) => [m[1], m[2] || ""]));
  return [...found.entries()].map(([id, slug]) => ({ id, slug }));
}

/**
 * One sweep: every collection, then the likes.
 *
 * Likes are kept apart from the start. Downstream they mean something weaker
 * than a collection — "this is good" rather than "I want this" — and a list
 * that mixes them cannot tell the shop which is which. That already happened
 * once, and 82 models had to queue for a decision he had already made.
 */
async function sweep() {
  const groups = {};
  const cols = await collections();
  if (!cols.length) return null; // signed out, or the profile did not answer

  for (const { id, slug } of cols) {
    const ids = await readPage(`${ORIGIN}/en/collections/${id}-${slug}`);
    if (ids.length) groups[slug || id] = ids;
    await wait(600);
  }

  let likes = [];
  for (const url of [`${ORIGIN}/en/@${PROFILE}/likes`, `${ORIGIN}/en/@${PROFILE}?tab=likes`]) {
    likes = await readPage(url);
    if (likes.length) break; // MakerWorld has moved this tab before
  }

  const seen = new Set();
  const pending = [];
  for (const [collection, ids] of Object.entries(groups)) {
    const fresh = ids.filter((id) => !seen.has(id) && seen.add(id));
    if (fresh.length) pending.push({ collection, ids: fresh });
  }
  const all = [...seen, ...likes.filter((id) => !seen.has(id))];
  if (!all.length) return null;

  return { readAt: new Date().toISOString(), ids: all, likes, pending };
}

/**
 * Put it where the nightly job looks.
 *
 * IT USED TO BE A DOWNLOAD, AND THAT IS WHY THE QUEUE STAYED EMPTY
 *
 * chrome.downloads.download with saveAs:false asks for a silent write, and
 * Chrome's "Ask where to save each file" setting overrides it — every sweep
 * that ran while nobody was at the screen opened a Save As dialog and died
 * there. The setting is the browser's, not the extension's, so no amount of
 * code here could reach it.
 *
 * So the ids go to the shop's own database instead. One row, id 1, upserted:
 * the table holds the latest sweep and nothing accumulates. The key below is
 * the publishable one the site already ships in public/shop.json — it is meant
 * to be public, and the row it writes only reaches the approval queue, which
 * is still a person deciding model by model.
 */
const SB = "https://cdofuziwdmerbfivivpl.supabase.co";
const SB_KEY = "sb_publishable_cBFI-BB4t3ERdVGKbKx9BQ_zKDC1KSG";

/**
 * The extension's own Supabase user (the "collector").
 *
 * Writing with the publishable key alone let anyone who read the site's source
 * replace the sweep (scan finding F11). Once the owner fills in the collector's
 * email and password on the extension's options page, every write carries that
 * user's token, and supabase/migrations/20261205_02_collector.sql can close the
 * table to everyone else. With no login saved, it writes as before.
 *
 * Kept in chrome.storage.local, on the owner's own machine: this is an
 * extension, not the site (the no-localStorage rule is about the site).
 */
async function collectorToken() {
  const { collector = null, session = null } = await chrome.storage.local.get(["collector", "session"]);
  if (!collector?.email || !collector?.password) return null;
  if (session?.access && session.exp > Date.now() + 60_000) return session.access;
  const grant = session?.refresh
    ? { url: "refresh_token", body: { refresh_token: session.refresh } }
    : { url: "password", body: { email: collector.email, password: collector.password } };
  let res = await fetch(`${SB}/auth/v1/token?grant_type=${grant.url}`, {
    method: "POST",
    headers: { apikey: SB_KEY, "Content-Type": "application/json" },
    body: JSON.stringify(grant.body),
  });
  if (!res.ok && grant.url === "refresh_token") {
    res = await fetch(`${SB}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: SB_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ email: collector.email, password: collector.password }),
    });
  }
  if (!res.ok) throw new Error(`collector sign-in failed (${res.status})`);
  const j = await res.json();
  await chrome.storage.local.set({
    session: { access: j.access_token, refresh: j.refresh_token, exp: Date.now() + (j.expires_in ?? 3600) * 1000 },
  });
  return j.access_token;
}

async function sbHeaders() {
  const token = await collectorToken();
  return {
    apikey: SB_KEY,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    "Content-Type": "application/json",
    Prefer: "resolution=merge-duplicates,return=minimal",
  };
}

async function save(doc) {
  const res = await fetch(`${SB}/rest/v1/collected_models?on_conflict=id`, {
    method: "POST",
    headers: await sbHeaders(),
    body: JSON.stringify({ id: 1, read_at: doc.readAt, doc }),
  });
  // Thrown, not swallowed: run() turns it into a red badge with the reason on
  // hover. A sweep that collected 80 models and failed to hand them over is a
  // failure, and the old version reported it as a success.
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${(await res.text()).slice(0, 120)}`);
}

/**
 * A line in the shop's database saying the extension is alive and how its
 * last attempt went -- row 2 of collected_models, beside the sweep in row 1.
 *
 * The admin tab reads it. Without it "no new models" had three causes that
 * looked the same from the site: Chrome was closed, the extension ran and
 * failed (signed out, a Cloudflare page, a network error), or it ran and
 * found nothing new. Every attempt writes one of those, success or not.
 * Never throws: a heartbeat that fails must not turn into a failed sweep.
 */
async function heartbeat(state, extra = {}) {
  try {
    await fetch(`${SB}/rest/v1/collected_models?on_conflict=id`, {
      method: "POST",
      headers: await sbHeaders(),
      body: JSON.stringify({
        id: 2,
        read_at: new Date().toISOString(),
        doc: { kind: "heartbeat", state, at: new Date().toISOString(), version: chrome.runtime.getManifest().version, ...extra },
      }),
    });
  } catch { /* the badge still says it */ }
}

/**
 * How long a "running" flag is believed.
 *
 * Chrome stops an extension's service worker when it has been idle a while,
 * and a sweep that opens tabs and waits on MakerWorld is exactly the kind of
 * work that gets cut off. When that happened, the `finally` below never ran,
 * `running` stayed true in storage, and every later call -- the hourly alarm
 * AND a click on the icon -- returned at the first line, silently, forever.
 * A sweep takes a few minutes; twenty means it is not one any more.
 */
const STALE_MS = 20 * 60 * 1000;

async function run(force = false) {
  const { lastRun = 0, running = false, runningSince = 0 } = await chrome.storage.local.get(["lastRun", "running", "runningSince"]);
  if (running && Date.now() - runningSince < STALE_MS) return;
  if (!force && Date.now() - lastRun < EVERY_MS) {
    await heartbeat("idle", { lastRun: lastRun ? new Date(lastRun).toISOString() : null });
    return;
  }

  await chrome.storage.local.set({ running: true, runningSince: Date.now() });
  await chrome.action.setBadgeText({ text: "..." });
  try {
    const doc = await sweep();
    if (!doc) {
      // Nothing found is not the same as nothing there: almost always it means
      // he is signed out. Say which, rather than leaving a silent green tick.
      await chrome.action.setBadgeText({ text: "?" });
      await chrome.action.setBadgeBackgroundColor({ color: "#b8860b" });
      await chrome.action.setTitle({ title: "לא נמצאו אוספים — כנראה לא מחובר למייקרוורלד" });
      await heartbeat("signed-out");
      return;
    }
    await save(doc);
    await chrome.storage.local.set({ lastRun: Date.now(), lastCount: doc.ids.length });
    await chrome.action.setBadgeText({ text: String(doc.ids.length) });
    await chrome.action.setBadgeBackgroundColor({ color: "#089a47" });
    await chrome.action.setTitle({ title: `${doc.ids.length} מודלים נאספו · ${new Date().toLocaleString("he-IL")}` });
    await heartbeat("swept", { count: doc.ids.length });
  } catch (e) {
    await chrome.action.setBadgeText({ text: "!" });
    await chrome.action.setBadgeBackgroundColor({ color: "#b03030" });
    await chrome.action.setTitle({ title: `שגיאה: ${e.message}` });
    await heartbeat("error", { error: String(e.message).slice(0, 200) });
  } finally {
    await chrome.storage.local.set({ running: false, runningSince: 0 });
  }
}

// Clicking the icon collects now, whatever the clock says. The alarm is the
// unattended path; this is the one for "I just saved something and I want it".
chrome.action.onClicked.addListener(() => run(true));

chrome.alarms.create("sweep", { periodInMinutes: 60 });
chrome.alarms.onAlarm.addListener(() => run(false));

// A visit to MakerWorld is the best moment to go: he is signed in, and the
// extra tabs open while he is already looking at the site rather than in the
// middle of something else. The throttle keeps it to once a day.
chrome.tabs.onUpdated.addListener((_id, info, tab) => {
  if (info.status === "complete" && tab.url?.startsWith(ORIGIN)) run(false);
});
