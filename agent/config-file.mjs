/**
 * config.json holds the Supabase service key, the printer access code and the
 * other secrets, so it is written readable by its owner only (0600). On
 * Windows there are no POSIX modes; chmod is a harmless no-op there.
 */
import fs from "node:fs";

/** Write a config object to `file`, owner-only. */
export function writeConfigFile(file, obj) {
  fs.writeFileSync(file, JSON.stringify(obj, null, 2) + "\n", { encoding: "utf8", mode: 0o600 });
  // `mode` applies only when the file is created; an existing one keeps its
  // old mode unless it is changed explicitly.
  tightenConfigFile(file);
}

/** Make an existing config file owner-only, where the platform supports it. */
export function tightenConfigFile(file) {
  if (process.platform === "win32") return;
  try {
    const st = fs.statSync(file);
    if ((st.mode & 0o077) !== 0) fs.chmodSync(file, 0o600);
  } catch { /* missing or not ours: nothing to tighten */ }
}
