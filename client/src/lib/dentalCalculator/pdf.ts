import { PRODUCT, SOURCE_REGISTER } from "@shared/dentalCalculator/data";
import type { CalculatorSnapshot, FeeGroup } from "@shared/dentalCalculator/types";
import { eligibilityNotes, exportSelection, fiveYearTotal, moneyText, YEAR_FIELDS } from "./exports";

const STATIC_ASSETS = ["/calculator-assets/poppins-regular.ttf", "/calculator-assets/poppins-semibold.ttf", "/images/dentasmart_logo_official.png"] as const;
/** The only network reads in this module: fixed, same-origin public branding bytes. Never send scenario data. */
async function asset(path: typeof STATIC_ASSETS[number]): Promise<Uint8Array> {
  const response = await fetch(path, { mode: "same-origin", credentials: "omit", redirect: "error", referrerPolicy: "no-referrer" });
  if (!response.ok) throw new Error(`PDF branding asset unavailable (${path}). Please retry or download the CSV/JSON instead.`);
  if (response.url && typeof location !== "undefined" && new URL(response.url, location.href).origin !== location.origin) throw new Error("PDF branding must load from this website only");
  const data = new Uint8Array(await response.arrayBuffer());
  if (!data.length || data.length > 12 * 1024 * 1024) throw new Error("PDF branding asset is empty or too large");
  return data;
}
/** Export text and tables, not screenshots or a print dialog. All monetary totals come from the supplied frozen snapshot. */
export async function exportPdf(snapshot: CalculatorSnapshot): Promise<Uint8Array> {
  const [{ PDFDocument, rgb }, fontkitModule, branding] = await Promise.all([
    import("pdf-lib"), import("@pdf-lib/fontkit"), Promise.all(STATIC_ASSETS.map(asset)),
  ]);
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkitModule.default);
  let regular: Awaited<ReturnType<typeof pdf.embedFont>>;
  let bold: Awaited<ReturnType<typeof pdf.embedFont>>;
  let logo: Awaited<ReturnType<typeof pdf.embedPng>>;
  try {
    [regular, bold, logo] = await Promise.all([pdf.embedFont(branding[0], { subset: true }), pdf.embedFont(branding[1], { subset: true }), pdf.embedPng(branding[2])]);
  } catch { throw new Error("Unable to embed the official PDF font/logo. Please retry or download CSV/JSON instead."); }
  pdf.setTitle("DentaSmart | Dental benefits comparison"); pdf.setAuthor("DentaSmart");
  pdf.setSubject("Local planning estimate; base case and separate hypothetical sensitivity");
  pdf.setCreationDate(new Date(snapshot.createdAt)); pdf.setModificationDate(new Date(snapshot.createdAt));
  const blue = rgb(0.035, 0.22, 0.38), teal = rgb(0, 0.43, 0.47), ink = rgb(0.12, 0.17, 0.22), muted = rgb(0.35, 0.4, 0.45), pale = rgb(0.94, 0.97, 0.98), line = rgb(0.81, 0.87, 0.9);
  const W = 612, H = 792, M = 38, WIDTH = W - M * 2, BOTTOM = 45;
  let page: ReturnType<typeof pdf.addPage>; let y = 0; let currentSection = "";
  const text = (value: unknown): string => String(value ?? "Unknown").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, " ").normalize("NFC");
  const characterSet = new Set(regular.getCharacterSet());
  // Line breaks are layout instructions, not missing font glyphs.
  const plain = (value: unknown): string => Array.from(text(value)).map(char => /[\r\n]/.test(char) ? char : char === "\t" ? " " : characterSet.has(char.codePointAt(0)!) ? char : "?").join("");
  function wrap(value: unknown, width: number, size = 9, strong = false): string[] {
    const font = strong ? bold : regular; const output: string[] = [];
    for (const paragraph of plain(value).split(/\r?\n/)) {
      let current = "";
      for (const word of paragraph.split(/\s+/)) {
        if (!word) continue;
        const trial = current ? `${current} ${word}` : word;
        if (font.widthOfTextAtSize(trial, size) <= width) { current = trial; continue; }
        if (current) { output.push(current); current = ""; }
        let piece = "";
        for (const char of word) {
          if (piece && font.widthOfTextAtSize(piece + char, size) > width) { output.push(piece); piece = char; }
          else piece += char;
        }
        current = piece;
      }
      output.push(current);
    }
    return output.length ? output : [""];
  }
  function newPage(title: string, subtitle = "") {
    page = pdf.addPage([W, H]); currentSection = title;
    page.drawRectangle({ x: 0, y: H - 8, width: W, height: 8, color: teal });
    const scale = Math.min(138 / logo.width, 32 / logo.height);
    page.drawImage(logo, { x: M, y: H - 56, width: logo.width * scale, height: logo.height * scale });
    page.drawText("Better Teeth. Lower Costs", { x: W - M - bold.widthOfTextAtSize("Better Teeth. Lower Costs", 8), y: H - 41, size: 8, font: bold, color: teal });
    y = H - 82;
    paragraph(title, 18, true, blue, 5);
    if (subtitle) paragraph(subtitle, 8.5, false, muted, 9);
  }
  function ensure(height: number) { if (y - height < BOTTOM) newPage(`${currentSection.replace(/ \(continued\)$/, "")} (continued)`); }
  function paragraph(value: unknown, size = 9, strong = false, color = ink, gap = 7) {
    for (const row of wrap(value, WIDTH, size, strong)) {
      ensure(size * 1.45 + gap); page.drawText(row, { x: M, y: y - size, size, font: strong ? bold : regular, color }); y -= size * 1.45;
    }
    y -= gap;
  }
  function heading(value: string) { ensure(32); paragraph(value, 11, true, teal, 7); }
  function table(headers: string[], data: unknown[][], widths: number[], size = 8) {
    const lineHeight = size * 1.35;
    const cellLines = (cells: unknown[], header = false) => cells.map((cell, index) => wrap(cell, widths[index] - 12, size, header));
    const headerLines = cellLines(headers, true);
    const heightOf = (lines: string[][]) => Math.max(...lines.map(rows => rows.length)) * lineHeight + 8;
    const draw = (lines: string[][], header: boolean) => {
      const height = heightOf(lines);
      if (header) page.drawRectangle({ x: M, y: y - height, width: WIDTH, height, color: pale });
      let x = M;
      lines.forEach((rows, index) => {
        rows.forEach((row, j) => page.drawText(row, { x: x + 6, y: y - 4 - size - j * lineHeight, size, font: header ? bold : regular, color: header ? blue : ink }));
        x += widths[index];
      });
      page.drawLine({ start: { x: M, y: y - height }, end: { x: W - M, y: y - height }, thickness: 0.4, color: line });
      y -= height;
    };
    const continueTable = () => { newPage(`${currentSection.replace(/ \(continued\)$/, "")} (continued)`); draw(headerLines, true); };
    ensure(heightOf(headerLines) + lineHeight + 8);
    draw(headerLines, true);
    for (const row of data) {
      const lines = cellLines(row);
      // Keep ordinary rows intact; exceptionally long user text can span pages at the same readable size.
      if (y - heightOf(lines) < BOTTOM) continueTable();
      const count = Math.max(...lines.map(rows => rows.length));
      for (let offset = 0; offset < count;) {
        const capacity = Math.floor((y - BOTTOM - 8) / lineHeight);
        if (capacity < 1) { continueTable(); continue; }
        const end = Math.min(count, offset + capacity);
        draw(lines.map(rows => rows.slice(offset, end)), false);
        offset = end;
        if (offset < count) continueTable();
      }
    }
    y -= 10;
  }
  const input = snapshot.document.scenario; const selected = exportSelection(snapshot); const { baseline, before, after, bridge } = selected;
  const selectedRow = selected.selected;
  const scope = `Year 1 | same planned dental work | base case: 0% AI care savings | ${selected.perspective} perspective`;
  newPage("Your dental benefits comparison", scope);
  paragraph(selected.headline, 19, true, teal, 8);
  paragraph(`${baseline?.name ?? "Starting point unavailable"} compared with ${selectedRow?.name ?? "Selected option unavailable"}.`, 10, true);
  paragraph("This report respects the selected comparison; it does not imply that a manual selection was recommended.", 8, false, muted);
  table(["Who pays", "Starting point", "Selected option", "Annual savings (+) / added cost (-)"], [
    ["Employer", moneyText(before?.employerCost), moneyText(after?.employerCost), moneyText(bridge?.employerSavings)],
    ["Members / employees and families", moneyText(before?.memberCost), moneyText(after?.memberCost), moneyText(bridge?.memberSavings)],
    ["Together", moneyText(before?.combinedCost), moneyText(after?.combinedCost), moneyText(bridge?.combinedSavings)],
  ], [148, 115, 115, 158], 8.4);
  if (after?.availability === "unmatched") paragraph("The selected insurance design is an unmatched illustration. Its example costs are shown for review, but no matched-offer savings claim or recommendation is available.", 8.4, true, teal);
  if (bridge && bridge.employerSavings > 0 && bridge.memberSavings < 0) paragraph("The employer saves, but employees pay more. This is a cost shift.", 10, true, blue);
  else if (bridge && bridge.memberSavings > 0 && bridge.employerSavings < 0) paragraph("Members save while employer funding rises. This is a change in who pays, not an extra combined saving.", 9, true);
  if (input.audience === "employer" && before) {
    const enrolled = before.individualMemberships + before.familyMemberships;
    if (enrolled > 0 && bridge) paragraph(`Average annual change per enrolled membership: employer ${moneyText(bridge.employerSavings / enrolled)}; members ${moneyText(bridge.memberSavings / enrolled)}. An aggregate average does not mean every family saves.`, 8.4);
    paragraph(`Modeled enrollment: ${before.individualMemberships} individual memberships + ${before.familyMemberships} family memberships = ${enrolled} memberships; ${before.coveredLives} covered lives. Fractional expected counts are retained.`, 8.2);
  }
  heading("Eligibility, billing and access");
  for (const note of eligibilityNotes(snapshot).slice(0, 6)) paragraph(note, 8.2, false, ink, 5);
  paragraph("Verify the exact network, accepting-new-patient status, needed procedures, written fees, excluded extras and reimbursement timing before changing coverage.", 8.3, true, teal);

  newPage("See the exact savings math", "Year 1 base case | authoritative engine cash flows | USD | positive savings mean lower cost");
  table(["Cash-flow component", "Starting point", "Selected option"], YEAR_FIELDS.map(({ key, label }) => [label, moneyText(before?.[key] as number | null), moneyText(after?.[key] as number | null)]), [258, 139, 139], 8);
  heading("Where does the cost change come from?");
  if (bridge) {
    table(["Engine bridge term", "Before", "After", "Signed change"], [
      ["Plan costs after insurance payments", moneyText(bridge.financing.before), moneyText(bridge.financing.after), moneyText(bridge.financing.change)],
      ["Price of the same dental work", moneyText(bridge.care.before), moneyText(bridge.care.after), moneyText(bridge.care.change)],
      ["DentaSmart membership", moneyText(bridge.membership.before), moneyText(bridge.membership.after), moneyText(bridge.membership.change)],
      ["Employer help (member bridge)", moneyText(bridge.employerHelp.before), moneyText(bridge.employerHelp.after), moneyText(bridge.employerHelp.change)],
    ], [221, 105, 105, 105], 8);
    paragraph(`Combined savings: ${moneyText(bridge.financing.change)} + ${moneyText(bridge.care.change)} + ${moneyText(bridge.membership.change)} = ${moneyText(bridge.combinedSavings)}. Member savings: combined savings ${moneyText(bridge.combinedSavings)} + changed employer help ${moneyText(bridge.employerHelp.change)} = ${moneyText(bridge.memberSavings)}.`, 8.3, true);
    paragraph("The bridge is an algebraic explanation, not insurer profit. Insured financing = premium + ASO - insurer payments; care = patient bills + insurer payments. Self-insured financing = ASO and care includes employer-paid claims. Employer allowances and premium support are transfers, not extra combined savings.", 8);
  } else paragraph("A complete priced bridge is unavailable. Unknown, ineligible or unmatched costs must not be shown as $0 or as savings. For an HMO with unknown plan/provider payments, premiums/copays are the relevant decomposition; no insurer claims are invented.", 9);
  paragraph("Member total + employer total = combined total. Rounded display terms can differ by a cent; the CSV retains exact engine numbers. Do not add insurance claims a second time to premiums.", 8, false, muted);

  newPage("All plans at a glance", "Year 1 base case | USD | unmatched examples are not available local offers | null is not zero");
  table(["Option / matching status", "Members", "Employer", "Together", "Payment / discount limit"], snapshot.base.rows.map(row => {
    const year = row.years[0];
    // The shared annual/per-person caveat belongs in one legend, not every insurer row.
    const limit = row.limitLabel.replace(/^Insurer payment cap: (\S+) per person \(stages may apply\)$/, "$1 insurer cap");
    return [
      `${row.name}\n${year?.availability ?? "missing"}${year?.priced ? "" : "; NOT PRICED"}`,
      moneyText(year?.memberCost), moneyText(year?.employerCost), moneyText(year?.combinedCost), limit,
    ];
  }), [161, 85, 85, 85, 120], 8);
  paragraph("Insurer caps are annual per person; policy-year stages and coverage limits may apply. Discount use is not an insurer payment or free treatment.", 8);
  paragraph("Unmatched insurance examples are not available-offer recommendations; family premiums may be estimates. CSV includes every row/year's fees, payments, allowances, pricing status and price basis. Benefit members pay dentists directly; app-only pays no treatment bills. Employer allowances change who pays, not the total.", 8);

  newPage("Five-year planning and AI sensitivity", "Each year is independently calculated; no year-one-times-five shortcut | base recommendation is unchanged by AI");
  const years = baseline?.years ?? selectedRow?.years ?? [];
  const comparableYear = (index: number) => {
    const start = baseline?.years[index], option = selectedRow?.years[index];
    return !!(start?.priced && option?.priced && option.availability === "eligible" && start[selected.key] != null && option[selected.key] != null);
  };
  table(["Year", "Base starting member / employer", "Base selected member / employer", "Together starting / selected", "Selected-perspective savings"], years.map((year, index) => {
    const start = baseline?.years[index], option = selectedRow?.years[index];
    return [year.year, `${moneyText(start?.memberCost)} / ${moneyText(start?.employerCost)}`, `${moneyText(option?.memberCost)} / ${moneyText(option?.employerCost)}`, `${moneyText(start?.combinedCost)} / ${moneyText(option?.combinedCost)}`, moneyText(comparableYear(index) ? start![selected.key]! - option![selected.key]! : null)];
  }), [30, 132, 132, 132, 110], 7.4);
  table(["All options: five independently priced years", "Members", "Employer", "Together"], snapshot.base.rows.map(row => [row.name, moneyText(fiveYearTotal(row, "memberCost")), moneyText(fiveYearTotal(row, "employerCost")), moneyText(fiveYearTotal(row, "combinedCost"))]), [206, 110, 110, 110], 7.3);
  const selectedFive = fiveYearTotal(selectedRow, selected.key); const startFive = fiveYearTotal(baseline, selected.key);
  const comparableFive = baseline?.years.length === 5 && selectedRow?.years.length === 5 && Array.from({ length: 5 }, (_, index) => comparableYear(index)).every(Boolean);
  paragraph(`Five-year ${selected.perspective} savings: ${moneyText(comparableFive && startFive !== null && selectedFive !== null ? startFive - selectedFive : null)}. Growth assumptions are planning inputs, not price locks.`, 9, true, teal);
  if (!comparableFive) paragraph("Unmatched, ineligible or unpriced selected years have no available-offer savings claim. Priced illustrative cost totals remain visible; they are not recommendations.", 8, true, teal);
  paragraph("Each displayed year is a full 12-month planning year. Enrollment and the employer care mix are fixed for aggregate planning; they do not imply the same people need repeat procedures. Household follow-up uses each member's specified future care. No tax, investment or medical-outcome savings are assumed.", 8);

  newPage("Dental work and separate AI what-if", "Year 1 actual engine fee groups | optional AI sensitivity does not change base recommendations");
  heading("Separate optional AI what-if | hypothetical, not a forecast");
  if (snapshot.whatIf) {
    const hypothetical = exportSelection(snapshot, snapshot.whatIf);
    paragraph(`Assumed reduction in repair and gum-care spending: ${input.aiWhatIf.reductionPercent}%. Selected year-one ${selected.perspective} cost: base ${moneyText(after?.[selected.key])}; hypothetical ${moneyText(hypothetical.after?.[selected.key])}. Hypothetical annual savings versus that case's starting point: ${moneyText(hypothetical.savings)}.`, 8.5);
    const hBase = hypothetical.baseline, hOption = hypothetical.selected;
    paragraph(`Hypothetical five-year totals: starting ${moneyText(fiveYearTotal(hBase, selected.key))}; selected ${moneyText(fiveYearTotal(hOption, selected.key))}. Base totals and recommendation above remain unchanged. All rows/years and both cases are in CSV.`, 8.5);
  } else paragraph("AI savings what-if is off. Base estimates use 0% AI-driven care savings. No AI preference is monetized.", 8.5);
  paragraph("The sensitivity reduces only nonpreventive expense before recalculating claims, deductibles, caps and allowances. It does not change contracted unit fees, routine care, premiums, ASO or membership fees, and is not measured DentaSmart performance or guaranteed clinical savings.", 8);
  paragraph("Personal AI Dentist value: dentist-reviewed assessment reports, monitoring, risk awareness, Treatment Plan Review, Dr. Din, portable family histories, weekly tips and reminders. Dr. Din is your Personal AI Dentist, available 24/7. It uses dentistry knowledge and your available dental history, analysis and reports to help explain your oral health. Dr. Din responses are AI-generated and not individually dentist-reviewed. Nonfinancial value is not a cash credit.", 8);

  heading("Actual dental work | starting point / selected option");
  const groups = before?.feeGroups ?? [];
  if (groups.length || after?.feeGroups.length) {
    const remaining = (after?.feeGroups ?? []).slice();
    const pairs: { start?: FeeGroup; option?: FeeGroup }[] = groups.map(start => {
      const index = remaining.findIndex(item => item.code === start.code && item.quantity === start.quantity && item.normalUnitFee === start.normalUnitFee && item.growthFactor === start.growthFactor && item.expenseFactor === start.expenseFactor);
      return { start, option: index < 0 ? undefined : remaining.splice(index, 1)[0] };
    });
    remaining.forEach(option => pairs.push({ option }));
    table(["Procedure / normal unit", "Exact quantity (start / selected)", "Applied unit (start / selected)", "Charged total (start / selected)"], pairs.map(({ start, option }) => {
      const group = start ?? option!;
      return [`${group.code}: ${group.name}\nNormal ${moneyText(group.normalUnitFee)}`, `${start?.quantity ?? "unknown"} / ${option?.quantity ?? "unknown"}`, `${moneyText(start?.appliedUnitFee)} / ${moneyText(option?.appliedUnitFee)}`, `${moneyText(start?.chargedTotal)} / ${moneyText(option?.chargedTotal)}`];
    }), [160, 126, 118, 132], 7.6);
    paragraph("Quantities are exact expected counts, not rounded employee facts. Actual growth/expense factors and every fee group are in CSV. Unknown is not free treatment.", 7.7);
  } else paragraph("No priced fee groups: either no planned treatment or missing/ineligible prices; inspect row status.", 8);
  const first = before?.claimAudit[0];
  if (first) paragraph(`First actual starting claim ${first.code}: quantity ${first.quantity}; weight ${first.cohortWeight}; allowed ${moneyText(first.allowed)}; deductible ${moneyText(first.deductibleApplied)}; share ${first.share}; cap room ${moneyText(first.capRoom)}; paid ${moneyText(first.insurerPaid)}; patient ${moneyText(first.patientBill)}; waiting ${first.waiting}; excluded ${first.excluded}. CSV contains every actual ledger entry.`, 7.6);
  paragraph(`Policy year ${input.currentPolicyYear}; waits finished ${input.waitingPeriodsFinished}; needed month ${input.neededMonth}. Deductible already met ${moneyText(input.deductibleAlreadyMet)}; lifetime deductible already met ${moneyText(input.lifetimeDeductibleAlreadyMet)}. Frequency/lifetime limits and all five-year claims are in CSV.`, 7.8);

  newPage("Assumptions, commercial terms and sources", `Document version ${snapshot.document.version} | data ${snapshot.base.dataVersion} | created ${snapshot.createdAt}`);
  heading("Current commercial prices | not a group quote");
  paragraph(`App-only: individual ${moneyText(PRODUCT.appIndividualAnnual)}/year; family ${moneyText(PRODUCT.appFamilyAnnual)}/year for up to ${PRODUCT.includedFamilyMembers} total people; each additional app family member ${moneyText(PRODUCT.appAdditionalMemberAnnual)}/year. Benefit: individual ${moneyText(PRODUCT.benefitIndividualAnnual)}/year or ${moneyText(PRODUCT.benefitIndividualMonthly)}/month; family ${moneyText(PRODUCT.benefitFamilyAnnual)}/year or ${moneyText(PRODUCT.benefitFamilyMonthly)}/month for up to ${PRODUCT.includedFamilyMembers}. Monthly Benefit billing has no 12-month commitment. Comparisons assume 12 months of use. No established Benefit add-on rate for person five onward. Dentist fees are additional.`, 8.2);
  if (input.benefitFullFamilyQuote) paragraph(`Advisor full-family quote: ${moneyText(input.benefitFullFamilyQuote.annual)} annually; ${input.benefitFullFamilyQuote.sourceDate}; ${input.benefitFullFamilyQuote.sourceUrl}. Verify ongoing validity and eligibility.`, 8);
  paragraph(`Annual growth: premiums/ASO ${input.growth.premiumPercent}%; treatment ${input.growth.treatmentPercent}%; membership ${input.growth.membershipPercent}%; payment caps ${input.growth.capPercent}%. Funding: ${input.funding}; fee schedule: ${input.feeSchedule}. Household later-year care follows each member's inputs; employer care mix is a stable aggregate annual scenario, not repeated personal procedures.`, 8);
  const workforce = input.workforce;
  if (input.audience === "employer") paragraph(`Contributions: insurance ${workforce.insuranceSupportMode}; individual ${workforce.insuranceContributionIndividualPercent}%, family ${workforce.insuranceContributionFamilyPercent}% or monthly help ${moneyText(workforce.insuranceIndividualMonthlyHelp)}/${moneyText(workforce.insuranceFamilyMonthlyHelp)}; membership ${workforce.membershipContributionPercent}%. ASO ${moneyText(workforce.asoMonthlyPerLife)}/life/month; employee contribution ${moneyText(workforce.employeeMonthlyContribution)}/month. Allowance ${workforce.allowanceMode}; custom ${moneyText(workforce.customAllowance)}; allowance growth ${workforce.allowanceGrowthPercent}%.`, 7.9);
  const warnings = Array.from(new Set([...snapshot.base.warnings, ...snapshot.base.recommendation.cautions]));
  if (warnings.length) paragraph(`Important constraints: ${warnings.join(" ")}`, 7.8);
  heading("Source register | dates and scope matter");
  // Cite the selected comparison here; every other illustrative option's full register stays in CSV and on screen.
  const usedIds = new Set([baseline, selectedRow].flatMap(row => row ? [...row.sourceIds, ...row.years.flatMap(year => year.sourceIds)] : []));
  const sources = SOURCE_REGISTER.filter(source => usedIds.has(source.id) || ["product:approved", "fees:historical"].includes(source.id));
  const listed = sources.length ? sources : SOURCE_REGISTER;
  for (const source of listed) paragraph(`${source.title} | ${source.publisher} | checked ${source.checkedDate} | ${source.status}.${source.url ? ` ${source.url}` : ` ${source.scope}`}`, 7.5, false, ink, 5);
  paragraph("Complete source register: https://dentasmart.ai/us/compare-dental-costs/. Open your comparison, then Insurance examples, fee sources and assumptions. The CSV includes all loaded source records, scopes and affected fields.", 7.8);
  paragraph("Source scopes, affected fields, historical dates, public-fee cautions and all assumptions are reproduced in the CSV source register. National and provider-specific samples are budgets, not a local quote. Historical carrier designs may differ by state and policy year.", 7.8);
  const supplied = Object.entries(input.policyOverrides).filter(([, policy]) => !!policy.sourceUrl);
  for (const [id, policy] of supplied) paragraph(`Input policy ${id}: ${policy.verified ? "user-entered verified quote" : "unverified assumption"}; ${policy.sourceDate ?? "date missing"}; ${policy.sourceUrl}. User provenance is not an independent verification by DentaSmart.`, 7.2);
  paragraph("Historical/new insurance rows do not establish carrier availability, age/ZIP eligibility, exact implant coverage or current group terms. Frequency/repeat-work modeling is limited. Read the source policy, confirm exact fees and keep a local JSON/CSV backup. No scenario data was transmitted to generate this PDF.", 7.5, true, teal);
  const pages = pdf.getPages();
  pages.forEach((item, index) => {
    item.drawLine({ start: { x: M, y: 33 }, end: { x: W - M, y: 33 }, thickness: 0.5, color: line });
    item.drawText(`DentaSmart | USD planning estimates | ${snapshot.createdAt.slice(0, 10)}`, { x: M, y: 20, size: 7, font: regular, color: muted });
    const counter = `${index + 1} / ${pages.length}`;
    item.drawText(counter, { x: W - M - regular.widthOfTextAtSize(counter, 7), y: 20, size: 7, font: regular, color: muted });
  });
  return pdf.save();
}
