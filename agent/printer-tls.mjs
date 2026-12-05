/**
 * Trust on first use for the printer's TLS certificate.
 *
 * A Bambu printer presents a self-signed certificate on every TLS port (MQTT
 * 8883, camera 6000, FTPS 990). No certificate authority vouches for it, so a
 * normal CA check would refuse the real printer. Switching the check off
 * entirely, which is what this agent used to do, means anyone on the LAN who
 * answers in the printer's place receives the access code.
 *
 * The middle ground: the first time a port answers, its certificate's SHA-256
 * fingerprint is written to .printer-cert.json beside the agent. Every later
 * connection must present the same certificate, or the access code is not
 * sent at all and a clear line says why.
 *
 * A printer that is replaced, factory reset or given a new certificate by a
 * firmware update will be refused too. The fix is the one the log line names:
 * delete .printer-cert.json and start again, which records the new one.
 */
import fs from "node:fs";
import path from "node:path";
import tls from "node:tls";
import { Duplex } from "node:stream";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PIN_FILE = path.join(HERE, ".printer-cert.json");

function readPins() {
  try {
    const v = JSON.parse(fs.readFileSync(PIN_FILE, "utf8"));
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}

function writePins(pins) {
  fs.writeFileSync(PIN_FILE, JSON.stringify(pins, null, 2) + "\n", { encoding: "utf8", mode: 0o600 });
  try { fs.chmodSync(PIN_FILE, 0o600); } catch { /* Windows: no POSIX modes */ }
}

export class PinError extends Error {}

/**
 * Check a connected TLS socket against the pin for host:port.
 * Returns null when it may be trusted, or a PinError saying why not.
 *
 * A resumed TLS session is accepted as is: only the server that holds the
 * session the control connection already verified can resume it. The FTPS
 * data channel depends on this.
 */
export function verifyPrinterCert(sock, host, port, log = console.log) {
  if (sock.isSessionReused?.()) return null;
  const fp = sock.getPeerCertificate?.()?.fingerprint256;
  if (!fp) return new PinError(`the printer at ${host}:${port} presented no certificate - not sending the access code`);
  const key = `${host}:${port}`;
  const pins = readPins();
  const known = pins[key]?.sha256;
  if (!known) {
    pins[key] = { sha256: fp, first: new Date().toISOString() };
    try {
      writePins(pins);
      log(`printer certificate for ${key} recorded on first use (${fp.slice(0, 23)}...)`);
    } catch (e) {
      log(`printer certificate for ${key} could not be saved (${e.message}) - it will be learned again next time`);
    }
    return null;
  }
  if (known === fp) return null;
  const err = new PinError(
    `the printer at ${key} presented a DIFFERENT TLS certificate than the one recorded on first use ` +
    `(expected ${known.slice(0, 23)}..., got ${fp.slice(0, 23)}...). Not sending the access code. ` +
    `If the printer was really replaced, reset or updated, delete ${PIN_FILE} and restart.`,
  );
  // Said here, not left to the caller: mqtt.js swallows stream errors it does
  // not recognise, and the camera loop treats any failure as "no frame". Once
  // a minute per port, so a reconnect loop does not bury the log.
  if (Date.now() - (lastSaid.get(key) ?? 0) > 60_000) {
    lastSaid.set(key, Date.now());
    log(err.message);
  }
  return err;
}
const lastSaid = new Map();

/**
 * tls.connect to the printer, verified against the pin before `onReady` runs.
 * Nothing may be written to the socket before `onReady`.
 */
export function connectPinned({ host, port, timeout, log, ...opts }, onReady) {
  const sock = tls.connect({ ...opts, host, port, rejectUnauthorized: false, timeout }, () => {
    const err = verifyPrinterCert(sock, host, port, log);
    if (err) { sock.destroy(err); return; }
    onReady(sock);
  });
  return sock;
}

/**
 * A stream for mqtt.js that holds every write back until the printer's
 * certificate has been checked. mqtt.js writes its CONNECT packet (which
 * carries the access code as the password) the moment the stream exists, so
 * the gate has to sit in front of the socket rather than in a callback.
 */
class GatedStream extends Duplex {
  constructor(sock) {
    super();
    this.sock = sock;
    this.open = false;
    this.held = null;
    sock.on("data", (d) => { if (!this.push(d)) sock.pause(); });
    sock.on("end", () => this.push(null));
    sock.on("error", (e) => this.destroy(e));
    sock.on("close", () => { if (!this.destroyed) this.destroy(); });
  }

  release() {
    this.open = true;
    const h = this.held;
    this.held = null;
    if (h) this.sock.write(h.chunk, h.enc, h.cb);
  }

  _read() { this.sock.resume(); }

  _write(chunk, enc, cb) {
    if (this.open) this.sock.write(chunk, enc, cb);
    else this.held = { chunk, enc, cb };
  }

  _final(cb) { this.sock.end(); cb(); }

  _destroy(err, cb) {
    if (this.held) { const { cb: heldCb } = this.held; this.held = null; heldCb(err || new Error("the connection ended before the certificate was checked")); }
    this.sock.destroy();
    cb(err);
  }
}

/**
 * An mqtt.js client to the printer with the certificate pinned.
 * `options` are the usual mqtt options (username, password, reconnectPeriod…).
 */
export function connectPrinterMqtt(mqtt, host, options, log = console.log) {
  const port = 8883;
  const builder = () => {
    const sock = tls.connect({ host, port, rejectUnauthorized: false });
    const gate = new GatedStream(sock);
    sock.once("secureConnect", () => {
      const err = verifyPrinterCert(sock, host, port, log);
      if (err) gate.destroy(err);
      else gate.release();
    });
    return gate;
  };
  return new mqtt.MqttClient(builder, { protocol: "mqtts", host, port, ...options });
}
