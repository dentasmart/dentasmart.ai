# DentaSmart dental-cost calculator

The calculator replaces `/us/compare-dental-costs/` inside the existing DentaSmart U.S. website. It compares the cost of the same planned dental work across a starting arrangement, DentaSmart Benefits Plan, the standalone Personal AI Dentist app and sourced traditional-insurance illustrations. It is a local planning tool, not an insurance quote, coverage decision, treatment recommendation or enrollment service.

## Architecture

`shared/dentalCalculator/` owns commercial-price resolution, procedure baskets, person-level insurance claims, weighted representative employer households, five independent planning years, savings explanations and recommendations. `data.ts` separates the executable illustrations from research candidates whose prices or benefit details are unresolved. Historical fixture JSON files remain frozen for independent arithmetic checks, even when new research changes public assumptions.

`client/src/pages/us/UsCostComparison.tsx` owns the two interface views, separate audience drafts, validation, click-time snapshots and save/import/share/export actions. Components under `client/src/components/us/calculator/` render the same engine results; the UI does not maintain a second cost formula. `client/src/lib/dentalCalculator/` provides strict versioned JSON validation, bounded legacy migration, separate explicit/autosave keys, fragment sharing, formula-safe CSV and a real PDF with embedded Poppins fonts and the canonical logo.

Calculator-path privacy is defined in `shared/privacyRoutes.ts`. The page does not initialize analytics or marketing SDKs, including when consent was previously accepted. A full-document boundary removes already-loaded SDK listeners on entry from another website route. Leaving the calculator restores the site's ordinary consent-governed behavior. PDF generation reads only fixed same-origin branding assets. There is no scenario API, account, database, health-image upload or quote-request submission.

## Product facts and source scope

The commercial-price owner is `shared/usBenefits.ts`, not the UI or PDF. The annual Benefits membership is $150 individual or $300 family, with up to four total members. Monthly billing is $15 or $30 with no 12-month commitment. The $180 or $360 full-year comparison assumes 12 months of use, not a payment obligation. Dentist fees are additional. Benefits network membership excludes Vermont, Utah and Washington. The standalone app's family add-on price must not be applied to the Benefits Plan.

The source register distinguishes dated historical examples, carrier-published state designs, starting prices, user-entered quotes and editable assumptions. Ten priced illustrations are loaded, plus six additional named research candidates that cannot be ranked without matching price/design evidence. None establishes a current local or group offer. California-only illustrations are not treated as nationwide availability. Read [Insurance and fee sources](Insurance_and_Fee_Source_Register.md) before updating a plan.

Default PPO allowed fees, estimated family premium units, post-cap network fees and excluded-service charges are modeling assumptions. They must not be described as verified carrier contracts. Unknown prices remain unknown. No unpriced candidate is converted to a $0 plan. An unmatched insurance illustration cannot win an available-offer recommendation merely because its computed budget is low.

## Numerical model

Each person's claims apply the relevant fee basis, procedure category, waiting period, deductible, insurer share, frequency rule and remaining insurer-payment cap. An annual insurer cap limits insurer payments, not the person's dentist bills. Family deductible sharing and lifetime ledgers are distinct. Fully insured totals include premiums and patient charges without counting insurer payments twice. Self-insured totals include modeled claims and administration per covered life, not retail premiums.

Humana Complete California's sourced D4341 and D4910 zero-wait exceptions retain their major-care category. Other major procedures keep the category wait. Exact day-based evidence remains distinct from month-based budgeting: a 90-day contract wait is not exactly three calendar months. Unknown posterior-composite alternate benefits, per-tooth/rolling history and separate out-of-network preventive deductibles require policy review rather than a claim of exact adjudication. The Sources view exposes these plan-specific implementation limits.

Employer populations use deterministic weighted representative households, retaining fractional expected enrollment and sub-cent audit precision. Membership counts and covered lives are separate. An allowance is used only against eligible modeled dentist bills and changes who pays; it is not an extra combined saving. Each row/year reconciles member plus employer cost to combined cost. Individual high-cost protection cannot be inferred from group averages.

The base case assumes 0% AI-driven care savings. Optional 0–20% sensitivity changes nonpreventive expense before claims are recalculated, only for app-bearing arrangements. It never changes the base hero, bridge or recommendation. It is hypothetical, not measured DentaSmart performance or a clinical prediction.

Every year is independently calculated. Household repair/major-care examples default to checkups later unless future care is changed. Custom procedure lists apply in year one. Initial premium-rating ages remain fixed while care ages advance. Employer enrollment and care mix are stable aggregate planning assumptions. Full policy calendars, actuarial reserves, stop-loss, taxes and exhaustive repeat-work restrictions are not modeled.

## Implant coding and fee safeguards

The historical prompt listed D6010, D6056 and D6065 together. The ADA's October 21, 2026 errata clarifies that D6065 is an implant-supported crown without a separate abutment. The public shortcut therefore adds D6010 plus D6065, not a universal three-code bundle. D6056 remains independently selectable for a dentist-confirmed abutment-supported pathway. D6058 is not substituted and no unverified fee is transferred to it. Procedures do not carry tooth identities, so the calculator cannot validate a clinical combination. Historical arithmetic fixtures remain unchanged and illustrative. Laboratory work, scans, grafts, sedation and other extras remain unknown without an office quote.

CI-3's verified schedule-specific rules are not transplanted into CI-8 or the national illustration. CI-3's 20%-off-normal exception applies when the normal charge is strictly below its listed fee; equality does not trigger it. Its implant rule uses 80% of normal unless a specific entered quote overrides the example.

## Development and validation

Use the repository's existing Node/pnpm versions and normal dependency lockfile. No new runtime environment variables, backend service or database setup is needed for this feature. PDF dependencies are pinned `pdf-lib` 1.17.1 and `@pdf-lib/fontkit` 1.1.1. Font files retain their SIL Open Font License.

Run source-safe checks in a scrubbed, nonproduction environment:

```sh
pnpm exec vitest run server/dentalCalculatorEngine.test.ts server/dentalCalculatorState.test.ts server/dentalCalculatorExports.test.ts server/dentalCalculatorPrivacy.test.ts server/dentalCalculatorIntegration.test.ts server/dentalCalculatorSources.test.ts server/dentalCalculatorPolicyWaits.test.ts server/dentalCalculatorPresentation.test.ts
pnpm exec tsc --noEmit --incremental false
node scripts/content-quality-lint.mjs
pnpm run build
git diff --check
```

Do not run migrations, `db:push`, production server tests or real lead/payment submissions to validate this local tool. Wider repository failures must be compared with an unchanged baseline and reported separately, not called calculator passes. Browser acceptance must use the production build, actual PDF/CSV/JSON downloads, keyboard dialogs, narrow viewports, large totals, imports, share fragments and accepted-consent privacy checks. Render and inspect the downloaded PDF rather than relying only on `%PDF` bytes.

See the [user guide](User_Guide.md) for interpretation and save/share limitations. No insurer/provider feed, claim adjudication, actual enrollment, checkout selection carryover, tax advice, guaranteed savings or health outcome is implemented.
