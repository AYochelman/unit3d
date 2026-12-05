#!/usr/bin/env node
/**
 * Snapshot every print profile of every imported model, so the version that
 * gets priced can be chosen by looking, not guessed by platesFrom.
 *
 *   node scripts/dump-profiles.mjs [out.json] [id ...]
 *
 * Writes one record per model: the design cover and, per profile, its name,
 * weight, time, colour count, AMS flag, plate count and the profile's photo.
 * Resumable: models already in the output file are skipped.
 */
import fs from "node:fs";
import path from "node:path";
import { ROOT, sleep, fetchDetails } from "./lib/makerworld.mjs";

const OUT = process.argv[2] ?? path.join(ROOT, "data", "mw-profiles.json");
const only = process.argv.slice(3);
const src = fs.readFileSync(path.join(ROOT, "lib", "imported.generated.ts"), "utf8");
const ids = only.length ? only : [...new Set([...src.matchAll(/"id": "mw-(\d+)"/g)].map((m) => m[1]))];
const done = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {};

const pic = (u) => String(u || "").split("?")[0];
let n = 0;
for (const id of ids) {
  if (done[id]) continue;
  const d = await fetchDetails(id);
  await sleep(150);
  if (!d) { done[id] = { error: true }; continue; }
  done[id] = {
    title: d.title,
    cover: d.cover,
    def: d.defaultInstanceId,
    profiles: d.instances.map((x) => {
      const plates = x?.extention?.modelInfo?.plates ?? [];
      return {
        id: x.id,
        name: x.title || x.name || "",
        g: x.weight || 0,
        h: Math.round(((x.prediction || 0) / 3600) * 100) / 100,
        colors: x.materialColorCnt || x.materialCnt || 1,
        ams: !!x.needAms,
        dl: x.downloadCount || 0,
        plates: plates.length,
        plateG: plates.map((p) => Math.round(p.weight || 0)),
        filament: [...new Set(plates.flatMap((p) => (p.filaments ?? []).map((f) => f.type)))].join("/"),
        hexes: [...new Set((x.instanceFilaments ?? []).map((f) => String(f.color || "").slice(0, 7)))],
        cover: pic(x.cover),
        isCover: pic(x.cover) === d.cover,
        plateThumbs: plates.map((p) => pic(p.thumbnail?.url)),
        objects: plates.reduce((n, p) => n + (p.objects?.length || 0), 0),
        infill: x?.extention?.modelInfo?.projectSettings?.sparseInfillDensity || "",
      };
    }),
  };
  if (++n % 20 === 0) { fs.writeFileSync(OUT, JSON.stringify(done)); console.log(`${n}/${ids.length}`); }
}
fs.writeFileSync(OUT, JSON.stringify(done));
console.log(`done ${Object.keys(done).length}`);
process.exit(0);
