#!/usr/bin/env node
/**
 * Turn the owner's answers into catalogue rows.
 *
 *   npm run apply:approvals
 *
 * /admin → "מודלים לאישור" writes public/model-decisions.json straight to the
 * repository. This reads it: every "approved" becomes a real product on the
 * shelf he chose, every "rejected" is remembered so the next sweep does not
 * offer it again, and both leave the waiting list.
 *
 * It re-reads each model from the API rather than trusting the queued figures,
 * because a candidate may have sat there for a week and the designer may have
 * re-sliced it since.
 */
import fs from "node:fs";
import { patchStatus } from "./lib/sync-status.mjs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  ROOT, c, sleep, fetchDetails, holdsFor, platesFrom, readableTitle,
  fmtSize, ESTIMATE, HUE, ART, HE_DESC,
} from "./lib/makerworld.mjs";

const OUT = path.join(ROOT, "lib", "imported.generated.ts");
const RAW = path.join(ROOT, "data", "makerworld-raw.json");
const DECISIONS = path.join(ROOT, "public", "model-decisions.json");
const HE_OVERRIDES = path.join(ROOT, "lib", "he-names.overrides.ts");
const SEEN = path.join(ROOT, "data", "rejected-models.json");

const log = (...a) => console.log(...a);

const REQUEUED_FILE = path.join(ROOT, "lib", "requeued.ts");

/**
 * A shop product sent back for a new shelf (lib/requeued.ts) and approved:
 * set its shelf on the existing row and drop it from the requeue list. A
 * rejected one simply stays listed there, which keeps it off the shop.
 */
export function restoreRequeued(approved) {
  if (!approved.length || !fs.existsSync(REQUEUED_FILE)) return;
  let req = fs.readFileSync(REQUEUED_FILE, "utf8");
  let gen = fs.readFileSync(OUT, "utf8");
  for (const d of approved) {
    const id = `mw-${d.id}`;
    const line = new RegExp(`^\\s*"${id}":.*\\r?\\n`, "m");
    if (!line.test(req)) continue;
    req = req.replace(line, "");
    const at = gen.indexOf(`"id": "${id}"`);
    if (at < 0) continue;
    const end = gen.indexOf("\n  }", at);
    let block = gen.slice(at, end);
    if (d.shelf) block = block.replace(/"shelf": "[^"]*"/, `"shelf": "${d.shelf}"`);
    block = block.replace(/,\s*"also": \[[^\]]*\]/, "");
    const also = (d.also ?? []).filter((s) => s !== d.shelf);
    if (also.length) block = block.replace(/("shelf": "[^"]*")/, `$1,\n    "also": ${JSON.stringify(also)}`);
    gen = gen.slice(0, at) + block + gen.slice(end);
    log(c.g(`  ✓ ${id} חזר למדף ${[d.shelf, ...also].filter(Boolean).join(" + ")}`));
  }
  fs.writeFileSync(REQUEUED_FILE, req, "utf8");
  fs.writeFileSync(OUT, gen, "utf8");
}

/** Ids that were said no to, so a sweep never offers them twice. */
function loadRejected() {
  if (!fs.existsSync(SEEN)) return { version: 1, rejected: [] };
  try { return JSON.parse(fs.readFileSync(SEEN, "utf8")); } catch { return { version: 1, rejected: [] }; }
}

export function buildRow(id, d, shelf, also = []) {
  const name = readableTitle((d.title || "").trim(), d.slug);
  if (!name) return null;
  const est = ESTIMATE[shelf] ?? ESTIMATE.trendy;
  const p = platesFrom(d.instances, d.defaultInstanceId);
  const grams = Math.max(1, p?.base.g ?? d.grams ?? est.grams);
  const hours = Math.max(0.2, p?.base.h ?? (d.seconds ? d.seconds / 3600 : est.hours));
  const holds = holdsFor(`${name} ${d.tags.join(" ")} ${d.cats.join(" ")}`, d.license);

  const row = {
    id: `mw-${id}`,
    name,
    desc: HE_DESC[shelf] ?? HE_DESC.trendy,
    shelf,
    hours: Math.round(hours * 100) / 100,
    grams,
    size: fmtSize(grams),
    colors: Math.max(1, p?.base.mc ?? d.colors ?? est.colors),
    image: d.cover ? `${d.cover}?x-oss-process=image/resize,w_400/format,webp` : undefined,
    creator: d.creator || undefined,
    sourceUrl: `https://makerworld.com/en/models/${id}${d.slug ? `-${d.slug}` : ""}`,
    license: d.license || undefined,
    downloads: d.downloads || undefined,
    hue: HUE[shelf] ?? HUE.trendy,
    art: ART[shelf] ?? ART.trendy,
    status: holds.length ? "hold" : "live",
    holds,
    licenseChecked: !!d.license,
  };
  if (also.length) row.also = also.filter((sh) => sh !== shelf);
  if (p?.ams) { row.hoursAms = p.ams.h; row.gramsAms = p.ams.g; }
  if (p?.plates) row.plates = p.plates;
  return row;
}

export function append(rows) {
  let s = fs.readFileSync(OUT, "utf8");
  const before = [...s.matchAll(/"id": "mw-(\d+)"/g)].length;
  const block = rows.map((r) => "  " + JSON.stringify(r, null, 2).split("\n").join("\n  ")).join(",\n");
  const end = /\r?\n\];\r?\n\r?\nexport const IMPORTED_AT/;
  // A Windows checkout has CRLF: the LF-only pattern matched nothing and the rows were silently dropped.
  if (!end.test(s)) throw new Error("lib/imported.generated.ts: end of the list not found, nothing appended");
  s = s.replace(end, ",\n" + block + "\n];\n\nexport const IMPORTED_AT");
  s = s.replace(/\/\/ Items: \d+/, `// Items: ${before + rows.length}`);
  fs.writeFileSync(OUT, s, "utf8");

  const raw = JSON.parse(fs.readFileSync(RAW, "utf8"));
  const have = new Set(raw.map((r) => String(r.id)));
  for (const r of rows) {
    const id = r.id.slice(3);
    if (!have.has(id)) raw.push({ id, slug: "", title: r.name, cover: r.image, url: r.sourceUrl });
  }
  fs.writeFileSync(RAW, JSON.stringify(raw, null, 2) + "\n", "utf8");
}

function summary(added, rejected) {
  const f = process.env.GITHUB_STEP_SUMMARY;
  if (!f) return;
  const lines = ["## החלטות שיושמו", ""];
  if (added.length) {
    lines.push("| דגם | מדף |", "| --- | --- |");
    for (const r of added) lines.push(`| [${r.name}](${r.sourceUrl}) | ${r.shelf} |`);
  } else lines.push("לא אושר אף מודל.");
  if (rejected) lines.push("", `נדחו: ${rejected}`);
  fs.appendFileSync(f, lines.join("\n") + "\n", "utf8");
}

/**
 * The Hebrew name typed next to "אשר" goes where /admin → "שמות" writes its
 * edits, so the model reaches the shelf already named in Hebrew.
 */
export function saveHebrewNames(approved) {
  const named = approved.filter((d) => typeof d.he === "string" && /[\u0590-\u05FF]/.test(d.he));
  if (!named.length) return;
  const text = fs.readFileSync(HE_OVERRIDES, "utf8");
  const names = Object.fromEntries([...text.matchAll(/^\s*("mw-\d+"):\s*(".*"),\s*$/gm)].map((m) => [JSON.parse(m[1]), JSON.parse(m[2])]));
  for (const d of named) names[`mw-${d.id}`] = d.he.trim();
  const head = text.slice(0, text.indexOf("export const HE_NAME_OVERRIDES"));
  const rows = Object.entries(names).sort(([a], [b]) => a.localeCompare(b)).map(([id, n]) => `  ${JSON.stringify(id)}: ${JSON.stringify(n)},`);
  fs.writeFileSync(HE_OVERRIDES, `${head}export const HE_NAME_OVERRIDES: Record<string, string> = {\n${rows.join("\n")}\n};\n`, "utf8");
  log(c.g(`  ${named.length} שמות בעברית נשמרו`));
}

async function main() {
  if (!fs.existsSync(DECISIONS)) { log(c.d("  אין החלטות לטפל בהן.")); return; }
  const doc = JSON.parse(fs.readFileSync(DECISIONS, "utf8"));
  const decisions = doc.decisions ?? [];
  if (!decisions.length) { log(c.d("  קובץ ההחלטות ריק.")); return; }

  const known = new Set([...fs.readFileSync(OUT, "utf8").matchAll(/"id": "mw-(\d+)"/g)].map((m) => m[1]));
  const approved = decisions.filter((d) => d.decision === "approved" && !known.has(String(d.id)));
  const rejected = decisions.filter((d) => d.decision === "rejected");
  restoreRequeued(decisions.filter((d) => d.decision === "approved" && known.has(String(d.id))));
  log(c.b(`\n  ${approved.length} לאישור · ${rejected.length} נדחו\n`));

  const rows = [];
  const unanswered = [];
  for (const d of approved) {
    const details = await fetchDetails(String(d.id));
    await sleep(200);
    if (!details) { log(c.y(`  ${d.id}: ה-API לא ענה, נשאר לפעם הבאה`)); unanswered.push(d); continue; }
    const row = buildRow(String(d.id), details, d.shelf || "trendy", d.also ?? []);
    if (row) { rows.push(row); log(c.g(`  ✓ ${row.name} → ${[row.shelf, ...(row.also ?? [])].join(" + ")}`)); }
  }

  if (rows.length) append(rows);
  saveHebrewNames(approved.filter((d) => rows.some((r) => r.id === `mw-${d.id}`)));

  // Remember the noes, so the next sweep offers something else.
  const seen = loadRejected();
  const set = new Set(seen.rejected.map(String));
  for (const d of rejected) set.add(String(d.id));
  fs.writeFileSync(SEEN, JSON.stringify({ version: 1, rejected: [...set] }, null, 2) + "\n", "utf8");

  // The queue is answered; clear it, but keep approvals the API did not answer
  // (18.12: 29 approvals were cleared on a morning MakerWorld refused, and lost).
  fs.writeFileSync(DECISIONS, JSON.stringify({ version: 1, decisions: unanswered }, null, 2) + "\n", "utf8");

  summary(rows, rejected.length);
  patchStatus("decisions", { appliedAt: new Date().toISOString(), approved: rows.length, rejected: rejected.length });
  log(c.g(`\n  נוספו ${rows.length} מודלים, נרשמו ${rejected.length} דחיות\n`));
}

// Run only when called directly: the holiday queue imports buildRow and append
// from here (scripts/apply-event-approvals.mjs) without running this.
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((e) => {
    console.error(c.r(`\n  שגיאה: ${e.message}\n`));
    process.exitCode = 1;
  });
}
