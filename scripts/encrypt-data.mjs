#!/usr/bin/env node
/* Encrypt a local plaintext JSON file into data.enc.json.
   Checks the password by decrypting payload.enc.json the same way the page does.
   Run from the repo root: DEE_DASH_PASSWORD=... node scripts/encrypt-data.mjs <plaintext.json> */
import { webcrypto } from "node:crypto";
import { readFile, writeFile, rename, unlink } from "node:fs/promises";

const crypto = webcrypto;
const b2u = b => Uint8Array.from(Buffer.from(b, "base64"));
const u2b = u => Buffer.from(u).toString("base64");
const hex = u => [...u].map(x => x.toString(16).padStart(2, "0")).join("");
const unhex = h => Uint8Array.from(h.match(/../g), x => parseInt(x, 16));

async function deriveHex(pw, p) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: b2u(p.salt), iterations: p.iter }, base, 256);
  return hex(new Uint8Array(bits));
}
async function decrypt(keyHex, p) {
  const k = await crypto.subtle.importKey("raw", unhex(keyHex), "AES-GCM", false, ["decrypt"]);
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b2u(p.iv) }, k, b2u(p.ct));
  return JSON.parse(new TextDecoder().decode(pt));
}
function fail(msg) {
  console.error(msg);
  process.exit(1);
}

const pw = process.env.DEE_DASH_PASSWORD;
const input = process.argv[2];
if (!input) fail("usage: DEE_DASH_PASSWORD=... node scripts/encrypt-data.mjs <plaintext.json>");
if (pw == null || pw === "") fail("missing DEE_DASH_PASSWORD");

let plain;
try {
  plain = await readFile(input);
  JSON.parse(plain.toString("utf8"));
} catch {
  fail("invalid json");
}

let payload;
try {
  payload = JSON.parse(await readFile("payload.enc.json", "utf8"));
} catch {
  fail("could not read payload.enc.json");
}

let keyHex;
try {
  keyHex = await deriveHex(pw, payload);
  await decrypt(keyHex, payload);
} catch {
  fail("wrong password");
}

const iv = crypto.getRandomValues(new Uint8Array(12));
const key = await crypto.subtle.importKey("raw", unhex(keyHex), "AES-GCM", false, ["encrypt"]);
const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plain);
const body = JSON.stringify({
  v: payload.v ?? 1,
  kdf: payload.kdf || "PBKDF2-SHA256",
  iter: payload.iter,
  salt: payload.salt,
  iv: u2b(iv),
  ct: u2b(new Uint8Array(ct))
}) + "\n";

const tmp = `.data.enc.json.${process.pid}.tmp`;
try {
  await writeFile(tmp, body);
  await rename(tmp, "data.enc.json");
} catch {
  try { await unlink(tmp); } catch {}
  fail("could not write data.enc.json");
}
