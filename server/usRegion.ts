import type { Express, Request } from "express";
import { isIP } from "node:net";
import countryRanges from "./data/usCountryRanges.json";

export type SiteRegion = "US" | null;
type Range = readonly [bigint, bigint];
type Address = { version: 4 | 6; value: bigint };
type RegionLookup = (ip: string, now?: number) => SiteRegion;

const ZERO = BigInt(0);
const MAX_DATA_AGE_MS = 90 * 24 * 60 * 60 * 1000;
const MAX_FORWARDED_LENGTH = 2048;
const AUTOMATED_AGENT = /bot|crawler|spider|slurp|preview|facebookexternalhit|facebot|whatsapp|google-inspectiontool|googleother|google-read-aloud|anthropic-ai|headlesschrome|lighthouse|pagespeed|prerender|chatgpt|claude|perplexity/i;

function ipv4Value(ip: string): bigint {
  return ip.split(".").reduce((value, part) => (value << BigInt(8)) + BigInt(part), ZERO);
}

function ipv6Value(ip: string): bigint {
  // isIP has already validated the spelling. Expand a dotted IPv4 tail before
  // expanding :: so both dotted and hex IPv4-mapped addresses normalize alike.
  if (ip.includes(".")) {
    const colon = ip.lastIndexOf(":");
    const tail = ipv4Value(ip.slice(colon + 1));
    ip = `${ip.slice(0, colon + 1)}${(tail >> BigInt(16)).toString(16)}:${(tail & BigInt(65535)).toString(16)}`;
  }
  const halves = ip.split("::");
  const left = halves[0] ? halves[0].split(":") : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const words = halves.length === 2
    ? [...left, ...Array<string>(8 - left.length - right.length).fill("0"), ...right]
    : left;
  return words.reduce((value, word) => (value << BigInt(16)) + BigInt(`0x${word}`), ZERO);
}

function parseAddress(input: string): Address | null {
  if (typeof input !== "string" || !input || input.length > 128 || input.trim() !== input || input.includes("%")) return null;
  let ip = input;
  if (!isIP(ip)) {
    // AWS ALB may append the observed client port. Do not split bare IPv6 on
    // its final colon: a valid unbracketed IPv6 spelling is always an address.
    const bracketed = /^\[([^\[\]]+)\](?::([0-9]{1,5}))?$/.exec(input);
    const ipv4Port = /^([^:]+):([0-9]{1,5})$/.exec(input);
    const match = bracketed ?? ipv4Port;
    if (!match || (match[2] !== undefined && (Number(match[2]) < 1 || Number(match[2]) > 65535))) return null;
    ip = match[1];
    if (isIP(ip) !== (bracketed ? 6 : 4)) return null;
  }
  const version = isIP(ip);
  if (version === 4) return { version: 4, value: ipv4Value(ip) };
  if (version !== 6) return null;
  const value = ipv6Value(ip);
  if ((value >> BigInt(32)) === BigInt(65535)) {
    return { version: 4, value: value & BigInt("0xffffffff") };
  }
  return { version: 6, value };
}

function inCidr(address: Address, base: string, bits: number): boolean {
  const parsed = parseAddress(base)!;
  if (address.version !== parsed.version) return false;
  const shift = BigInt((address.version === 4 ? 32 : 128) - bits);
  return (address.value >> shift) === (parsed.value >> shift);
}

function isPrivateProxy(address: Address): boolean {
  return address.version === 4
    ? inCidr(address, "10.0.0.0", 8) || inCidr(address, "172.16.0.0", 12) || inCidr(address, "192.168.0.0", 16)
    : inCidr(address, "fc00::", 7);
}

const NONPUBLIC_IPV4: ReadonlyArray<readonly [string, number]> = [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
  ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24],
  ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15],
  ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 3],
];
const NONPUBLIC_IPV6: ReadonlyArray<readonly [string, number]> = [
  ["2001::", 23], // Protocol assignments: Teredo, benchmarking, ORCHID, etc.
  ["2001:db8::", 32], ["2002::", 16], ["3fff::", 20],
];

function isPublic(address: Address): boolean {
  if (address.version === 4) return !NONPUBLIC_IPV4.some(([base, bits]) => inCidr(address, base, bits));
  // Only native global unicast; no local, multicast, NAT64 or compatible forms.
  return inCidr(address, "2000::", 3) && !NONPUBLIC_IPV6.some(([base, bits]) => inCidr(address, base, bits));
}

function hasRange(ranges: readonly Range[], value: bigint): boolean {
  let low = 0;
  let high = ranges.length - 1;
  while (low <= high) {
    const middle = low + Math.floor((high - low) / 2);
    const [start, end] = ranges[middle];
    if (value < start) high = middle - 1;
    else if (value > end) low = middle + 1;
    else return true;
  }
  return false;
}

function compileRanges(input: unknown, version: 4 | 6): Range[] {
  if (!Array.isArray(input)) throw new Error("Invalid country ranges");
  const maximum = (BigInt(1) << BigInt(version === 4 ? 32 : 128)) - BigInt(1);
  const pattern = version === 4 ? /^(?:0|[1-9][0-9]{0,9})$/ : /^[0-9a-fA-F]{1,32}$/;
  let previousEnd = -BigInt(1);
  return input.map(pair => {
    if (!Array.isArray(pair) || pair.length !== 2 || !pair.every(value => typeof value === "string" && pattern.test(value))) {
      throw new Error("Invalid country range bounds");
    }
    const start = BigInt(version === 4 ? pair[0] : `0x${pair[0]}`);
    const end = BigInt(version === 4 ? pair[1] : `0x${pair[1]}`);
    if (start > end || start <= previousEnd || end > maximum) throw new Error("Invalid country range ordering");
    previousEnd = end;
    return [start, end] as const;
  });
}

/** Compile once; the returned lookup has no I/O, mutation, locale or header inputs.
 * `now` is epoch milliseconds, injectable for deterministic freshness tests.
 * Invalid, future-dated or >90-day-old data always fails closed to null.
 */
export function createUsRegionLookup(source: unknown): RegionLookup {
  try {
    if (!source || typeof source !== "object") throw new Error("Missing country data");
    const data = source as Record<string, unknown>;
    if (typeof data.sourceVersion !== "string" || !data.sourceVersion ||
        typeof data.sourceCommit !== "string" || !/^[0-9a-f]{40}$/i.test(data.sourceCommit) ||
        typeof data.generatedAt !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(data.generatedAt)) {
      throw new Error("Invalid country data metadata");
    }
    const generatedAt = Date.parse(data.generatedAt);
    if (!Number.isFinite(generatedAt) || new Date(generatedAt).toISOString() !== data.generatedAt.replace(/(?:\.(\d{1,3}))?Z$/, (_match, milliseconds: string | undefined) => `.${(milliseconds ?? "").padEnd(3, "0")}Z`)) {
      throw new Error("Invalid country data timestamp");
    }
    const ipv4 = compileRanges(data.ipv4, 4);
    const ipv6 = compileRanges(data.ipv6, 6);
    return (ip, now = Date.now()) => {
      const age = now - generatedAt;
      if (!Number.isFinite(now) || age < 0 || age > MAX_DATA_AGE_MS) return null;
      const address = parseAddress(ip);
      if (!address || !isPublic(address)) return null;
      return hasRange(address.version === 4 ? ipv4 : ipv6, address.value) ? "US" : null;
    };
  } catch {
    // Never log IPs or introduce a runtime network/database fallback.
    return () => null;
  }
}

export const lookupUsRegion: RegionLookup = createUsRegionLookup(countryRanges);

export interface RegionRequestFacts {
  remoteAddress?: string;
  forwardedFor?: string | string[];
  duplicateForwardedFor?: boolean;
  userAgent?: string | string[];
}

export interface UsRegionDependencies {
  readRequest?: (request: Request) => RegionRequestFacts;
  lookup?: RegionLookup;
}

function readRequest(request: Request): RegionRequestFacts {
  let forwardedHeaders = 0;
  for (let index = 0; index < request.rawHeaders.length; index += 2) {
    if (request.rawHeaders[index].toLowerCase() === "x-forwarded-for") forwardedHeaders++;
  }
  return {
    remoteAddress: request.socket.remoteAddress,
    forwardedFor: request.headers["x-forwarded-for"],
    duplicateForwardedFor: forwardedHeaders > 1,
    userAgent: request.headers["user-agent"],
  };
}

function clientAddress(facts: RegionRequestFacts): string | null {
  const socket = parseAddress(facts.remoteAddress ?? "");
  if (!socket) return null;
  // Never trust Express req.ip/trust-proxy or public/loopback socket XFF.
  if (!isPrivateProxy(socket)) return isPublic(socket) ? facts.remoteAddress! : null;
  const forwarded = facts.forwardedFor;
  if (facts.duplicateForwardedFor || typeof forwarded !== "string" || !forwarded || forwarded.length > MAX_FORWARDED_LENGTH) return null;
  const entries = forwarded.split(",").map(value => value.trim());
  if (entries.length > 32) return null;
  const addresses = entries.map(parseAddress);
  if (addresses.some(address => !address)) return null;
  // Existing ALB architecture appends its observed address last. Validate the
  // entire header, but only the final entry can influence the country result.
  const finalAddress = addresses[addresses.length - 1]!;
  return isPublic(finalAddress) ? entries[entries.length - 1] : null;
}

/** Separate private API only: public HTML, redirects, canonicals and caches stay unchanged. */
export function registerUsRegionEndpoint(app: Express, dependencies: UsRegionDependencies = {}): void {
  const getRequest = dependencies.readRequest ?? readRequest;
  const lookup = dependencies.lookup ?? lookupUsRegion;
  app.get("/api/site-region", (request, response) => {
    response.setHeader("Cache-Control", "private, no-store, must-revalidate");
    response.setHeader("CDN-Cache-Control", "no-store");
    response.vary("User-Agent");
    let region: SiteRegion = null;
    try {
      const facts = getRequest(request);
      if (!Array.isArray(facts.userAgent) && !AUTOMATED_AGENT.test(facts.userAgent ?? "")) {
        const ip = clientAddress(facts);
        if (ip && lookup(ip) === "US") region = "US";
      }
    } catch {
      // A broken reader/lookup must not expose internals or affect the page.
    }
    // End this tiny JSON body directly: no app-level ETag or conditional 304
    // can accidentally turn a per-request country decision into a cached one.
    response.type("application/json").end(JSON.stringify({ region }));
  });
}
