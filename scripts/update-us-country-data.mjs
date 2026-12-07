import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const commit = process.argv.find(arg => arg.startsWith("--commit="))?.slice(9);
if (!/^[a-f0-9]{40}$/.test(commit || "")) throw new Error("Pass an inspected, exact upstream --commit=<40-character SHA>.");
const root = new URL("../server/data/", import.meta.url);
const base = `https://raw.githubusercontent.com/sapics/ip-location-db/${commit}/user-country/`;
const files = {};
const contents = {};
for (const name of ["package.json", "SOURCES.md", "user-country-ipv4.csv", "user-country-ipv6.csv"]) {
  const response = await fetch(base + name, { signal: AbortSignal.timeout(90_000) });
  if (!response.ok) throw new Error(`Upstream ${name}: HTTP ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  files[name] = { url: base + name, sha256: createHash("sha256").update(bytes).digest("hex"), bytes: bytes.length };
  contents[name] = bytes.toString("utf8");
}
const pkg = JSON.parse(contents["package.json"]);
if (pkg.license !== "PDDL-1.0" || !contents["SOURCES.md"].includes("PDDL")) throw new Error("License changed. Stop for source review.");
const metadataResponse = await fetch(`https://api.github.com/repos/sapics/ip-location-db/commits/${commit}`, { signal: AbortSignal.timeout(30_000) });
if (!metadataResponse.ok) throw new Error(`Commit metadata: HTTP ${metadataResponse.status}`);
const metadata = await metadataResponse.json();
if (metadata.sha !== commit) throw new Error("Commit mismatch.");
const generatedAt = metadata.commit.committer.date;
const age = Date.now() - Date.parse(generatedAt);
if (!Number.isFinite(age) || age < -86_400_000 || age > 90 * 86_400_000) throw new Error("Source commit is not current. Stop for review.");
function numberOf(ip, version) {
  if (isIP(ip) !== version) throw new Error("Malformed upstream IP.");
  if (version === 4) return ip.split(".").reduce((value, part) => (value << 8n) + BigInt(part), 0n);
  const [head, tail] = ip.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const parts = tail === undefined ? left : [...left, ...Array(8 - left.length - right.length).fill("0"), ...right];
  if (parts.length !== 8) throw new Error("Unsupported upstream IPv6 form.");
  return parts.reduce((value, part) => (value << 16n) + BigInt(`0x${part}`), 0n);
}
const data = { sourceVersion: pkg.version, generatedAt, sourceCommit: commit };
const counts = {};
for (const version of [4, 6]) {
  const selected = [];
  let last = -1n;
  let sourceRows = 0;
  for (const line of contents[`user-country-ipv${version}.csv`].trim().split(/\r?\n/)) {
    const fields = line.split(",");
    if (fields.length !== 3) throw new Error("Unexpected upstream CSV structure.");
    const [start, end, country] = fields;
    const lo = numberOf(start, version);
    const hi = numberOf(end, version);
    if (hi < lo || lo <= last || !/^[A-Z]{2}$/.test(country)) throw new Error("Unsorted, overlapping or malformed upstream ranges.");
    last = hi;
    sourceRows++;
    if (country !== "US") continue;
    if (selected.length && selected.at(-1)[1] + 1n === lo) selected.at(-1)[1] = hi;
    else selected.push([lo, hi]);
  }
  if (selected.length < 1000) throw new Error("Unexpectedly small U.S. dataset.");
  data[`ipv${version}`] = selected.map(([lo, hi]) => [lo.toString(version === 4 ? 10 : 16), hi.toString(version === 4 ? 10 : 16)]);
  counts[`ipv${version}`] = { sourceRows, mergedUsRanges: selected.length };
}
const output = JSON.stringify(data) + "\n";
const provenance = { repository: "https://github.com/sapics/ip-location-db", commit, retrievedAt: new Date().toISOString(), files, ...counts, compiled: { file: "server/data/usCountryRanges.json", sha256: createHash("sha256").update(output).digest("hex"), bytes: Buffer.byteLength(output), countrySubset: "US only; PDDL-1.0; no visitor data; runtime fail-global at 90 days" } };
await mkdir(root, { recursive: true });
await writeFile(new URL("usCountryRanges.json", root), output);
await writeFile(new URL("usCountryRanges.provenance.json", root), JSON.stringify(provenance, null, 2) + "\n");
await writeFile(new URL("us-country-SOURCES.md", root), contents["SOURCES.md"]);
console.log(`Wrote ${fileURLToPath(root)} from ${commit}. IPv4: ${counts.ipv4.mergedUsRanges}; IPv6: ${counts.ipv6.mergedUsRanges}.`);
