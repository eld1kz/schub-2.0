// Checks that a link someone submitted opens, without letting them point the server at private addresses
// (cloud metadata, localhost, the internal network). Server only: it uses Node's http, https and dns.
import { lookup } from "node:dns";
import http from "node:http";
import https from "node:https";
import { isIP, type LookupFunction } from "node:net";

const maxRedirects = 5;
// For a whole check or read, redirects included: the 5 seconds below only measure silence, so a page that
// trickles in could otherwise hold the server for hours
const timeLimit = 10_000;

// The public internet only: not loopback, private networks, link-local (cloud metadata), carrier-grade NAT,
// multicast or reserved ranges, in IPv4 or IPv6
export function isPublicAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 4) {
    const [a, b, c] = address.split(".").map(Number);
    return !(
      a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0 && (c === 0 || c === 2)) ||
      (a === 198 && (b === 18 || b === 19))
    );
  }
  if (version === 6) {
    const ip = address.toLowerCase();
    // IPv4 written as IPv6: ::ffff:10.0.0.1 or ::ffff:a00:1
    const dotted = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (dotted) return isPublicAddress(dotted[1]);
    const hex = ip.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hex) {
      const [high, low] = [parseInt(hex[1], 16), parseInt(hex[2], 16)];
      return isPublicAddress(`${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`);
    }
    // Only global unicast (2000::/3): that leaves out loopback, unspecified, private, link-local, site-local,
    // multicast and the forms that carry an IPv4 address. Inside it, not the tunnels (2001::/32 Teredo,
    // 2002::/16 6to4) or the documentation range.
    const [first, second] = ip.split(":").map((group) => parseInt(group || "0", 16));
    if (first < 0x2000 || first > 0x3fff) return false;
    return !(first === 0x2002 || (first === 0x2001 && (second === 0 || second === 0xdb8)));
  }
  return false;
}

// Resolves like the default lookup, but fails when any address is private. The request connects to the
// address checked here, so a name can't resolve to a public address for the check and a private one after.
export const safeLookup: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { all: true }, (error, addresses) => {
    if (error) return callback(error, []);
    if (addresses.length === 0 || addresses.some((a) => !isPublicAddress(a.address))) {
      return callback(Object.assign(new Error(`${hostname} resolves to a private address`), { code: "EPRIVATE" }), []);
    }
    if (options.all) callback(null, addresses);
    else callback(null, addresses[0].address, addresses[0].family);
  });
};

type Hop = { status: number; location: string | null };
type Page = Hop & { contentType: string; body: string };

// The most of a page "Fill from link" reads: event details sit in the head
const maxPageBytes = 1_000_000;

// One request, no redirects followed: the status and where it points next. With `readBody`, a 200's body too
// (up to maxPageBytes), as text. `signal` closes it when the time is up.
function request(url: URL, readBody: boolean, signal: AbortSignal): Promise<Page> {
  const client = url.protocol === "https:" ? https : http;
  return new Promise((resolve, reject) => {
    const req = client.request(
      url,
      { method: "GET", lookup: safeLookup, signal, timeout: 5000, headers: { "user-agent": "Mozilla/5.0 (Schub link check)", accept: "text/html" } },
      (response) => {
        const hop = { status: response.statusCode ?? 0, location: response.headers.location ?? null, contentType: response.headers["content-type"] ?? "" };
        if (!readBody || hop.status !== 200) {
          resolve({ ...hop, body: "" });
          response.destroy();
          return;
        }
        const chunks: Buffer[] = [];
        let size = 0;
        const done = () => resolve({ ...hop, body: Buffer.concat(chunks).toString("utf8") });
        response.on("data", (chunk: Buffer) => {
          chunks.push(chunk);
          size += chunk.length;
          if (size >= maxPageBytes) {
            done();
            response.destroy();
          }
        });
        response.on("end", done);
        response.on("error", reject);
      },
    );
    req.on("timeout", () => req.destroy(new Error("Timed out")));
    req.on("error", reject);
    req.end();
  });
}

const requestStatus = (url: URL, signal: AbortSignal): Promise<Hop> => request(url, false, signal);
const requestPage = (url: URL, signal: AbortSignal): Promise<Page> => request(url, true, signal);

// Only public websites: http(s), a dotted host name, never a raw IP address
function allowed(url: URL) {
  return /^https?:$/.test(url.protocol) && url.hostname.includes(".") && isIP(url.hostname.replace(/^\[|\]$/g, "")) === 0;
}

// Follows redirects one at a time, checking every hop again: the last answer, or null when a hop isn't allowed,
// fails, there are too many, or it all takes longer than `limit` milliseconds
async function follow<T extends Hop>(url: string, send: (url: URL, signal: AbortSignal) => Promise<T>, limit: number): Promise<T | null> {
  const signal = AbortSignal.timeout(limit);
  const late = new Promise<never>((_, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true }));
  // Only heard while a request is waiting
  late.catch(() => {});
  let current = URL.parse(url);
  for (let hop = 0; hop <= maxRedirects && current; hop++) {
    if (!allowed(current)) return null;
    let result: T;
    try {
      result = await Promise.race([send(current, signal), late]);
    } catch {
      return null;
    }
    if (result.status >= 300 && result.status < 400 && result.location) {
      current = URL.parse(result.location, current);
      continue;
    }
    return result;
  }
  return null;
}

// Rejects links that don't resolve, point somewhere private, or are gone (404/410). Sites that block bots
// (403, 429) still count as working, since a person can open them. `send` is only replaced in tests.
export async function linkWorks(url: string, send = requestStatus, limit = timeLimit) {
  const result = await follow(url, send, limit);
  return result !== null && result.status !== 404 && result.status !== 410;
}

// The HTML of a public page, with the same protections, or null when it doesn't open as HTML. For "Fill from link".
export async function fetchPage(url: string, send = requestPage, limit = timeLimit) {
  const page = await follow(url, send, limit);
  return page && page.status === 200 && /html/i.test(page.contentType) ? page.body : null;
}
