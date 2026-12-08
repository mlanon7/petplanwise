#!/usr/bin/env node
/* Growth plan phase 3 (DS1, DS2): replace the 2021 ASPCA and unsourced base
   costs with 2024-or-later sources, or label them as our estimates with the
   basis written out; source the insurance life-stage premiums; correct the
   ACL, C-section and yearly vaccine procedure rows to the CareCredit figures.
   All figures were read on the cited pages on 2026-12-07 (research notes in
   the phase 3 session scratchpad).

   Part 1 edits base-costs.csv (adds a source_note column),
   insurance-monthly-premium.csv (adds source_note) and procedures.csv.
   Each target row must match its old text exactly, or the script stops.
   Part 2 (pages) lives in sync-fresh-sources-pages-2026-12.js, which reads
   the engine after part 1 has run.

   Usage: node scripts/apply-fresh-sources-2026-12.js [--dry] */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const ROOT = path.resolve(__dirname, ".."), DRY = process.argv.includes("--dry");
const REV = "2026-12";
const CSV = f => path.join(ROOT, "assets/data/csv", f);

const CC_COSTS = "https://www.carecredit.com/vetmed/costs/";
const CC_CAT = "https://www.carecredit.com/well-u/pet-care/costs-of-owning-a-cat/";
const CC_BOARD = "https://www.carecredit.com/well-u/pet-care/pet-boarding-cost/";
const CC_GROOM = "https://www.carecredit.com/well-u/pet-care/dog-grooming-cost/";
const CC_CSEC = "https://www.carecredit.com/well-u/pet-care/dog-c-section-cost/";
const III = "https://www.iii.org/fact-statistic/facts-statistics-pet-ownership-and-insurance";
const PETPLACE = "https://www.petplace.com/article/dogs/pet-behavior-training/professional-dog-training-cost";
const THURSTON = "https://www.thurstoncountywa.gov/departments/auditor/licensing-services/license-your-pet";
const INSURIFY = "https://insurify.com/pet-insurance/average-pet-insurance-cost/";
const CHK = "Checked 2026-12-07.";

/* ---------- base-costs.csv: [species, category, old "low,typical,high,url", new low, typical, high, url, note] ---------- */
const BASE = [
  ["dog", "vaccines", "80,150,300,", 77, 150, 203, CC_COSTS,
    `Same figures as procedures.csv vaccines_dog_year: sums of CareCredit national per-vaccine averages (2025 Synchrony cost study; source_url). Low 77 = DHPP 42 + rabies 35; typical 150 adds leptospirosis 34 and Bordetella 39; high 203 adds canine influenza 53. Assumes every vaccine is given every year; rabies and DHPP are often on 3-year schedules. ${CHK}`],
  ["dog", "preventatives", "120,240,420,https://www.aspca.org/sites/default/files/pet_care_costs.pdf", 564, 708, 1296, CC_COSTS,
    `Typical 708 = CareCredit national monthly averages for flea/tick ($36) plus heartworm prevention ($23) x 12 (2025 Synchrony cost study; source_url). Range: CareCredit's per-product ranges on its dog cost page (flea/tick $29-$66; heartworm $18-$42) read as monthly x 12; that reading is our estimate. These are vet-clinic prices; generic or non-clinic products cost less. ${CHK}`],
  ["dog", "grooming", "0,240,1200,https://www.aspca.org/sites/default/files/pet_care_costs.pdf", 0, 240, 1200, CC_GROOM,
    `Our estimate. No 2024-or-later source gives an annual dog grooming total. CareCredit (2025-11) lists PetSmart base prices: bath $30 and nail trim $12 (source_url); six bath-and-trim visits = $252. At-home supplies $9-$49 a month (CareCredit dog cost page 2026-01). Also checked: Synchrony 2025 Lifetime of Care and APPA via iii.org (no grooming line). ${CHK}`],
  ["dog", "training", "0,150,900,https://www.aspca.org/sites/default/files/pet_care_costs.pdf", 0, 150, 900, PETPLACE,
    `Our estimate. CareCredit and Synchrony 2025 name training as a cost but give no figure; APPA via iii.org has no training line. PetPlace (2025-11): group program $150-$300; private $70-$150 a session (source_url). Typical = one group program; high = six private sessions at $150. ${CHK}`],
  ["dog", "boarding", "0,240,900,", 0, 240, 900, CC_BOARD,
    `Our estimate. CareCredit (2026-03; 2025 Synchrony cost study): dog boarding $33-$185 a night; mid-range $47 (source_url). Typical = 5 nights at $47 = $235; high = about 5 nights at $185. Low 0 = no boarding. ${CHK}`],
  ["dog", "supplies", "80,180,420,", 80, 180, 420, III,
    `Our estimate. No 2024-or-later source gives an annual recurring-supplies total. Pieces: APPA 2024-25 toys $37 a year (iii.org; source_url); CareCredit waste bags $6-$19 a month and toys $10-$200. Synchrony 2025 Lifetime of Care has no category lines. ${CHK}`],
  ["dog", "license", "10,20,40,https://www.aspca.org/sites/default/files/pet_care_costs.pdf", 10, 20, 40, THURSTON,
    `Our estimate. No national figure exists; fees are set locally. Examples: Thurston County WA $16 altered and $28 unaltered (2025; source_url); Washoe County NV $16 and $30 (2025). Range covers altered to unaltered. ${CHK}`],
  ["cat", "litter", "120,210,480,https://www.aspca.org/sites/default/files/pet_care_costs.pdf", 180, 210, 900, CC_CAT,
    `CareCredit (2026-01): litter $15-$75 a month = $180-$900 a year (source_url). Typical 210 is our estimate inside that range. ${CHK}`],
  ["cat", "vaccines", "60,100,220,", 65, 98, 160, CC_COSTS,
    `Same figures as procedures.csv vaccines_cat_year: sums of CareCredit national per-vaccine averages (2025 Synchrony cost study; source_url). Low 65 = FVRCP 34 + rabies 31; typical 98 adds FeLV 33; high 160 adds Bordetella 34 and chlamydia 28. Assumes every vaccine is given every year. ${CHK}`],
  ["cat", "preventatives", "80,160,280,https://www.aspca.org/sites/default/files/pet_care_costs.pdf", 240, 348, 960, CC_COSTS,
    `Typical 348 = CareCredit national average for clinic topical flea/tick drops $29 a month x 12 (2025 Synchrony cost study; source_url). Range: CareCredit's cat cost page lists preventatives at $20-$80 without a period; reading it as monthly x 12 is our estimate. Indoor cats on no prevention spend less. ${CHK}`],
  ["cat", "dental", "0,100,600,https://www.aspca.org/sites/default/files/pet_care_costs.pdf", 0, 100, 719, CC_CAT,
    `CareCredit (2026-01): dental checkups, extractions and cleanings $59-$719, with no period given (source_url); reading it as a yearly range is our estimate. Low 0 = no dental work that year; typical 100 is our estimate (a cleaning is not needed every year). ${CHK}`],
  ["cat", "supplies", "60,120,280,", 60, 120, 280, III,
    `Our estimate for recurring supplies after year one. APPA 2024-25 toys $25 a year (iii.org; source_url); CareCredit first-year supplies $330-$1100 are mostly one-time items. ${CHK}`],
  ["cat", "grooming", "0,60,300,", 0, 60, 600, CC_CAT,
    `CareCredit (2026-01): grooming $0-$50 a month = $0-$600 a year; high = monthly salon (source_url). Typical 60 is our estimate (most cats are groomed at home). ${CHK}`],
];

/* ---------- insurance-monthly-premium.csv ---------- */
const INS = [
  ["dog", "puppy", "31,56,89,", 34, 61, 97, INSURIFY,
    `Our estimate: the adult row (NAPHIA 2026 average) x 0.87; the puppy/adult ratio of Insurify's 2026 quote medians ($40/$46; source_url). Embrace 1-year/3-year quotes also give 0.87 (CNBC Select 2026-04). ${CHK}`],
  ["dog", "senior", "78,117,195,", 82, 147, 235, INSURIFY,
    `Our estimate: the adult row (NAPHIA 2026 average) x 2.10; the median of published senior/adult ratios: Embrace 1.75 and Spot 2.10 (CNBC Select 2026-04); Insurify 2.52 (2026-05; source_url). ${CHK}`],
  ["cat", "kitten", "16,27,47,", 16, 27, 47, "",
    `Our estimate: NAPHIA 2026 average ($435 a year; the adult row) x 0.75; the factor in our May 2026 table scaled by NAPHIA 435/386. Published kitten/adult ratios range 0.70-1.00 (CNBC Select 2026-04 Spot and Embrace; Insurify 0.95 2026-05). ${CHK}`],
  ["cat", "senior", "38,68,107,", 38, 68, 107, "",
    `Our estimate: NAPHIA 2026 average x 1.89; the factor in our May 2026 table scaled by NAPHIA 435/386. Published senior/adult ratios range 1.50-2.82 (CNBC Select 2026-04; Insurify 2026-05). ${CHK}`],
];

/* ---------- procedures.csv: [key, old "low,typical,high", new low, typical, high, url or null (keep), note] ---------- */
const PROC = [
  ["acl_surgery", "2000,4500,7500", 2793, 3525, 6417, null,
    `CareCredit (2026-04) from the 2025 Synchrony Average Procedural Cost Study: TPLO; national average $3525; state averages $2793 to $6417 (source_url). Extracapsular repair can cost less than the low. ${CHK}`],
  ["c_section_planned", "700,1300,2000", 974, 1229, 2226, null,
    `CareCredit (2026-03) from the 2025 Synchrony cost study: preplanned dog C-section average $1229; range $974 to $2226 (source_url). ${CHK}`],
  ["c_section_emergency", "1500,2500,4000", 1500, 2500, 4000, CC_CSEC,
    `Our estimate: no source we checked prices an emergency C-section. CareCredit (2026-03) gives the planned average $1229 (range $974 to $2226) and says an emergency C-section may cost more (source_url); the ACVS small-animal pages give no prices. Low set above the planned average. ${CHK}`],
  ["vaccines_dog_year", "80,190,300", 77, 150, 203, null,
    `Sum of CareCredit national per-vaccine averages (2025 Synchrony cost study; source_url): low = DHPP 42 + rabies 35; typical adds leptospirosis 34 and Bordetella 39; high adds canine influenza 53. ${CHK}`],
  ["vaccines_cat_year", "60,110,160", 65, 98, 160, null,
    `Sum of CareCredit national per-vaccine averages (2025 Synchrony cost study; source_url): low = FVRCP 34 + rabies 31; typical adds FeLV 33; high adds Bordetella 34 and chlamydia 28. ${CHK}`],
];

// Notes are written unquoted, so they must not contain a comma, quote or newline.
for (const r of [...BASE, ...INS, ...PROC]) assert(!/[,"\r\n]/.test(r[r.length - 1]), "note needs quoting: " + r[r.length - 1].slice(0, 60));

function editTable(file, keyCols, rows, addNote) {
  const text = fs.readFileSync(CSV(file), "utf8"), eol = /\r\n/.test(text) ? "\r\n" : "\n";
  const lines = text.split(eol), head = lines[0].split(",");
  assert.deepStrictEqual(head.slice(-2), ["source_url", "last_reviewed"], file + ": unexpected header");
  const out = [addNote ? lines[0] + ",source_note" : lines[0]], done = new Set();
  for (const line of lines.slice(1)) {
    if (!line) { out.push(line); continue; }
    const k = line.split(",").slice(0, keyCols).join(","), r = rows.find(x => x.slice(0, keyCols).join(",") === k);
    if (!r) { out.push(addNote ? line + "," : line); continue; }
    const [lo, ty, hi, url, note] = r.slice(keyCols + 1);
    const old = k + "," + r[keyCols] + ",";
    assert(line.startsWith(old) && /,\d{4}-\d{2}$/.test(line), file + ": row " + k + " is not " + old);
    out.push([k, lo, ty, hi, url, REV, note].join(","));
    done.add(k);
  }
  assert.strictEqual(done.size, rows.length, file + ": " + rows.length + " rows expected, " + done.size + " found");
  return out.join(eol);
}

function editProcedures() {
  const text = fs.readFileSync(CSV("procedures.csv"), "utf8"), eol = /\r\n/.test(text) ? "\r\n" : "\n";
  const lines = text.split(eol);
  assert.strictEqual(lines[0], "key,name,low,typical,high,species,emergency_note,source_url,last_reviewed,group,source_note");
  let n = 0;
  const out = lines.map(line => {
    const r = PROC.find(p => line.startsWith(p[0] + ","));
    if (!r) return line;
    const [key, oldNums, lo, ty, hi, url, note] = r;
    // key,name (maybe quoted),low,typical,high,species,emergency_note,source_url,last_reviewed,group,source_note
    const m = line.match(/^([^,]+,(?:"[^"]*"|[^,]*)),(\d+,\d+,\d+),([^,]*),([^,]*),([^,]*),(\d{4}-\d{2}),([^,]*),(.*)$/);
    assert(m && m[2] === oldNums, "procedures.csv: row " + key + " is not " + oldNums);
    assert.strictEqual(m[8], "", "procedures.csv: row " + key + " already has a source_note");
    n++;
    return [m[1], lo + "," + ty + "," + hi, m[3], m[4], url === null ? m[5] : url, REV, m[7], note].join(",");
  });
  assert.strictEqual(n, PROC.length, "procedures.csv: " + PROC.length + " rows expected, " + n + " found");
  return out.join(eol);
}

const writes = [
  ["base-costs.csv", editTable("base-costs.csv", 2, BASE, true)],
  ["insurance-monthly-premium.csv", editTable("insurance-monthly-premium.csv", 2, INS, true)],
  ["procedures.csv", editProcedures()],
];
for (const [f, s] of writes) {
  console.log((DRY ? "would write " : "wrote ") + f);
  if (!DRY) fs.writeFileSync(CSV(f), s);
}
