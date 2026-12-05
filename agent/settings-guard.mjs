/**
 * Everything the agent reads from shop_settings is untrusted input.
 *
 * Those rows are written from /admin, but the database lets more than the
 * owner write them, and the agent acts on them with its own rights: it hands
 * them to ffmpeg, saves them into config.json, and puts them on the owner's
 * YouTube channel. So each value is checked against the narrowest shape the
 * real setting can have, and anything else is refused with a log line.
 */
import dns from "node:dns";
import net from "node:net";

/** YouTube stream keys look like xxxx-xxxx-xxxx-xxxx-xxxx. */
export const STREAM_KEY_RE = /^[A-Za-z0-9_-]{4,64}$/;
export const validStreamKey = (s) => typeof s === "string" && STREAM_KEY_RE.test(s);

/** The LAN access code on a Bambu printer's screen: 8 letters or digits. */
export const validAccessCode = (s) => typeof s === "string" && /^[A-Za-z0-9]{8}$/.test(s);

export const validClientId = (s) => typeof s === "string" && /^[0-9]{3,32}-[A-Za-z0-9_]{8,64}\.apps\.googleusercontent\.com$/.test(s);
export const validClientSecret = (s) => typeof s === "string" && /^[A-Za-z0-9_-]{10,128}$/.test(s);

export const TITLE_TEMPLATE_MAX = 150;
export const DESCRIPTION_TEMPLATE_MAX = 4000;

/**
 * Control characters out (newlines kept where `multiline`), length capped.
 * Returns "" for anything that is not a string.
 */
export function cleanTemplate(s, max, multiline) {
  if (typeof s !== "string") return "";
  const kept = multiline
    ? s.replace(/\r\n?/g, "\n").replace(/\t/g, " ").replace(/[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u2028\u2029]/g, "")
    : s.replace(/[\u0000-\u001F\u007F-\u009F\u2028\u2029]/g, " ");
  return kept.replace(/[<>]/g, "").slice(0, max).trim();
}

/**
 * A value is safe in an ffmpeg tee slave filename only without the
 * characters the tee muxer gives meaning to.
 */
export const teeSafe = (s) => typeof s === "string" && !/[|[\]\\'\s]/.test(s);

// ─── Live targets (Instagram / TikTok RTMP ingest) ───────────────────────────
const BLOCKED = new net.BlockList();
for (const [a, p] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
  ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24],
  ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24],
  ["224.0.0.0", 4], ["240.0.0.0", 4],
]) BLOCKED.addSubnet(a, p, "ipv4");
for (const [a, p] of [
  ["::", 128], ["::1", 128], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8],
  ["2001:db8::", 32], ["64:ff9b::", 96], ["100::", 64],
]) BLOCKED.addSubnet(a, p, "ipv6");

/** True for loopback, private, link-local, CGNAT, multicast and other non-public addresses. */
export function isPrivateAddress(ip) {
  const fam = net.isIP(ip);
  if (!fam) return true;
  if (fam === 6) {
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
    if (mapped) return BLOCKED.check(mapped[1], "ipv4");
    return BLOCKED.check(ip, "ipv6");
  }
  return BLOCKED.check(ip, "ipv4");
}

const ALLOWED_PORTS = new Set(["", "1935", "443"]);
// Instagram keys carry a query string (…?s_bl=1&s_psm=1&a=…), so this is wider
// than the YouTube rule — but still no spaces, quotes, pipes or brackets.
const SOCIAL_KEY_RE = /^[A-Za-z0-9_\-?&=.%~]{1,512}$/;

/**
 * Check one live target and build the URL ffmpeg will push to.
 * Returns { url } or { error }. Resolves the host name, and refuses it when
 * any address it resolves to is not public.
 */
export async function checkLiveTarget(t) {
  const rawUrl = String(t?.url ?? "").trim();
  const key = String(t?.key ?? "").trim();
  if (!rawUrl || rawUrl.length > 300 || /[\s\u0000-\u001F\u007F|'"\\[\]]/.test(rawUrl)) return { error: "malformed url" };
  if (key && !SOCIAL_KEY_RE.test(key)) return { error: "malformed key" };
  let u;
  try { u = new URL(rawUrl); } catch { return { error: "malformed url" }; }
  if (u.protocol !== "rtmp:" && u.protocol !== "rtmps:") return { error: "only rtmp:// or rtmps:// is allowed" };
  if (u.username || u.password) return { error: "credentials in the url are not allowed" };
  if (!ALLOWED_PORTS.has(u.port)) return { error: `port ${u.port} is not allowed (1935 or 443 only)` };
  const hostname = u.hostname.replace(/^\[|\]$/g, "");
  if (!hostname) return { error: "no host" };
  if (net.isIP(hostname)) {
    if (isPrivateAddress(hostname)) return { error: "a private or local address is not allowed" };
  } else {
    if (!/^[A-Za-z0-9.-]{1,253}$/.test(hostname) || !hostname.includes(".") || /(^|\.)localhost$/i.test(hostname)) {
      return { error: "not a public host name" };
    }
    let addrs;
    try { addrs = await dns.promises.lookup(hostname, { all: true, verbatim: true }); } catch { return { error: "the host name does not resolve" }; }
    if (!addrs.length || addrs.some((a) => isPrivateAddress(a.address))) {
      return { error: "the host name resolves to a private or local address" };
    }
  }
  const base = rawUrl;
  const url = !key ? base : base.endsWith("/") ? base + key : `${base}/${key}`;
  return { url };
}

/**
 * What may be said about a social stream in a row other users can read:
 * a category, never ffmpeg's own text (which names hosts and ports).
 */
export function socialReason(text) {
  const s = String(text || "");
  if (/refused|timed out|timeout|unreachable|No route|resolve|Connection/i.test(s)) return "connection failed";
  if (/handshake|401|403|denied|Unauthorized|rejected/i.test(s)) return "rejected by the server";
  return "error (see the agent log)";
}
