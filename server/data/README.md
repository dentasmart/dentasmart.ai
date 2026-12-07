# Server-only U.S. landing data

`usCountryRanges.json` is a U.S.-only subset of the IPv4 and IPv6 `user-country` datasets published by [sapics/ip-location-db](https://github.com/sapics/ip-location-db/tree/main/user-country). The snapshot records its exact upstream commit, source package version and source commit date. Adjacent U.S. ranges are merged; no visitor data is included.

The upstream publisher dedicates these datasets under [PDDL 1.0](https://opendatacommons.org/licenses/pddl/1-0/). Its source and compliance statement is preserved in `us-country-SOURCES.md`. This is not MaxMind/GeoLite2 data. No new package, paid API, secret, runtime download, timer or external geolocation service is required.

The source snapshot used for the December 7, 2026 release is version `3.0.202612070229`. Exact pinned source URLs and checksums are recorded in `usCountryRanges.provenance.json`.

## What the lookup means

An IP-country match is an approximate landing-page preference. It does not establish physical location, residence, state eligibility, coverage, enrollment or permission to purchase. VPNs, mobile routing, proxies and source inaccuracies can produce a different country. The visible country selector and explicit global-app URL always take precedence. A missing, malformed, private, unsupported or stale result leaves the global site available.

The endpoint uses the direct public socket address or, behind a private proxy, the final forwarded address following the site's existing documented ALB append contract. It does not trust country headers, client-supplied leading forwarded values, browser language or timezone. No deployment or edge settings are changed. Production behavior still requires verification of the deployed proxy chain; local tests are not proof of a visitor's physical country.

## Refresh

Refresh deliberately during normal reviewed website maintenance, before the 90-day freshness limit. The runtime fails to the global default once the snapshot is too old. This is a safety limit, not an automatic update process. Do not add an unapproved cron job or runtime updater.

Inspect the upstream license and source changes first, select an exact 40-character commit, then run from the repository root:

```sh
node scripts/update-us-country-data.mjs --commit=UPSTREAM_COMMIT_SHA
```

The script retrieves only public upstream data and writes only these country-data files. It makes no production database, deployment or visitor request. Re-run `server/usRegion.test.ts`, the regional navigation tests, TypeScript and the production build before releasing an updated snapshot. Confirm the country dataset remains absent from browser bundles.
