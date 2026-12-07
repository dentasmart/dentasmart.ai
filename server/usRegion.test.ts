import express from "express";
import request from "supertest";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { describe, expect, it, vi } from "vitest";
import countryRanges from "./data/usCountryRanges.json";
import {
  createUsRegionLookup,
  lookupUsRegion,
  registerUsRegionEndpoint,
  type RegionRequestFacts,
  type UsRegionDependencies,
} from "./usRegion";

const SNAPSHOT_TIME = Date.parse(countryRanges.generatedAt);
const DAY = 24 * 60 * 60 * 1000;
const FIXTURE_TIME = Date.parse("2026-12-07T00:00:00Z");
const FIXTURE = {
  sourceVersion: "test",
  sourceCommit: "a".repeat(40),
  generatedAt: new Date(FIXTURE_TIME).toISOString(),
  ipv4: [["134744072", "134744073"], ["151587081", "151587081"]], // 8.8.8.8–9; 9.9.9.9
  ipv6: [["20014860486000000000000000008888", "20014860486000000000000000008889"]],
};
const fixtureLookup = createUsRegionLookup(FIXTURE);
const currentLookup = (ip: string) => lookupUsRegion(ip, SNAPSHOT_TIME + DAY);

async function httpRegion(
  dependencies: UsRegionDependencies = {},
  headers: Record<string, string | string[]> = {},
  path = "/api/site-region",
  socketAddress?: string,
) {
  const app = express();
  // Deliberately permissive global setting cannot change our provenance rules.
  app.set("trust proxy", true);
  if (socketAddress) app.use((req, _res, next) => {
    Object.defineProperty(req.socket, "remoteAddress", { value: socketAddress });
    next();
  });
  registerUsRegionEndpoint(app, dependencies);
  app.get("/", (_req, res) => res.set("Cache-Control", "public, max-age=300").send("unchanged root"));
  const server = createServer(app);
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  try {
    const address = server.address() as AddressInfo;
    return await request(`http://127.0.0.1:${address.port}`).get(path).set(headers);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
}

function factsRequest(facts: RegionRequestFacts, lookup = vi.fn(currentLookup)) {
  return { dependencies: { readRequest: () => facts, lookup }, lookup };
}

describe("offline US country lookup", () => {
  it("uses real public US fixtures from the pinned snapshot, including IPv6", () => {
    expect(currentLookup("8.8.8.8")).toBe("US");
    expect(currentLookup("2001:4860:4860::8888")).toBe("US");
    expect(currentLookup("2606:4700:4700::1111")).toBe("US");
  });

  it.each(["1.1.1.1", "81.2.69.142", "223.5.5.5", "2404:6800:4003:c00::8b", "2a00:1450:4009:80a::200e"])(
    "returns null for non-US %s as verified against this snapshot (not a resolver assumption)", ip => {
      expect(currentLookup(ip)).toBeNull();
    },
  );

  it.each(["8.8.8.8", "8.8.8.9", "9.9.9.9", "2001:4860:4860::8888", "2001:4860:4860::8889"])(
    "binary search includes range endpoints %s", ip => {
      expect(fixtureLookup(ip, FIXTURE_TIME)).toBe("US");
    },
  );

  it.each(["8.8.8.7", "8.8.8.10", "9.9.9.8", "9.9.9.10", "2001:4860:4860::8887", "2001:4860:4860::888a"])(
    "binary search excludes adjacent addresses and gaps %s", ip => {
      expect(fixtureLookup(ip, FIXTURE_TIME)).toBeNull();
    },
  );

  it.each([
    "::ffff:8.8.8.8", "::ffff:808:808", "0:0:0:0:0:FFFF:0808:0808",
    "[::ffff:8.8.8.8]:443", "8.8.8.8:443", "[2001:4860:4860::8888]:65535",
    "[2001:4860:4860::8888]", "2001:4860:4860:0000:0000:0000:0000:8888",
  ])("handles validated IP spelling and ALB port %s", ip => {
    expect(fixtureLookup(ip, FIXTURE_TIME)).toBe("US");
  });

  it.each([
    "", "8.8.8", "08.8.8.8", "256.8.8.8", "8.8.8.8 ", " 8.8.8.8", "8.8.8.8,1.1.1.1",
    "8.8.8.8:0", "8.8.8.8:65536", "8.8.8.8:abc", "8.8.8.8:443:80", "[8.8.8.8]:443",
    "[2001:4860:4860::8888]:0", "[2001:4860:4860::8888]:65536", "[2001:4860:4860::8888]:-1",
    "[2001:4860:4860::8888", "2001:4860:4860:::8888", "2001:4860:4860::8888%eth0",
    "[2001:4860:4860::8888%eth0]:443", "fe80::1%eth0", "::ffff:999.8.8.8", "garbage", "a".repeat(129),
  ])("rejects malformed, scoped or ambiguous address %s", ip => {
    expect(fixtureLookup(ip, FIXTURE_TIME)).toBeNull();
  });

  it.each([
    "0.0.0.0", "0.8.8.8", "10.0.0.1", "100.64.0.1", "100.127.255.255", "127.0.0.1",
    "169.254.1.1", "172.16.0.1", "172.31.255.255", "192.0.0.9", "192.0.2.1", "192.88.99.1",
    "192.168.1.1", "198.18.0.1", "198.19.255.255", "198.51.100.1", "203.0.113.1",
    "224.0.0.1", "239.255.255.255", "240.0.0.1", "255.255.255.255", "::", "::1", "fc00::1", "fdff::1",
    "fe80::1", "ff02::1", "2001:db8::1", "3fff::1", "2001:2::1", "2001:10::1", "2002:808:808::1",
    "64:ff9b::808:808", "::8.8.8.8", "::ffff:127.0.0.1", "::ffff:192.168.1.1",
  ])("rejects private/local/reserved/documentation %s even if a dataset labels it US", ip => {
    const allAddresses = createUsRegionLookup({
      ...FIXTURE,
      ipv4: [["0", "4294967295"]],
      ipv6: [["0", "ffffffffffffffffffffffffffffffff"]],
    });
    expect(allAddresses(ip, FIXTURE_TIME)).toBeNull();
  });

  it("expires globally after 90 days and rejects future or nonfinite clocks", () => {
    expect(fixtureLookup("8.8.8.8", FIXTURE_TIME)).toBe("US");
    expect(fixtureLookup("8.8.8.8", FIXTURE_TIME + 90 * DAY)).toBe("US");
    for (const now of [FIXTURE_TIME - 1, FIXTURE_TIME + 90 * DAY + 1, NaN, Infinity]) {
      expect(fixtureLookup("8.8.8.8", now)).toBeNull();
      expect(fixtureLookup("2001:4860:4860::8888", now)).toBeNull();
    }
    expect(lookupUsRegion("8.8.8.8", SNAPSHOT_TIME + 91 * DAY)).toBeNull();
    expect(lookupUsRegion("8.8.8.8", SNAPSHOT_TIME - 1)).toBeNull();
  });

  it.each([
    null, {}, { ...FIXTURE, generatedAt: "invalid" }, { ...FIXTURE, generatedAt: "2026-02-31T00:00:00Z" }, { ...FIXTURE, generatedAt: "2026-12-07" },
    { ...FIXTURE, sourceCommit: "invalid" }, { ...FIXTURE, ipv4: [["2", "1"]] },
    { ...FIXTURE, ipv4: [["1", "4"], ["4", "8"]] }, { ...FIXTURE, ipv4: [["5", "8"], ["1", "2"]] },
    { ...FIXTURE, ipv4: [["0", "4294967296"]] }, { ...FIXTURE, ipv4: [["1e2", "200"]] },
    { ...FIXTURE, ipv6: [["-1", "2"]] }, { ...FIXTURE, ipv6: [["0", "1".repeat(33)]] },
  ])("fails closed on invalid dataset %#", data => {
    expect(createUsRegionLookup(data)("8.8.8.8", FIXTURE_TIME)).toBeNull();
  });

  it("copies source bounds rather than allowing later data mutation to affect decisions", () => {
    const data = { ...FIXTURE, ipv4: [["134744072", "134744072"]] };
    const lookup = createUsRegionLookup(data);
    data.ipv4[0][0] = "0";
    data.ipv4[0][1] = "4294967295";
    expect(lookup("9.9.9.9", FIXTURE_TIME)).toBeNull();
  });
});

describe("isolated /api/site-region HTTP", () => {
  it("returns only region and privacy headers, no IP or automatic ETag, and ignores conditionals", async () => {
    const { dependencies, lookup } = factsRequest({ remoteAddress: "8.8.8.8", userAgent: "Mozilla/5.0" });
    const response = await httpRegion(dependencies, { "If-None-Match": "*" });
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ region: "US" });
    expect(response.headers["cache-control"]).toBe("private, no-store, must-revalidate");
    expect(response.headers["cdn-cache-control"]).toBe("no-store");
    expect(response.headers.vary).toContain("User-Agent");
    expect(response.headers["content-type"]).toContain("application/json");
    expect(response.headers.etag).toBeUndefined();
    expect(response.headers["set-cookie"]).toBeUndefined();
    expect(response.text).not.toContain("8.8.8.8");
    expect(lookup).toHaveBeenCalledWith("8.8.8.8");
  });

  it("wires the real bundled lookup by default without backend startup", async () => {
    const clock = vi.spyOn(Date, "now").mockReturnValue(SNAPSHOT_TIME + DAY);
    try {
      const response = await httpRegion({ readRequest: () => ({ remoteAddress: "8.8.8.8" }) });
      expect(response.body).toEqual({ region: "US" });
    } finally {
      clock.mockRestore();
    }
  });

  it("reads real raw XFF headers and socket facts without trusting Express req.ip", async () => {
    const lookup = vi.fn(currentLookup);
    const response = await httpRegion({ lookup }, { "X-Forwarded-For": "1.1.1.1, 8.8.8.8" }, "/api/site-region", "10.0.0.9");
    expect(response.body).toEqual({ region: "US" });
    expect(lookup).toHaveBeenCalledWith("8.8.8.8");
  });

  it("rejects actual duplicate raw XFF HTTP headers even when Node joins them", async () => {
    const lookup = vi.fn(currentLookup);
    const response = await httpRegion({ lookup }, { "X-Forwarded-For": ["1.1.1.1", "8.8.8.8"] }, "/api/site-region", "10.0.0.9");
    expect(response.body).toEqual({ region: null });
    expect(lookup).not.toHaveBeenCalled();
  });

  it.each(["Googlebot/2.1", "facebookexternalhit/1.1"])("skips real HTTP bot/preview header %s before lookup", async userAgent => {
    const lookup = vi.fn(currentLookup);
    const response = await httpRegion({ lookup }, { "User-Agent": userAgent, "X-Forwarded-For": "8.8.8.8" }, "/api/site-region", "10.0.0.9");
    expect(response.body).toEqual({ region: null });
    expect(lookup).not.toHaveBeenCalled();
  });

  it("uses the real socket reader, rejecting loopback XFF, country and locale hints", async () => {
    const lookup = vi.fn(currentLookup);
    const response = await httpRegion({ lookup }, {
      "X-Forwarded-For": "8.8.8.8", "CF-IPCountry": "US", "CloudFront-Viewer-Country": "US",
      "X-Country-Code": "US", "Accept-Language": "en-US", Cookie: "region=US",
    }, "/api/site-region?region=US");
    expect(response.body).toEqual({ region: null });
    expect(lookup).not.toHaveBeenCalled();
  });

  it.each([
    ["8.8.8.8", "1.1.1.1", "US"],
    ["1.1.1.1", "8.8.8.8", null],
    ["2001:4860:4860::8888", "1.1.1.1", "US"],
    ["::ffff:8.8.8.8", "1.1.1.1", "US"],
  ])("direct public socket %s ignores spoofed XFF %s", async (remoteAddress, forwardedFor, region) => {
    const { dependencies } = factsRequest({ remoteAddress: remoteAddress!, forwardedFor: forwardedFor! });
    expect((await httpRegion(dependencies)).body).toEqual({ region });
  });

  it.each(["10.0.0.9", "172.16.0.9", "172.31.255.9", "192.168.0.9", "fd00::9", "fc00::9", "::ffff:10.0.0.9"])(
    "honors only final ALB-observed public entry behind private socket %s", async remoteAddress => {
      const { dependencies, lookup } = factsRequest({ remoteAddress, forwardedFor: "1.1.1.1, 8.8.8.8:443" });
      expect((await httpRegion(dependencies)).body).toEqual({ region: "US" });
      expect(lookup).toHaveBeenCalledTimes(1);
      expect(lookup).toHaveBeenCalledWith("8.8.8.8:443");
    },
  );

  it("ignores a spoofed leading US address when the final ALB address is non-US", async () => {
    const { dependencies, lookup } = factsRequest({ remoteAddress: "10.0.0.9", forwardedFor: "8.8.8.8, 81.2.69.142" });
    expect((await httpRegion(dependencies)).body).toEqual({ region: null });
    expect(lookup).toHaveBeenCalledWith("81.2.69.142");
  });

  it("supports bracketed final IPv6 ALB port safely", async () => {
    const { dependencies } = factsRequest({ remoteAddress: "fd00::9", forwardedFor: "1.1.1.1, [2001:4860:4860::8888]:443" });
    expect((await httpRegion(dependencies)).body).toEqual({ region: "US" });
  });

  it.each([
    undefined, "", "garbage, 8.8.8.8", ",8.8.8.8", "8.8.8.8,", "8.8.8.8,,1.1.1.1",
    "8.8.8.8, 127.0.0.1", "8.8.8.8, 10.0.0.1", "8.8.8.8, 203.0.113.1",
    "8.8.8.8, [2001:4860:4860::8888]:65536", "8.8.8.8, fe80::1%eth0",
    " ".repeat(2049) + "8.8.8.8", Array(34).fill("8.8.8.8").join(","), ["8.8.8.8"], ["1.1.1.1", "8.8.8.8"],
  ])("rejects missing/malformed/array/oversized XFF %# behind private ALB", async forwardedFor => {
    const { dependencies, lookup } = factsRequest({ remoteAddress: "10.0.0.9", forwardedFor });
    expect((await httpRegion(dependencies)).body).toEqual({ region: null });
    expect(lookup).not.toHaveBeenCalled();
  });

  it("rejects duplicate raw XFF headers even when Node joins them to a string", async () => {
    const { dependencies, lookup } = factsRequest({ remoteAddress: "10.0.0.9", forwardedFor: "1.1.1.1, 8.8.8.8", duplicateForwardedFor: true });
    expect((await httpRegion(dependencies)).body).toEqual({ region: null });
    expect(lookup).not.toHaveBeenCalled();
  });

  it.each(["127.0.0.1", "::1", "::ffff:127.0.0.1", "169.254.0.9", "100.64.0.9", "fe80::9", "203.0.113.9", "garbage", undefined])(
    "does not trust XFF from local/non-proxy socket %s", async remoteAddress => {
      const { dependencies, lookup } = factsRequest({ remoteAddress, forwardedFor: "8.8.8.8" });
      expect((await httpRegion(dependencies)).body).toEqual({ region: null });
      expect(lookup).not.toHaveBeenCalled();
    },
  );

  it.each([
    "Googlebot/2.1", "bingbot/2.0", "Applebot", "Google-InspectionTool", "GoogleOther", "Google-Read-Aloud",
    "facebookexternalhit/1.1", "Twitterbot", "Slackbot-LinkExpanding", "LinkedInBot", "WhatsApp/2.0",
    "Discordbot", "TelegramBot", "GPTBot", "ClaudeBot", "PerplexityBot", "anthropic-ai", "HeadlessChrome", "Lighthouse", "SitePreview/1.0",
  ])("skips country lookup for native bot or preview UA %s", async userAgent => {
    const { dependencies, lookup } = factsRequest({ remoteAddress: "8.8.8.8", userAgent });
    expect((await httpRegion(dependencies)).body).toEqual({ region: null });
    expect(lookup).not.toHaveBeenCalled();
  });

  it("skips malformed multivalue UA and safely handles lookup/reader exceptions", async () => {
    const { dependencies, lookup } = factsRequest({ remoteAddress: "8.8.8.8", userAgent: ["Mozilla", "Googlebot"] });
    expect((await httpRegion(dependencies)).body).toEqual({ region: null });
    expect(lookup).not.toHaveBeenCalled();
    for (const deps of [
      { readRequest: () => { throw new Error("reader failure"); } },
      { readRequest: () => ({ remoteAddress: "8.8.8.8" }), lookup: () => { throw new Error("lookup failure"); } },
    ]) {
      const response = await httpRegion(deps);
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ region: null });
    }
  });

  it("keeps root response/cache unchanged and does not consult the country reader", async () => {
    const readRequest = vi.fn(() => ({ remoteAddress: "8.8.8.8" }));
    const response = await httpRegion({ readRequest }, {}, "/");
    expect(response.text).toBe("unchanged root");
    expect(response.headers["cache-control"]).toBe("public, max-age=300");
    expect(readRequest).not.toHaveBeenCalled();
  });
});
