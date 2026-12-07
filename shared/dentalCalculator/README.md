# Pure calculator engine

The public entry point is `shared/dentalCalculator/index.ts`. This module is deterministic TypeScript and uses no APIs, backend, database, storage, random simulation or timers. Its only outside module import is approved website product facts from `shared/usBenefits.ts`. The parent-owned `types.ts` was not modified.

## Stable integration

- `createDefaultScenario(audience?)` returns a fresh complete input draft. Household defaults to no plan, California, adult routine, annual Benefits membership. Employer defaults to insured Cigna, 1,000 memberships, 30% families, 40/38/12/11 ages, 80% insurance support and 100% membership sponsorship.
- `calculateScenario(inputs, caseType = "base", dataset?)` returns all stable row IDs and five independent years. Optional dataset fields: `plans`, `procedures`, `sources`, `dataVersion`; plans/procedures must be supplied together. The source registry is display metadata; it never adjusts a fee or benefit secretly. Base ignores the AI control. `aiWhatIf` only acts when `inputs.aiWhatIf.enabled` is true.
- `buildCareBasket(level, age, overrides?)`: an explicitly supplied procedure list **replaces** the preset, including an empty list. Normal/Benefit overrides live on each procedure use; insurance allowed-fee overrides are isolated in `allowedFeeOverrides[planId][code]`.
- `normalizeCareMix` returns percentages summing to 100; zero mix defaults to routine. `makeWeightedPopulation` uses bounded golden-ratio representative families and precise weights, not employee objects.
- `resolveMembershipPrice(product, tier, familyCount, cadence?, verifiedQuote?)` accepts `product: "app" | "benefit"`, `tier: "individual" | "family"`, annual/monthly cadence and a full-family quote with annual amount, HTTPS source URL and date. It returns `{ annual: number | null, reason?: string }`. Quote is never treated as a per-additional-member rate.
- `calculateClaims(policy, people, procedures, policyYear?, previousLedger?, assumptions?)` takes `ClaimPerson[]`, each `{id,age,procedures}`. `ClaimsAssumptions` is exported. `personDeductibles` and `familyDeductible` store deductible amounts **met**, not remaining. Lifetime code limits are insurer-payment dollars; frequency limits are annual code quantities. Annual deduction ledgers reset outside this helper; lifetime payment ledgers persist. The scenario orchestrator handles both resets and persistence. Claim audit amounts are per representative household, with `cohortWeight`; fee groups and year totals are already workforce-weighted. Do not multiply year totals by cohort weights again.
- `buildSavingsBridge` returns null for unknown/unpriced total costs. For matched HMOs with unknown underlying payments, it compares premiums/plan funding and patient copays instead of inventing insurer payments. HMO scenario `insurerOrPlanPaidClaims` is null; direct HMO claim audit zero means no modeled PPO-style payment, **not** verified zero capitation.
- `recommend` respects known eligibility, current cost, both payers and cost shifts. It does not select a row on behalf of manual UI view state. A care-budget recommendation can coexist with a flag that Benefit **alone** is a cost shift.

## Data integration and source status

The three JSON files under `fixtures/` are byte-identical copies of the supplied private seed extracts, eight historical insurers and fifteen procedures. No independent web research was done by this engine unit. October numeric fixtures are preserved even when parent adds separately sourced plans. Historical public rows are labeled illustrative, unmatched examples, not local/live/group quotes. Their costs can be calculated and counted as scenario examples, but `rankingEligible` is false. Newly sourced rows must carry honest availability/status, state scope and matching information; a generic public rate is not a verified local offer. Use distinct IDs for materially different sourced variants. Do not overwrite frozen fixtures.

`PRODUCT` derives established retail amounts from `shared/usBenefits.ts`; app additional-family-member annual pricing has one definition in `PRODUCT`. There are no UI/export duplicates here. Product name follows the owner's later override, **DentaSmart Benefits Plan**.

Unknown membership/premium, unavailable eligibility, invalid scenarios and families over four without valid full-family quotes return null totals, not zero. Non-US comparison does not calculate U.S. procedure groups/audits as local costs; only app membership is informational in USD. Unknown dentist participation is an explicitly assumed participating scenario, not an actual match. Employer eligibility confirmation does not invent a state distribution; selected-state workforce estimates carry a rollout warning when unconfirmed.

## Tested arithmetic

Command (run from authorized candidate, scrubbed environment):

```sh
env -i PATH="$PATH" HOME="$HOME" NODE_ENV=test pnpm exec vitest run server/dentalCalculatorEngine.test.ts
```

Full suite: **465 passed / 0 failed**, including **420 deterministic input combinations**, each calculated as base plus what-if, plus independent section-24 numerical/claim/workforce fixtures. The 420 combinations comprise 360 employer combinations and 60 household combinations. The exact employer golden allowance is $322,084.308182151 used; employer $517,084.308182151; employees $311,264.691817849; combined savings $163,238.20. Insurer claims $650,285.85 and all bridge terms reproduce the frozen reference fixture. Costs are line-cent-rounded while cohort weights retain sub-cent precision.

Module-only strict TypeScript validation also passed with no cache writes:

```sh
pnpm exec tsc --noEmit --incremental false --strict --skipLibCheck --target es2022 --module esnext --moduleResolution bundler --esModuleInterop shared/dentalCalculator/index.ts
```

## Deliberately limited scope

No matched live insurance offer, group quote, real provider lookup, automatic network confirmation, unverified specialist exception, stop-loss, reserves, tax advantage, reimbursement service, underwriting or clinical prediction is manufactured. ASO is per life; collected employee contributions are capped at modeled claims + ASO per representative membership. Equal-budget allowance uses each tier's average current employer budget, not each family's future need, and unused allowance is not spending.

Household repair/major presets become routine after year one unless `futureCare` is entered. Custom procedure lists apply in year one only; future custom dated baskets are not in the stable input contract. Workforce mix/enrollment stays fixed; ages advance for cleaning eligibility, while initial premium family-rating ages stay fixed as disclosed. Already-met deductible entries apply to each person in the current policy only, not newly bought alternatives. Optional actual aggregate-claims-history mode and state-distribution modeling are not present in the stable interface and are not implemented as fake controls.

UI, browser interactions, state serialization, CSV/PDF and browser QA are separate integration units and were not claimed as tested by this engine suite.
