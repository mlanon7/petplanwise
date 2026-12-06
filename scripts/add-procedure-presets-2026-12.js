#!/usr/bin/env node
/* Make every guide's embedded vet-bill calculator start on that guide's own
   procedure, with numbers that match the guide's published copy.

   1) procedures.csv gains a `group` column (used to group the checklist) and
      new rows for procedures that had no row. Each new row's low/high come from
      the guide's own lede; `typical` is the guide's stated typical, else the
      midpoint of its "usual" sub-range, else the midpoint of the range.
      source_url is the first source the guide itself cites.
   2) Each guide's <div data-calculator="vet-bill"> gets data-species and
      data-preset so the widget opens filtered and pre-selected.

   Usage: node scripts/add-procedure-presets-2026-12.js [--dry] */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const DRY = process.argv.includes("--dry");
const CSV = path.join(ROOT, "assets/data/csv/procedures.csv");
const REVIEWED = "2026-12";

const GROUP = {
  physical_exam: "Routine care", vaccines: "Routine care", microchip: "Routine care",
  dental_cleaning: "Dental", spay_neuter: "Surgery",
  xray: "Tests and imaging", ultrasound: "Tests and imaging", blood_work: "Tests and imaging",
  urinalysis: "Tests and imaging", seizure_workup: "Tests and imaging",
  antibiotics: "Medication", pain_relief: "Medication", thyroid_meds: "Medication",
  emergency_exam: "Emergency", wound_repair: "Emergency", toxin_ingestion: "Emergency",
  urinary_blockage: "Emergency", bloat_gdv: "Emergency", parvo: "Emergency",
  hbc: "Emergency", heatstroke: "Emergency",
  foreign_object: "Surgery", broken_bone: "Surgery", acl_surgery: "Surgery", ivdd_surgery: "Surgery",
};

// key, name, low, typical, high, species, group, guide the figures come from
const NEW = [
  ["exam_only", "Exam fee only", 45, 65, 80, "any", "Routine care", "dog-vet-visit-cost"],
  ["vaccines_cat_year", "Vaccines, adult cat (per year)", 60, 110, 160, "cat", "Routine care", "cat-vaccine-cost"],
  ["vaccines_dog_year", "Vaccines, adult dog (per year)", 80, 190, 300, "dog", "Routine care", "dog-vaccine-cost"],
  ["spay_private_cat", "Spay, private vet (cat)", 200, 350, 500, "cat", "Surgery", "cat-spay-cost"],
  ["neuter_private_dog", "Neuter, private vet (dog)", 150, 325, 500, "dog", "Surgery", "dog-neuter-cost"],
  ["xray_region_cat", "X-ray, one region (cat)", 100, 250, 400, "cat", "Tests and imaging", "cat-x-ray-cost"],
  ["xray_region_dog", "X-ray, one region (dog)", 100, 220, 450, "dog", "Tests and imaging", "dog-x-ray-cost"],
  ["ultrasound_abdominal", "Abdominal ultrasound", 250, 500, 800, "any", "Tests and imaging", "pet-ultrasound-cost"],
  ["mri", "MRI scan", 1500, 2500, 3500, "any", "Tests and imaging", "pet-mri-ct-cost"],
  ["ct_scan", "CT scan", 1000, 1750, 2500, "any", "Tests and imaging", "pet-mri-ct-cost"],
  ["allergy_testing", "Allergy testing (dog)", 200, 600, 1000, "dog", "Tests and imaging", "dog-allergy-testing-cost"],
  ["cancer_diagnosis", "Cancer diagnosis (biopsy, staging)", 500, 1000, 1500, "any", "Tests and imaging", "dog-cancer-treatment-cost"],
  ["histopathology", "Histopathology on removed tissue", 150, 225, 300, "any", "Tests and imaging", "dog-tumor-removal-cost"],
  ["sedation", "Sedation (light to heavy)", 40, 220, 400, "any", "Tests and imaging", "dog-sedation-anesthesia-cost"],
  ["anesthesia", "General anesthesia (anesthesia portion)", 90, 395, 700, "any", "Surgery", "dog-sedation-anesthesia-cost"],
  ["ear_infection", "Ear infection visit", 80, 200, 400, "any", "Medication", "dog-ear-infection-cost"],
  ["uti_dog", "UTI treatment (dog)", 150, 400, 650, "dog", "Medication", "dog-uti-cost"],
  ["abscess_cat", "Abscess treatment (cat)", 300, 600, 2000, "cat", "Medication", "cat-abscess-cost"],
  ["dental_extraction_cat", "Tooth extraction (cat)", 150, 300, 1500, "cat", "Dental", "cat-dental-extraction-cost"],
  ["tumor_removal_cat", "Tumor removal (cat)", 500, 1500, 4000, "cat", "Surgery", "cat-tumor-removal-cost"],
  ["tumor_removal_dog", "Tumor removal (dog)", 200, 1000, 3500, "dog", "Surgery", "dog-tumor-removal-cost"],
  ["acl_cat", "ACL/CCL repair, extracapsular (cat)", 1200, 1800, 3000, "cat", "Surgery", "cat-acl-surgery-cost"],
  ["fho_surgery", "Hip surgery, FHO (per hip)", 1000, 2000, 3500, "any", "Surgery", "dog-hip-dysplasia-surgery-cost"],
  ["hip_replacement_dog", "Total hip replacement (dog, per hip)", 4500, 5750, 7000, "dog", "Surgery", "dog-hip-dysplasia-surgery-cost"],
  ["cherry_eye", "Cherry eye surgery (per eye)", 300, 850, 2500, "dog", "Surgery", "cherry-eye-surgery-cost"],
  ["c_section_planned", "C-section, planned (dog)", 700, 1300, 2000, "dog", "Surgery", "dog-c-section-cost"],
  ["c_section_emergency", "C-section, emergency (dog)", 1500, 2500, 4000, "dog", "Emergency", "dog-c-section-cost"],
  ["parvo_hospital", "Parvo hospital stay, 3-5 days (dog)", 1000, 1800, 3500, "dog", "Emergency", "parvo-treatment-cost"],
  ["heartworm", "Heartworm treatment (dog)", 600, 1000, 3000, "dog", "Ongoing condition", "heartworm-treatment-cost"],
  ["chemo_cat", "Chemotherapy course (cat)", 2000, 5000, 8000, "cat", "Ongoing condition", "cat-cancer-treatment-cost"],
  ["diabetes_cat_month", "Diabetes management (cat, per month)", 100, 200, 300, "cat", "Ongoing condition", "cat-diabetes-cost"],
  ["kidney_cat_year", "Kidney disease care (cat, per year)", 600, 2050, 3500, "cat", "Ongoing condition", "cat-kidney-disease-cost"],
  ["hyperthyroid_workup", "Hyperthyroidism workup (cat)", 200, 300, 400, "cat", "Tests and imaging", "cat-hyperthyroidism-cost"],
  ["radioiodine", "Radioiodine therapy (cat)", 1500, 2000, 2500, "cat", "Ongoing condition", "cat-hyperthyroidism-cost"],
];

// guide -> [species, preset keys]. Empty preset = start with nothing ticked.
const PRESET = {
  "affordable-vet-near-me": ["dog", "exam_only,vaccines_dog_year"],
  "cat-abscess-cost": ["cat", "abscess_cat"],
  "cat-acl-surgery-cost": ["cat", "acl_cat"],
  "cat-bloodwork-cost": ["cat", "exam_only,blood_work"],
  "cat-broken-leg-cost": ["cat", "broken_bone"],
  "cat-cancer-treatment-cost": ["cat", "cancer_diagnosis,chemo_cat"],
  "cat-dental-extraction-cost": ["cat", "dental_extraction_cat"],
  "cat-diabetes-cost": ["cat", "diabetes_cat_month"],
  "cat-ear-infection-cost": ["cat", "ear_infection"],
  "cat-hip-surgery-cost": ["cat", "fho_surgery"],
  "cat-hyperthyroidism-cost": ["cat", "hyperthyroid_workup,thyroid_meds"],
  "cat-kidney-disease-cost": ["cat", "kidney_cat_year"],
  "cat-sedation-cost": ["cat", "sedation"],
  "cat-spay-cost": ["cat", "spay_private_cat"],
  "cat-surgery-cost": ["cat", ""],
  "cat-tumor-removal-cost": ["cat", "tumor_removal_cat,histopathology"],
  "cat-vaccine-cost": ["cat", "vaccines_cat_year"],
  "cat-vet-visit-cost": ["cat", "exam_only,vaccines_cat_year"],
  "cat-x-ray-cost": ["cat", "xray_region_cat"],
  "cherry-eye-surgery-cost": ["dog", "cherry_eye"],
  "diy-vs-vet-dental-cost": ["dog", "dental_cleaning"],
  "dog-allergy-testing-cost": ["dog", "allergy_testing"],
  "dog-bloat-gdv-surgery-cost": ["dog", "bloat_gdv"],
  "dog-bloodwork-cost": ["dog", "exam_only,blood_work"],
  "dog-broken-leg-cost": ["dog", "broken_bone"],
  "dog-c-section-cost": ["dog", "c_section_planned"],
  "dog-cancer-treatment-cost": ["dog", "cancer_diagnosis"],
  "dog-ear-infection-cost": ["dog", "ear_infection"],
  "dog-hip-dysplasia-surgery-cost": ["dog", "fho_surgery"],
  "dog-neuter-cost": ["dog", "neuter_private_dog"],
  "dog-sedation-anesthesia-cost": ["dog", "sedation"],
  "dog-surgery-cost": ["dog", ""],
  "dog-tumor-removal-cost": ["dog", "tumor_removal_dog,histopathology"],
  "dog-uti-cost": ["dog", "uti_dog"],
  "dog-vaccine-cost": ["dog", "vaccines_dog_year"],
  "dog-vet-visit-cost": ["dog", "exam_only,vaccines_dog_year"],
  "dog-x-ray-cost": ["dog", "xray_region_dog"],
  "heartworm-treatment-cost": ["dog", "heartworm"],
  "parvo-treatment-cost": ["dog", "parvo_hospital"],
  "pet-microchip-cost": ["dog", "microchip"],
  "pet-mri-ct-cost": ["dog", "mri"],
  "pet-sedation-anesthesia-cost": ["dog", "sedation,anesthesia"],
  "pet-surgery-cost": ["dog", ""],
  "pet-ultrasound-cost": ["dog", "ultrasound_abdominal"],
  "vet-visit-cost-without-insurance": ["dog", "exam_only,vaccines_dog_year"],
};

function firstSource(guide) {
  const s = fs.readFileSync(path.join(ROOT, "guides", guide, "index.html"), "utf8");
  const i = s.indexOf('class="container sources"');
  const m = i >= 0 && s.slice(i).match(/href=["'](https?:\/\/[^"']+)["']/);
  return m ? m[1] : null;
}
const q = v => /[",]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);

const errs = [];
// 1) CSV
let csv = fs.readFileSync(CSV, "utf8").replace(/\r\n/g, "\n").replace(/\n+$/, "");
let lines = csv.split("\n");
const header = lines[0].split(",");
if (header.includes("group")) errs.push("procedures.csv already has a group column (script already ran?)");
const keyIdx = header.indexOf("key");
const existing = new Set(lines.slice(1).map(l => l.split(",")[keyIdx]));
lines = [lines[0] + ",group"].concat(lines.slice(1).map(l => {
  const k = l.split(",")[keyIdx];
  if (!GROUP[k]) errs.push("no group for existing key " + k);
  return l + "," + q(GROUP[k] || "");
}));
for (const [key, name, low, typ, high, sp, grp, guide] of NEW) {
  if (existing.has(key)) errs.push("duplicate key " + key);
  if (!(low <= typ && typ <= high)) errs.push("bad range " + key);
  const src = firstSource(guide);
  if (!src) errs.push("no source found in guide " + guide);
  // key,name,low,typical,high,species,emergency_note,source_url,last_reviewed,group
  lines.push([key, name, low, typ, high, sp, "", src, REVIEWED, grp].map(q).join(","));
}
const allKeys = new Set([...existing, ...NEW.map(n => n[0])]);

// 2) guide embeds
const pageWrites = [];
for (const [guide, [sp, preset]] of Object.entries(PRESET)) {
  for (const k of preset.split(",").filter(Boolean)) if (!allKeys.has(k)) errs.push(guide + ": unknown key " + k);
  const f = path.join(ROOT, "guides", guide, "index.html");
  const s = fs.readFileSync(f, "utf8");
  const tag = '<div data-calculator="vet-bill">';
  const c = s.split(tag).length - 1;
  if (c !== 1) { errs.push(guide + ": expected 1 vet-bill embed, found " + c); continue; }
  pageWrites.push([f, s.replace(tag, '<div data-calculator="vet-bill" data-species="' + sp + '" data-preset="' + preset + '">')]);
}
const embedded = fs.readdirSync(path.join(ROOT, "guides")).filter(g => {
  const f = path.join(ROOT, "guides", g, "index.html");
  return fs.existsSync(f) && fs.readFileSync(f, "utf8").includes('data-calculator="vet-bill"');
});
for (const g of embedded) if (!PRESET[g]) errs.push("guide with vet-bill embed but no preset: " + g);

if (errs.length) { console.error("ABORT, nothing written\n" + errs.join("\n")); process.exit(1); }
console.log("procedures.csv: +" + NEW.length + " rows, group column added; guides tagged: " + pageWrites.length);
if (!DRY) {
  fs.writeFileSync(CSV, lines.join("\n") + "\n");
  for (const [f, s] of pageWrites) fs.writeFileSync(f, s);
}
console.log(DRY ? "dry run, nothing written" : "written");
