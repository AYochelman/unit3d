#!/usr/bin/env node
/**
 * Queue the ten most popular new models on MakerWorld for approval.
 *
 * The owner's rule (7.12): the queue is what he saves (collections, likes and
 * links he sends: sync-collections / ingest-collected / add-candidates, kept
 * as they are) plus the TOP 10 most downloaded models published this week. If
 * he already answered the queue this week, the ten are from the last day
 * instead, so a daily run brings ten fresh ones rather than the same week.
 * It used to add up to 140 a week, which buried what he saved.
 *
 *   npm run collect:candidates
 *
 * Nothing this finds reaches the shop. It writes lib/candidates.generated.ts,
 * which fills /admin → "מודלים לאישור"; the owner approves each one onto a
 * shelf or rejects it, and only then does scripts/apply-approvals.mjs turn the
 * approved ones into catalogue rows.
 *
 * That order matters. A trending sweep returns a hundred models a week, most of
 * them things this shop would never print, and a pipeline that imports them
 * automatically is a pipeline that fills the shop with someone else's taste.
 *
 * Weapons and non-commercial licences are dropped here rather than shown: they
 * could never be sold anyway, so putting them in front of the owner is just
 * work. Everything else arrives with its licence, its numbers and a warning
 * where one is deserved.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT, c, sleep, getJson, fetchDetails, classify, platesFrom, readableTitle, closeBrowser, isWeapon, isRealWeapon } from "./lib/makerworld.mjs";
import { withoutRejected } from "./lib/answered.mjs";

const OUT = path.join(ROOT, "lib", "candidates.generated.ts");
const CATALOGUE = path.join(ROOT, "lib", "imported.generated.ts");
const DECISIONS = path.join(ROOT, "public", "model-decisions.json");

const SEARCH = (sort, offset) =>
  `https://makerworld.com/api/v1/search-service/select/design2?orderBy=${sort}&designType=0&keyword=&limit=20&offset=${offset}`;

// Senses of "popular", plus what is simply NEW.
//
// Popularity alone is a closed loop: the same few hundred models are popular
// week after week, so once they have all been ruled on the sweep returns
// plenty and offers nothing, for ever. The queue looked broken when it was
// only finished. Models published this week are the one source that cannot
// run out. An orderBy this site does not accept simply contributes nothing —
// the per-sort line below says which ones actually brought anything back.
// Only "trending": the API answers any orderBy it does not know (new,
// createTime, latest...) with the trending list too (checked 7.12), and the
// all-time sorts are filtered out by the window anyway.
const SORTS = ["trending"];
const PAGES = [0, 20, 40, 60, 80, 100, 120, 140, 160, 180];
const TOP = Number(process.env.CANDIDATE_LIMIT || 10);
const STATUS = path.join(ROOT, "public", "sync-status.json");
const DAY = 24 * 3600 * 1000;
// Queue entries the owner brought himself. They stay; only the popular ten are replaced.
const SAVED_VIA = new Set(["collection", "like", "נשלח על ידך"]);

/** A week, or a day when he already answered the queue this week. */
export function windowMs(appliedAt, now = Date.now()) {
  const t = appliedAt ? Date.parse(appliedAt) : NaN;
  return Number.isFinite(t) && now - t < 7 * DAY ? DAY : 7 * DAY;
}

/** The TOP most downloaded hits created inside the window, best first. */
/**
 * The week: most downloaded among models published in the last 7 days.
 * The day: the top of MakerWorld's trending list as it stands today (hits keep
 * its order). Few models are a day old, so "the day's ten" is today's ranking.
 */
export function topNew(hits, windowLength, handled, n = TOP, now = Date.now()) {
  const open = hits.filter((h) => !handled.has(String(h.id)));
  if (windowLength <= DAY) return open.slice(0, n);
  return open
    .filter((h) => now - Date.parse(h.createTime) <= windowLength)
    .sort((a, b) => (b.downloadCount ?? 0) - (a.downloadCount ?? 0) || (b.likeCount ?? 0) - (a.likeCount ?? 0))
    .slice(0, n);
}

const BRAND =
  /(kaws|bearbrick|smiski|hello kitty|spider[- ]?man|marvel|batman|superman|disney|pokemon|pikachu|mario|zelda|nintendo|star wars|mandalorian|jujutsu|demon slayer|one piece|naruto|dragon ball|warhammer|lego|ferrari|nike|adidas|panda by bambu)/i;

const log = (...a) => console.log(...a);

/** Ids the shop already has, plus everything already ruled on. */
function alreadyHandled() {
  const seen = new Set(
    [...fs.readFileSync(CATALOGUE, "utf8").matchAll(/"id": "mw-(\d+)"/g)].map((m) => m[1]),
  );
  if (fs.existsSync(DECISIONS)) {
    try {
      for (const d of JSON.parse(fs.readFileSync(DECISIONS, "utf8")).decisions ?? []) seen.add(String(d.id));
    } catch { /* a malformed file must not stop the sweep */ }
  }
  // Everything already said no to, so the queue never re-offers it.
  const rejected = path.join(ROOT, "data", "rejected-models.json");
  if (fs.existsSync(rejected)) {
    try {
      for (const id of JSON.parse(fs.readFileSync(rejected, "utf8")).rejected ?? []) seen.add(String(id));
    } catch { /* same */ }
  }
  return seen;
}

async function main() {
  const handled = alreadyHandled();
  let appliedAt;
  try { appliedAt = JSON.parse(fs.readFileSync(STATUS, "utf8"))?.decisions?.appliedAt; } catch { /* never answered */ }
  const win = windowMs(appliedAt);
  log(c.b(`\n  ${TOP} הכי פופולריים ${win === DAY ? "מהיום האחרון (כבר אישרת השבוע)" : "מהשבוע"}\n`));

  const found = new Map();
  for (const sort of SORTS) {
    const before = found.size;
    for (const offset of PAGES) {
      const res = await getJson(SEARCH(sort, offset));
      const hits = res.ok ? res.body.hits ?? [] : [];
      for (const h of hits) {
        const id = String(h.id);
        if (!found.has(id)) found.set(id, { ...h, via: sort });
      }
      await sleep(200);
    }
    // Per sort, so a name this site does not accept shows up as a zero rather
    // than as a mystery at the end.
    log(`  ${sort}: +${found.size - before} (${found.size} עד כה)`);
  }

  // Ranked first, details after: three spares cover a model that turns out to
  // be a weapon or that the API does not answer for.
  const ranked = topNew([...found.values()], win, handled, TOP + 3);
  const fresh = ranked.map((h) => [String(h.id), h.via]);
  log(c.b(`\n  ${found.size} נמצאו · ${ranked.length} חדשים בחלון\n`));
  if (!found.size) log(c.b("  מייקרוורלד לא החזיר כלום - כנראה ה-API השתנה.\n"));
  else if (!fresh.length) log(c.b("  אין מודל חדש בחלון שעוד לא טופל.\n"));

  const rows = [];
  let dropped = 0;
  for (const [id, via] of fresh) {
    const d = await fetchDetails(id);
    await sleep(150);
    if (!d) continue;

    const title = readableTitle((d.title || "").trim(), d.slug);
    const text = `${title} ${d.tags.join(" ")}`;
    // Only a real weapon is withheld. A prop and an NC licence both reach the
    // queue carrying a warning, because both are the owner's decision.
    if (isRealWeapon(text)) { dropped++; continue; }

    const p = platesFrom(d.instances, d.defaultInstanceId);
    const grams = Math.max(1, p?.base.g ?? d.grams ?? 40);
    const hours = Math.max(0.2, p?.base.h ?? (d.seconds ? d.seconds / 3600 : 2));
    const warnings = [];
    if (BRAND.test(text)) warnings.push("מותג");
    if (isWeapon(text)) warnings.push("נשק");
    if (/(^|-)NC(-|$)/i.test(d.license)) warnings.push("רישיון NC — לא למכירה");
    if (/exclusive/i.test(d.license)) warnings.push("רישיון בלעדי");
    if (grams > 250) warnings.push("הדפסה ארוכה");

    rows.push({
      id,
      title,
      slug: d.slug,
      license: d.license,
      creator: d.creator,
      image: d.cover ? `${d.cover}?x-oss-process=image/resize,w_400/format,webp` : "",
      downloads: d.downloads,
      likes: d.likes,
      grams,
      hours: Math.round(hours * 100) / 100,
      colors: Math.max(1, p?.base.mc ?? d.colors ?? 1),
      suggested: classify(title, d.tags, d.cats),
      warnings,
      via,
      tags: d.tags.join(" · "),
    });
  }

  rows.splice(TOP);
  rows.sort((a, b) => b.downloads - a.downloads);

  // What he saved stays in the queue; the popular ten from the last run go.
  let saved = [];
  try {
    const m = fs.readFileSync(OUT, "utf8").match(/export const CANDIDATES: Candidate\[\] = (\[[\s\S]*\]);/);
    if (m) saved = JSON.parse(m[1]).filter((r) => SAVED_VIA.has(r.via) && !handled.has(String(r.id)));
  } catch { /* an unreadable queue is an empty one */ }
  const ids = new Set(saved.map((r) => String(r.id)));
  const queue = [...saved, ...rows.filter((r) => !ids.has(String(r.id)))];
  const byShelf = rows.reduce((a, r) => ((a[r.suggested] = (a[r.suggested] ?? 0) + 1), a), {});
  log(`  ${c.g(`${saved.length} ששמרת + ${rows.length} פופולריים ממתינים לאישור`)}${dropped ? c.y(`, ${dropped} נופו (נשק / NC)`) : ""}`);
  for (const [k, v] of Object.entries(byShelf)) log(c.d(`    ${k.padEnd(9)} ${v}`));

  fs.writeFileSync(
    OUT,
    `// Auto-generated by scripts/collect-candidates.mjs — DO NOT EDIT BY HAND.\n` +
      `//\n// Models waiting for approval in /admin → "מודלים לאישור". Nothing here is\n` +
      `// on the shop; the owner decides, one by one, in that tab.\n` +
      `// Items: ${queue.length}\n// Collected: ${new Date().toISOString()}\n\n` +
      `import type { Candidate } from "./candidates";\n\n` +
      `export const CANDIDATES: Candidate[] = ${JSON.stringify(withoutRejected(queue), null, 2)};\n`,
    "utf8",
  );
  log(c.g(`\n  נכתב lib/candidates.generated.ts\n`));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main()
  .catch((e) => {
    console.error(c.r(`\n  שגיאה: ${e.message}\n`));
    process.exitCode = 1;
  })
  // Reading the API may have opened a browser; node stays alive while one is.
  .finally(closeBrowser);
