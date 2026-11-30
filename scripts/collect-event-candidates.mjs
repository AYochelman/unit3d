#!/usr/bin/env node
/**
 * Fill /admin → "אישור מודלים לחגים", one queue per holiday.
 *
 *   npm run collect:event-candidates
 *
 * Kept apart from the regular queue on purpose (owner, 30.11): its own file
 * (lib/event-candidates.generated.ts), its own answers
 * (public/event-decisions.json) and its own rejections
 * (data/event-rejected.json, per holiday — a model that is wrong for Purim may
 * be right for the shop).
 *
 * The rule the owner set: each holiday gets 30 to choose from, and keeps
 * getting more until he has approved at least 20 for it. So a holiday with 20
 * approvals is left alone; any other is topped back up to 30 waiting.
 * Search words per holiday are in scripts/event-sources.json.
 */
import fs from "node:fs";
import path from "node:path";
import { ROOT, c, sleep, getJson, fetchDetails, classify, platesFrom, readableTitle, closeBrowser, isWeapon, isRealWeapon } from "./lib/makerworld.mjs";

const OUT = path.join(ROOT, "lib", "event-candidates.generated.ts");
const SOURCES = path.join(ROOT, "scripts", "event-sources.json");
const APPROVED = path.join(ROOT, "data", "event-approved.json");
const REJECTED = path.join(ROOT, "data", "event-rejected.json");
const DECISIONS = path.join(ROOT, "public", "event-decisions.json");
const CATALOGUE = path.join(ROOT, "lib", "imported.generated.ts");

const WAITING = 30;
const ENOUGH = 20;
const ONLY = process.env.EVENT ? new Set(process.env.EVENT.split(",")) : null;

const SEARCH = (keyword, sort, offset) =>
  `https://makerworld.com/api/v1/search-service/select/design2?orderBy=${sort}&designType=0&keyword=${encodeURIComponent(keyword)}&limit=20&offset=${offset}`;

const BRAND =
  /(kaws|bearbrick|smiski|hello kitty|spider[- ]?man|marvel|batman|superman|disney|pokemon|pikachu|mario|zelda|nintendo|star wars|mandalorian|jujutsu|demon slayer|one piece|naruto|dragon ball|warhammer|lego|ferrari|nike|adidas|panda by bambu)/i;

const log = (...a) => console.log(...a);

/**
 * Never offered for a holiday: brands and characters the shop cannot sell,
 * politics, and ammunition. The regular queue only warns about brands; here
 * the owner asked for models to approve, so these are not worth his time.
 */
const DROP = new RegExp(
  [BRAND.source.slice(1, -1),
   "iron ?man|spidey|miles morales|avengers|darth vader|majora|chupa chups|fortnite|minecraft|sonic|hogwarts|harry potter|grogu|stitch|bluey|cubone|squid game|labubu",
   "netanyahu|trump|biden|putin|palestin|kufiy|saudi|hamas|hezbollah",
   "artillery|ammo|ammunition|bullet|grenade|155mm|shell casing"].join("|"),
  "i",
);

/**
 * Does this model actually belong to the holiday? MakerWorld's search is
 * loose — "purim" brought back statues of Shiva, "victory day" a Fortnite
 * crown — so a model is kept only when one of the holiday's own words appears,
 * as a whole phrase, in its title or tags.
 */
const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const matcher = (words) => new RegExp(`(^|[^a-z])(${words.map(esc).join("|")})([^a-z]|$)`, "i");
const read = (f, fallback) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return fallback; } };

/** The queue as it stands, so answered models drop out and the rest stay. */
function currentQueue() {
  if (!fs.existsSync(OUT)) return {};
  const m = fs.readFileSync(OUT, "utf8").match(/export const EVENT_CANDIDATES[^=]*=\s*([\s\S]*);\s*$/);
  try { return m ? JSON.parse(m[1]) : {}; } catch { return {}; }
}

async function main() {
  const sources = read(SOURCES, {});
  const approved = read(APPROVED, {});          // { event: ["123", …] }
  const rejected = read(REJECTED, {});          // { event: ["123", …] }
  const pending = read(DECISIONS, { decisions: [] }).decisions ?? [];
  const inShop = new Set([...fs.readFileSync(CATALOGUE, "utf8").matchAll(/"id": "mw-(\d+)"/g)].map((m) => m[1]));
  const queue = currentQueue();
  const out = {};
  // One holiday per model: offered to the first holiday that finds it.
  const offered = new Set();

  for (const [event, words] of Object.entries(sources)) {
    if (event.startsWith("_")) continue;
    const ok = new Set((approved[event] ?? []).map(String));
    const no = new Set((rejected[event] ?? []).map(String));
    const answered = new Set(pending.filter((d) => d.event === event).map((d) => String(d.id)));
    // What is still waiting from last time, minus anything answered since.
    const fits = matcher(words);
    const keep = (queue[event] ?? []).filter(
      (r) => !ok.has(r.id) && !no.has(r.id) && !answered.has(r.id) && !inShop.has(r.id) && !offered.has(r.id)
        && fits.test(`${r.title} ${r.tags}`) && !DROP.test(`${r.title} ${r.tags}`),
    );
    for (const r of keep) offered.add(r.id);
    out[event] = keep;
    if (ONLY && !ONLY.has(event)) continue;
    if (ok.size >= ENOUGH) { log(c.d(`  ${event}: ${ok.size} אושרו — מספיק`)); continue; }
    const need = WAITING - keep.length;
    if (need <= 0) { log(c.d(`  ${event}: ${keep.length} כבר ממתינים`)); continue; }

    const taken = new Set([...keep.map((r) => r.id), ...ok, ...no, ...answered, ...inShop, ...offered]);
    const ids = [];
    search: for (const w of words) {
      for (const sort of ["downloadCount", "likeCount"]) {
        for (const offset of [0, 20]) {
          const res = await getJson(SEARCH(w, sort, offset));
          const hits = res.ok ? res.body.hits ?? [] : [];
          for (const h of hits) {
            const id = String(h.id);
            if (taken.has(id)) continue;
            taken.add(id);
            ids.push([id, w]);
          }
          await sleep(200);
          if (ids.length >= need * 4) break search;
        }
      }
    }

    let added = 0;
    for (const [id, word] of ids) {
      if (added >= need) break;
      const d = await fetchDetails(id);
      await sleep(150);
      if (!d) continue;
      const title = readableTitle((d.title || "").trim(), d.slug);
      const text = `${title} ${d.tags.join(" ")}`;
      if (isRealWeapon(text) || DROP.test(text) || !fits.test(text) || offered.has(id)) continue;
      // An NC licence can never be sold; not worth the owner's time here.
      if (/(^|-)NC(-|$)/i.test(d.license)) continue;
      const p = platesFrom(d.instances, d.defaultInstanceId);
      const grams = Math.max(1, p?.base.g ?? d.grams ?? 40);
      const hours = Math.max(0.2, p?.base.h ?? (d.seconds ? d.seconds / 3600 : 2));
      const warnings = [];
      if (BRAND.test(text)) warnings.push("מותג");
      if (isWeapon(text)) warnings.push("נשק");
      if (/exclusive/i.test(d.license)) warnings.push("רישיון בלעדי");
      if (grams > 250) warnings.push("הדפסה ארוכה");
      out[event].push({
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
        via: `search: ${word}`,
        tags: d.tags.join(" · "),
      });
      offered.add(id);
      added++;
    }
    log(`  ${c.g(event)}: ${keep.length} ממתינים + ${added} חדשים · ${ok.size}/${ENOUGH} אושרו`);
  }

  fs.writeFileSync(
    OUT,
    `// Auto-generated by scripts/collect-event-candidates.mjs — DO NOT EDIT BY HAND.\n` +
      `//\n// Holiday models waiting in /admin → "אישור מודלים לחגים", per holiday.\n` +
      `// Separate from the regular queue (lib/candidates.generated.ts).\n` +
      `// Collected: ${new Date().toISOString()}\n\n` +
      `import type { Candidate } from "./candidates";\n\n` +
      `export const EVENT_CANDIDATES: Record<string, Candidate[]> = ${JSON.stringify(out, null, 2)};\n`,
    "utf8",
  );
  log(c.g(`\n  נכתב lib/event-candidates.generated.ts\n`));
}

main()
  .catch((e) => { console.error(c.r(`\n  שגיאה: ${e.message}\n`)); process.exitCode = 1; })
  .finally(closeBrowser);
