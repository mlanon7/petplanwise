#!/usr/bin/env node
/* One-shot (2026-12-07): page copy that disagreed with procedures.csv after the TR2 source review.
   - anesthesia row (90/284/700, Lemonade typical; low and high our estimate): pet and dog pages said $300
     typical; cat pages said $90-$550, $250 typical with no row behind it.
   - dental_cleaning row (307/388/702, CareCredit dogs; cats $300/$375/$682 in the same article):
     vet-costs still showed $300-$1,200; dog-dental FAQ said "about $390".
   - "Extractions $150-$1,500 each" had no source: no per-tooth extraction row exists, so the figure goes.
   - urinary_blockage row (1,200/2,800/5,500): pet-surgery-cost said $2,500-$5,000, which its
     Embrace source does not state ($1,500 to $5,000+).
   Every substitution must match at least once, so a re-run (or a page already fixed) fails loudly.
   Usage: node scripts/fix-anesthesia-dental-copy-2026-12.js */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const N = '<td class="num">';
const pages = {};
const get = f => (pages[f] ??= fs.readFileSync(path.join(ROOT, f), "utf8"));
// Optional args limit the run to those page paths (used to redo a page after restoring it).
// --followup / --followup2 run only that section onward (earlier sections are already applied).
const STAGE = process.argv.includes("--followup3") ? 3 : process.argv.includes("--followup2") ? 2 : process.argv.includes("--followup") ? 1 : 0;
const ONLY = process.argv.slice(2).filter(a => !a.startsWith("--"));
let stage = 0;
function sub(f, from, to) {
  if ((ONLY.length && !ONLY.includes(f)) || stage < STAGE) return;
  const h = get(f), n = typeof from === "string" ? h.split(from).length - 1 : (h.match(from) || []).length;
  if (!n && typeof from === "string" && typeof to === "string" && h.includes(to)) return; // already applied
  if (!n) throw new Error(`${f}: no match for ${from}`);
  pages[f] = typeof from === "string" ? h.split(from).join(to) : h.replace(from, to);
}
const row3 = (lo, ty, hi) => `${N}${lo}</td>${N}${ty}</td>${N}${hi}</td>`;

/* 1. anesthesia typical $300 -> $284 (pet, dog) */
for (const f of ["guides/pet-sedation-anesthesia-cost/index.html", "guides/dog-sedation-anesthesia-cost/index.html", "guides/dog-surgery-cost/index.html"])
  sub(f, `(induction + maintenance)</td>${row3("$90", "$300", "$700")}`, `(induction + maintenance)</td>${row3("$90", "$284", "$700")}`);
{
  const f = "guides/pet-sedation-anesthesia-cost/index.html";
  sub(f, "with about $300 typical", "with about $284 typical");
  sub(f, "general anesthesia is typically about $300 ($90–$700)", "general anesthesia is typically about $284 ($90–$700)");
}
sub("guides/dog-sedation-anesthesia-cost/index.html", "for the anesthesia portion alone, with $300 typical.", "for the anesthesia portion alone, with $284 typical.");
// Chart bar for anesthesia: typical label and marker (axis 0-$750, so 284 -> 37.87%). Axis ticks stay.
for (const f of ["guides/pet-sedation-anesthesia-cost/index.html", "guides/dog-sedation-anesthesia-cost/index.html"]) {
  if ((ONLY.length && !ONLY.includes(f)) || STAGE > 0) continue;
  if (!/right:0;[^>]*>\$750</.test(get(f))) throw new Error(f + ": chart axis is not $0-$750");
  sub(f, /(General anesthesia \(induction \+ maintenance\)<\/span>\s*<span[^>]*>)\$300(<\/span>[\s\S]*?left:)40(%;top:-3px)/, (m, a, b, c) => a + "$284" + b + "37.87" + c);
}

/* 2. cat anesthesia $90-$550, $250 typical -> the anesthesia row, range marked as our estimate */
const CAT = ["cat-sedation-cost", "cat-surgery-cost", "cat-broken-leg-cost", "cat-hip-surgery-cost", "cat-tumor-removal-cost"].map(s => `guides/${s}/index.html`);
for (const f of ["guides/cat-sedation-cost/index.html", "guides/cat-broken-leg-cost/index.html", "guides/cat-hip-surgery-cost/index.html", "guides/cat-tumor-removal-cost/index.html"])
  sub(f, /(General anesthesia<\/a>|General anesthesia)( \(induction (?:\+|and) maintenance\))<\/td><td class=["']num["']>\$90<\/td><td class=["']num["']>\$250<\/td><td class=["']num["']>\$550<\/td>/g,
    (m, a, b) => m.replace(b + "</td>", b + " (range: our estimate)</td>").replace(/\$250/, "$284").replace(/\$550/, "$700"));
sub("guides/cat-sedation-cost/index.html", "(induction and maintenance), typically about $250.", "(induction and maintenance), typically about $284.");
for (const f of CAT) {
  if (f.includes("cat-hip-surgery-cost")) continue; // table row only, handled above
  sub(f, /\. <strong>\$90–\$550<\/strong>|\. \$90–\$550|\(\$90–\$550|(<strong>)?\$90–\$550(<\/strong>)?/g, (m, s1, s2) =>
    m.startsWith(". ") ? ". An estimated " + m.slice(2).replace("$90–$550", "$90–$700")
      : m.startsWith("(") ? "(an estimated $90–$700"
      : "an estimated " + (s1 || "") + "$90–$700" + (s2 || ""));
  // "costs an estimated", "is an estimated", "adds an estimated", "— an estimated" all read; guard doubled articles.
  if (/\ban an estimated|\ba an estimated/.test(get(f))) throw new Error(f + ": doubled article");
}

/* 5. vet-costs dental rows and copy */
{
  const f = "vet-costs/index.html";
  sub(f, "a dog dental cleaning $300–$1,200", "a dog dental cleaning $307–$702");
  sub(f, "a dog dental cleaning <strong>$300–$1,200</strong>", "a dog dental cleaning <strong>$307–$702</strong>");
  sub(f, `Dog dental cleaning</a></td>${row3("$300", "$390", "$1,200")}`, `Dog dental cleaning</a></td>${row3("$307", "$388", "$702")}`);
  sub(f, `Cat dental cleaning</a></td>${row3("$250", "$500", "$900")}`, `Cat dental cleaning</a></td>${row3("$300", "$375", "$682")}`);
  sub(f, "$300–$1,200 with anesthesia.", "$307–$702 with anesthesia.");
}
sub("guides/dog-dental-cleaning-cost/index.html", "national average of about $390 (CareCredit's 2025 cost study)", "national average of about $388 (CareCredit's 2025 cost study)");

/* 6B. unsourced per-tooth extraction price */
{
  const f = "guides/diy-vs-vet-dental-cost/index.html";
  sub(f, "Extractions: $150–$1,500 each.", "Extractions add to the bill, priced per tooth.");
  sub(f, "extractions cost $150–$1,500 each.", "extractions add to the bill, priced per tooth.");
  sub(f, "<td>$150–$1,500 per tooth</td>", "<td>Added to the bill, priced per tooth</td>");
}
sub("guides/dog-dental-cleaning-cost/index.html", "Extractions add $150–$1,500 depending on tooth count and complexity.", "Extractions add to the bill, priced per tooth, so the total depends on tooth count and complexity.");
sub("guides/senior-dog-cost/index.html", "Young: 1 cleaning ~$500–$1,000", "Young: 1 cleaning ~$307–$702");
sub("guides/senior-dog-cost/index.html", "+extractions $150–$1,500 each", "+extractions, priced per tooth");

/* 6A. kidney_cat_year is now our estimate; the AAHA/AAFP guideline stays as clinical background, not a price source. */
sub("guides/cat-kidney-disease-cost/index.html", /( *)<li><a href="https:\/\/www\.bls\.gov\/cpi\/"[^\n]*<\/li>(\r?\n)( *)<\/ul>\r?\n/, (m, sp, eol, sp2) =>
  m + `${sp2}<h3 style="font-size:14px;margin:14px 0 4px;">Clinical background</h3>${eol}${sp2}<ul>${eol}${sp}<li><a href="https://www.aaha.org/aaha-guidelines/2021-aaha-aafp-feline-life-stage-guidelines/" rel="noopener" target="_blank">AAHA/AAFP Feline Life Stage Guidelines (monitoring schedule)</a></li>${eol}${sp2}</ul>${eol}`);

/* 7. remaining dental figures that disagree with dental_cleaning (axis $0-$1,500: 388 -> 25.87%) */
{
  const f = "guides/dog-dental-cleaning-cost/index.html";
  sub(f, `Standard cleaning (anesthesia + scaling)</td>${row3("$307", "$390", "$702")}`, `Standard cleaning (anesthesia + scaling)</td>${row3("$307", "$388", "$702")}`);
  sub(f, /(Standard cleaning \(anesthesia \+ scaling\)<\/span>\s*<span[^>]*>)\$390(<\/span>[\s\S]*?left:)26(%;top:-3px)/, (m, a, b, c) => a + "$388" + b + "25.87" + c);
}
sub("guides/average-cost-of-owning-a-dog/index.html", "the $400–$1,200 cleanings", "the $307–$702 cleanings");
sub("mind-map-demo/index.html", '{ label: "Dental cleaning", sub: "$300–$1,200" }', '{ label: "Dental cleaning", sub: "$307–$702" }');

/* 3. cat PU surgery: the row's range */
sub("guides/pet-surgery-cost/index.html", "$2,500–$5,000", "$1,200–$5,500");

/* cat-sedation chart: axis $0-$600 cannot hold the $700 high; rescale every bar to $0-$750. */
if (STAGE === 0 && (!ONLY.length || ONLY.includes("guides/cat-sedation-cost/index.html"))) {
  const f = "guides/cat-sedation-cost/index.html";
  let h = get(f);
  const a = h.indexOf("<!-- cost-chart -->"), b = h.indexOf("<!-- /cost-chart -->");
  if (a < 0 || b < a) throw new Error(f + ": no chart");
  let c = h.slice(a, b);
  if (!/right:0;[^>]*>\$600</.test(c)) throw new Error(f + ": chart axis is not $0-$600");
  const pct = v => +(v / 750 * 100).toFixed(2);
  const old = p => +p * 6; // old axis: 1% = $6
  c = c.replace(/left:([\d.]+)%;width:([\d.]+)%/g, (m, l, w) => `left:${pct(old(l))}%;width:${pct(old(w))}%`)
       .replace(/left:([\d.]+)%;top:-3px/g, (m, l) => `left:${pct(old(l))}%;top:-3px`);
  // anesthesia bar: high 550 -> 700, typical 250 -> 284
  c = c.replace(/(General anesthesia \(induction \+ maintenance\)<\/span>\s*<span[^>]*>)\$250(<\/span>[\s\S]*?left:12%;width:)[\d.]+(%[\s\S]*?left:)[\d.]+(%;top:-3px)/,
    (m, p1, p2, p3, p4) => `${p1}$284${p2}${pct(610)}${p3}${pct(284)}${p4}`);
  if (!c.includes(">$284<")) throw new Error(f + ": anesthesia bar not updated");
  // Replacement functions, not strings: "$1$150" would be read as group references.
  c = c.replace(/left:25%;(transform[^>]*>)\$150/, (m, t) => "left:20%;" + t + "$150")
       .replace(/left:50%;(transform[^>]*>)\$300/, (m, t) => "left:40%;" + t + "$300")
       .replace(/( *)<span style="position:absolute;left:75%;(transform[^>]*>)\$450<\/span>(\r?\n)/,
         (m, sp, t, eol) => `${sp}<span style="position:absolute;left:60%;${t}$450</span>${eol}${sp}<span style="position:absolute;left:80%;${t}$600</span>${eol}`)
       .replace(/(right:0;[^>]*>)\$600</, (m, t) => t + "$750<");
  for (const [p, v] of [["20", "150"], ["40", "300"], ["60", "450"], ["80", "600"]])
    if (!c.includes(`left:${p}%;transform:translateX(-50%);font-size:11px;color:#6B7280;">$${v}</span>`)) throw new Error(f + ": axis tick " + v);
  pages[f] = h.slice(0, a) + c + h.slice(b);
}

/* ---- Follow-up (same day): items left open after review 2 ---- */
stage = 1;
const run = f => (!ONLY.length || ONLY.includes(f)) && stage >= STAGE;
// Re-scale every bar of a page's cost chart from one axis maximum to another, then fix the tick labels.
function rescaleChart(f, oldMax, newMax, ticks, fixBar) {
  if (!run(f)) return;
  const h = get(f), a = h.indexOf("<!-- cost-chart -->"), b = h.indexOf("<!-- /cost-chart -->");
  if (a < 0 || b < a) throw new Error(f + ": no chart");
  let c = h.slice(a, b);
  const money = v => "$" + v.toLocaleString("en-US");
  if (!c.includes(`>${money(oldMax)}</span>`)) throw new Error(f + ": chart axis is not $0-" + money(oldMax));
  const pct = p => +(p * oldMax / newMax).toFixed(2);
  c = c.replace(/left:([\d.]+)%;width:([\d.]+)%/g, (m, l, w) => `left:${pct(+l)}%;width:${pct(+w)}%`)
       .replace(/left:([\d.]+)%;top:-3px/g, (m, l) => `left:${pct(+l)}%;top:-3px`);
  c = fixBar(c, v => +(v / newMax * 100).toFixed(2));
  let i = 0;
  c = c.replace(/(left:(?:20|40|60|80)%;transform[^>]*>)\$[\d,]+</g, (m, t) => t + money(ticks[i++]) + "<")
       .replace(/(right:0;[^>]*>)\$[\d,]+</, (m, t) => t + money(newMax) + "<");
  if (i !== 4) throw new Error(f + ": expected 4 axis ticks");
  pages[f] = h.slice(0, a) + c + h.slice(b);
}

/* F1. Cat PU surgery: the urinary_blockage row (1,200/2,800/5,500), which spans catheter-only unblocking to PU surgery. */
{
  const f = "guides/cat-urinary-blockage-cost/index.html";
  sub(f, "Cat Urinary Blockage Surgery Cost: $2,500–$5,000 (2026)", "Cat Urinary Blockage Surgery Cost: $1,200–$5,500 (2026)");
  sub(f, "Cat blockage surgery (PU) costs $2,500–$5,000, typically about $3,500.", "Cat blockage surgery (PU) costs $1,200–$5,500, typically about $2,800.");
  sub(f, "for cats that block again adds <strong>$2,500–$5,000+</strong>, typically about $3,500.", "for cats that block again adds <strong>$1,200–$5,500</strong>, typically about $2,800.");
  sub(f, "PU (perineal urethrostomy) surgery for recurrent blockages adds $2,500–$5,000+.", "PU (perineal urethrostomy) surgery for recurrent blockages adds $1,200–$5,500.");
  sub(f, "called a perineal urethrostomy (PU), costs $2,500–$5,000, with $3,500 typical.", "called a perineal urethrostomy (PU), costs $1,200–$5,500, with $2,800 typical.");
  sub(f, "For a urinary obstruction, PU surgery runs $2,500–$5,000.", "For a urinary obstruction, PU surgery runs $1,200–$5,500.");
  sub(f, `PU surgery (recurrent cases)</td>${row3("$2,500", "$3,500", "$5,000")}`, `PU surgery (recurrent cases)</td>${row3("$1,200", "$2,800", "$5,500")}`);
  // axis $0-$5,000 cannot hold $5,500: rescale to $0-$6,000 and redraw the PU bar.
  rescaleChart(f, 5000, 6000, [1200, 2400, 3600, 4800], (c, at) => {
    const re = /(PU surgery \(recurrent cases\)<\/span>\s*<span[^>]*>)\$3,500(<\/span>[\s\S]*?left:)[\d.]+(%;width:)[\d.]+(%[\s\S]*?left:)[\d.]+(%;top:-3px)/;
    if (!re.test(c)) throw new Error(f + ": PU bar");
    return c.replace(re, (m, a, b, w, d, e) => `${a}$2,800${b}${at(1200)}${w}${at(4300)}${d}${at(2800)}${e}`);
  });
}
{
  const f = "guides/cat-surgery-cost/index.html";
  sub(f, "urinary blockage (PU) surgery at $2,500–$5,000. All three are typically about $3,500.", "urinary blockage (PU) surgery at $1,200–$5,500. The first two are typically about $3,500 and PU surgery about $2,800.");
  sub(f, "<strong>urinary blockage (PU) surgery</strong> at $2,500–$5,000. All three are typically about $3,500.", "<strong>urinary blockage (PU) surgery</strong> at $1,200–$5,500. The first two are typically about $3,500 and PU surgery about $2,800.");
  sub(f, "the surgery adds $2,500–$5,000, so the two together can total $3,700–$10,500.", "the surgery adds $1,200–$5,500, so the two together can total $2,400–$11,000.");
  sub(f, `Urinary blockage surgery (PU)</a></td>${row3("$2,500", "$3,500", "$5,000")}`, `Urinary blockage surgery (PU)</a></td>${row3("$1,200", "$2,800", "$5,500")}`);
}

/* F2. Pet and dog pages: the anesthesia range is our estimate, so say so in prose and FAQ (titles and headlines left alone). */
for (const f of ["guides/pet-sedation-anesthesia-cost/index.html", "guides/dog-sedation-anesthesia-cost/index.html", "guides/dog-broken-leg-cost/index.html", "guides/dog-surgery-cost/index.html"]) {
  if (!run(f)) continue;
  let n = 0;
  pages[f] = get(f).split("\n").map(line => {
    if (/<title>|property="og:title"|name="twitter:title"/.test(line)) return line;
    return line.replace(/("headline":"[^"]*")|(an estimated )?(\(|\. )?(<strong>)?\$90–\$700(<\/strong>)?/g, (m, head, done, pre, s1, s2) => {
      if (head || done) return m;
      n++;
      const r = (s1 || "") + "$90–$700" + (s2 || "");
      return pre === "(" ? "(an estimated " + r : pre === ". " ? ". An estimated " + r : "an estimated " + r;
    });
  }).join("\n");
  // table row label, as on the cat pages
  pages[f] = pages[f].replace(/(General anesthesia \(induction \+ maintenance\))<\/td>(<td class="num">\$90<\/td><td class="num">\$284<\/td><td class="num">\$700<\/td>)/, (m, a, b) => { n++; return `${a} (range: our estimate)</td>${b}`; });
  if (/\b(?:a|an|the) an estimated/.test(pages[f])) throw new Error(f + ": doubled article");
  if (!n) throw new Error(f + ": no $90-$700 found");
}

/* F3. small-vs-large: no size-split anesthesia figures; one range from the anesthesia row. */
{
  const f = "guides/small-vs-large-dog-lifetime-cost/index.html";
  sub(f, "<tr><td>Anesthesia fee (dental, spay/neuter)</td><td>$300–$500</td><td>$600–$1,200</td></tr>",
    "<tr><td>Anesthesia fee (dental, spay/neuter)</td><td>An estimated $90–$700, $284 typical (Lemonade)</td><td>Same range; size raises the drug and monitoring cost within it</td></tr>");
  sub(f, "anesthesia fees (doubled for large dogs)", "anesthesia fees (higher for large dogs)");
}

/* F4. cat kidney table: typical all-in year = the kidney_cat_year row's $2,050 (axis $0-$3,750: 54.67%). */
{
  const f = "guides/cat-kidney-disease-cost/index.html";
  sub(f, `Annual all-in (early stable → advanced)</td>${row3("$600", "$1,500", "$3,500")}`, `Annual all-in (early stable → advanced)</td>${row3("$600", "$2,050", "$3,500")}`);
  sub(f, /(Annual all-in \(early stable → advanced\)<\/span>\s*<span[^>]*>)\$1,500(<\/span>[\s\S]*?left:)40(%;top:-3px)/, (m, a, b, c) => a + "$2,050" + b + "54.67" + c);
}

/* ---- Follow-up 2: urinary_blockage is the whole blockage episode, not PU surgery alone ---- */
stage = 2;
const EMB = "https://www.embracepetinsurance.com/waterbowl/article/perineal-urethrostomy-description-and-costs";
const embLink = `<a href="${EMB}" rel="noopener" target="_blank">Embrace</a>`;
{
  const f = "guides/cat-urinary-blockage-cost/index.html";
  sub(f, "Cat Urinary Blockage Surgery Cost: $1,200–$5,500 (2026)", "Cat Urinary Blockage Cost: $1,200–$5,500, Unblocking to Surgery (2026)");
  sub(f, "Cat blockage surgery (PU) costs $1,200–$5,500, typically about $2,800. Unblocking with a catheter and 1–3 days in hospital runs $1,200–$5,500.",
    "Treating a cat urinary blockage costs $1,200–$5,500, typically about $2,800, from catheter unblocking to PU surgery. Embrace puts PU surgery alone at $1,500 to $5,000 or more.");
  sub(f, "Unblocking a cat with a urinary catheter and 1–3 days of hospitalization costs <strong>$1,200–$5,500</strong>. Blockage surgery (perineal urethrostomy, or PU) for cats that block again adds <strong>$1,200–$5,500</strong>, typically about $2,800.",
    `Treating a urinary blockage in a cat costs <strong>$1,200–$5,500</strong>, typically about $2,800, from unblocking with a urinary catheter and 1–3 days of hospitalization up to blockage surgery (perineal urethrostomy, or PU) for cats that block again. For PU surgery alone, ${embLink} gives $1,500 to $5,000 or more.`);
  sub(f, "<tr><td>PU surgery (recurrent cases)</td>", "<tr><td>Whole episode, unblocking to PU surgery</td>");
  sub(f, ">PU surgery (recurrent cases)</span>", ">Whole episode, unblocking to PU surgery</span>");
  sub(f, "Initial treatment with catheterization and 1–3 days hospitalization runs $1,200–$5,500. PU (perineal urethrostomy) surgery for recurrent blockages adds $1,200–$5,500.",
    "Treatment runs $1,200–$5,500, from catheterization and 1–3 days of hospitalization up to PU (perineal urethrostomy) surgery for recurrent blockages.");
  // FAQ: JSON-LD gets plain text, the visible answer gets the link.
  const pu = "Surgery for a urinary blockage, called a perineal urethrostomy (PU), costs $1,200–$5,500, with $2,800 typical. That is on top of the $1,200–$5,500 for the initial unblocking and hospital stay.";
  sub(f, `"text":"${pu}`, `"text":"Surgery for a urinary blockage, called a perineal urethrostomy (PU), costs $1,500 to $5,000 or more, according to Embrace. Our $1,200–$5,500 range covers the whole episode, from unblocking to PU surgery.`);
  sub(f, `<p>${pu}`, `<p>Surgery for a urinary blockage, called a perineal urethrostomy (PU), costs $1,500 to $5,000 or more, according to ${embLink}. Our $1,200–$5,500 range covers the whole episode, from unblocking to PU surgery.`);
  sub(f, "For a urinary obstruction, PU surgery runs $1,200–$5,500.", "For a urinary obstruction, PU surgery runs $1,500 to $5,000 or more, according to Embrace.");
}
{
  const f = "guides/cat-surgery-cost/index.html";
  sub(f, "and about $3,500 for urinary blockage (PU) surgery, fracture repair or foreign-object removal.", "about $3,500 for fracture repair or foreign-object removal, and about $2,800 for urinary blockage treatment, from unblocking to PU surgery.");
  sub(f, "urinary blockage (PU) surgery at $1,200–$5,500. The first two are typically about $3,500 and PU surgery about $2,800. A blocked cat that needs emergency unblocking ($1,200–$5,500) and then PU surgery can total $3,700–$10,500.",
    "urinary blockage treatment, from unblocking to PU surgery, at $1,200–$5,500. The first two are typically about $3,500 and blockage treatment about $2,800.");
  sub(f, "<strong>urinary blockage (PU) surgery</strong> at $1,200–$5,500. The first two are typically about $3,500 and PU surgery about $2,800.",
    "<strong>urinary blockage treatment</strong>, from unblocking to PU surgery, at $1,200–$5,500. The first two are typically about $3,500 and blockage treatment about $2,800.");
  sub(f, "A blocked male cat is first unblocked with a catheter and hospitalized for 1–3 days, which costs $1,200–$5,500. If he blocks again and needs a perineal urethrostomy, the surgery adds $1,200–$5,500, so the two together can total $2,400–$11,000.",
    `A blocked male cat is first unblocked with a catheter and hospitalized for 1–3 days. If he blocks again and needs a perineal urethrostomy, ${embLink} puts that surgery at $1,500 to $5,000 or more. Our $1,200–$5,500 range for blockage treatment covers the whole episode, from a catheter-only visit to PU surgery.`);
  sub(f, '<a href="/guides/cat-urinary-blockage-cost/">Urinary blockage surgery (PU)</a>', '<a href="/guides/cat-urinary-blockage-cost/">Urinary blockage, unblocking to PU surgery</a>');
  sub(f, "typical <strong>$3,500</strong> PU surgery, fracture repair, or foreign-object removal:", "typical <strong>$3,500</strong> fracture repair or foreign-object removal:");
  if (/adds \$1,200–\$5,500|\$3,700–\$10,500|\$2,400–\$11,000/.test(get(f))) throw new Error(f + ": stale PU total");
}
{
  const f = "guides/pet-surgery-cost/index.html";
  sub(f, "spay to $1,200–$5,500 urinary blockage;", "spay to $1,200–$5,500 urinary blockage treatment;");
  sub(f, "urinary-blockage (PU) surgery $1,200–$5,500;", "urinary-blockage treatment, from unblocking to PU surgery, $1,200–$5,500;");
  sub(f, "For cats, the most common major surgery, a urinary-blockage (PU) repair, runs <strong>$1,200–$5,500</strong>;", "For cats, treating a urinary blockage, from unblocking to PU surgery, runs <strong>$1,200–$5,500</strong>;");
  sub(f, '<a href="/guides/cat-urinary-blockage-cost/">Cat urinary blockage (PU) surgery</a>', '<a href="/guides/cat-urinary-blockage-cost/">Cat urinary blockage, unblocking to PU surgery</a>');
}
for (const f of ["guides/cat-urinary-blockage-cost/index.html", "guides/cat-surgery-cost/index.html", "guides/pet-surgery-cost/index.html"])
  if (run(f) && /adds (<strong>)?\$1,200–\$5,500|(?<!to )PU\)? (surgery|repair)[^.]{0,40}\$1,200–\$5,500/.test(get(f))) throw new Error(f + ": PU still priced with the whole-episode range");

/* 5. cat cleaning typical: CareCredit's article average ($375), as on every other page (axis $0-$800: 46.88%). */
{
  const f = "guides/cat-dental-extraction-cost/index.html";
  sub(f, "<tr><td>Dental cleaning under anesthesia (cat)</td><td class='num'>$300</td><td class='num'>$395</td><td class='num'>$682</td></tr>",
    "<tr><td>Dental cleaning under anesthesia (cat)</td><td class='num'>$300</td><td class='num'>$375</td><td class='num'>$682</td></tr>");
  sub(f, /(Dental cleaning under anesthesia \(cat\)<\/span>\s*<span[^>]*>)\$395(<\/span>[\s\S]*?left:)49\.38(%;top:-3px)/, (m, a, b, c) => a + "$375" + b + "46.88" + c);
}
{
  const f = "guides/small-vs-large-dog-lifetime-cost/index.html";
  sub(f, "A 80-lb dog costs 2–3× more than a 15-lb dog for the same procedure.", "An 80-lb dog usually costs more than a 15-lb dog for the same procedure.");
  sub(f, "making surgery 2–3× more expensive.", "making surgery more expensive for large dogs.");
}

/* ---- Follow-up 3 (review 4) ---- */
stage = 3;
{
  // Embrace's $1,500-$5,000+ includes emergency stabilisation, so it is a range for PU surgery cases, not the surgery alone.
  const PUB = "published range for PU surgery cases is $1,500 to $5,000 or more.";
  const f = "guides/cat-urinary-blockage-cost/index.html";
  sub(f, "Embrace puts PU surgery alone at $1,500 to $5,000 or more.", "Embrace's " + PUB);
  sub(f, `For PU surgery alone, ${embLink} gives $1,500 to $5,000 or more.`, `${embLink}'s ${PUB}`);
  sub(f, "Surgery for a urinary blockage, called a perineal urethrostomy (PU), costs $1,500 to $5,000 or more, according to Embrace.",
    "Surgery for a urinary blockage is called a perineal urethrostomy (PU). Embrace's " + PUB);
  sub(f, `Surgery for a urinary blockage, called a perineal urethrostomy (PU), costs $1,500 to $5,000 or more, according to ${embLink}.`,
    `Surgery for a urinary blockage is called a perineal urethrostomy (PU). ${embLink}'s ${PUB}`);
  sub(f, "For a urinary obstruction, PU surgery runs $1,500 to $5,000 or more, according to Embrace.", "For a urinary obstruction, Embrace's " + PUB);
  const g = "guides/cat-surgery-cost/index.html";
  sub(g, `${embLink} puts that surgery at $1,500 to $5,000 or more.`, `${embLink}'s ${PUB}`);
  sub(g, "The largest single bills come from stacking an emergency on top of a surgery.", "The largest bills often start as an emergency.");
}
// cat-vet-visit-cost is hand-authored (added in 7f48fbd0, no generator writes it): JSON-LD and visible FAQ.
sub("guides/cat-vet-visit-cost/index.html", "and unblocking a cat with a urinary blockage costs $1,200–$5,500", "and treating a urinary blockage, from unblocking to PU surgery, costs $1,200–$5,500");
// cat hip: ER exam + ER X-ray + bloodwork + anesthesia from the page's own table: 100+180+70+90 = 440, 400+650+220+700 = 1,970.
sub("guides/cat-hip-surgery-cost/index.html", "add up to about $440–$1,820", "add up to about $440–$1,970");
{
  const f = "guides/cat-dental-extraction-cost/index.html";
  // check the note's arithmetic against the table it describes
  const t = get(f), num = s => +s.replace(/[$,]/g, "");
  const row = l => { const m = new RegExp(l.replace(/[()]/g, "\\$&") + "</td><td class='num'>([^<]+)</td><td class='num'>([^<]+)</td><td class='num'>([^<]+)</td>").exec(t); if (!m) throw new Error(f + ": row " + l); return m.slice(1).map(num); };
  const [cl, ct, ch] = row("Dental cleaning under anesthesia (cat)"), [el, et, eh] = row("Cleaning with one tooth extraction (cat)");
  const r5 = v => Math.round(v / 5) * 5;
  if (cl !== 300 || ct !== 375 || ch !== 682 || el !== r5(300 + 99) || et !== r5(395 + 99) || eh !== r5(682 + 99)) throw new Error(f + ": table does not match the note's arithmetic");
  sub(f, "The cleaning range ($300–$682) is from CareCredit's cat teeth-cleaning cost article; the $395 cleaning and $99 extraction averages are from CareCredit's veterinary cost list. The one-extraction row adds $99 to each cleaning figure, rounded to the nearest $5. CareCredit's article gives a slightly lower cat cleaning average, $375.",
    "The cleaning row is from CareCredit's cat teeth-cleaning cost article ($300–$682, $375 average). The one-extraction row adds the $99 average for one extraction from CareCredit's veterinary cost list to the article's low and high ($300 + $99 and $682 + $99) and to the cost list's $395 cleaning average ($395 + $99), each rounded to the nearest $5: $400, $780 and $495.");
}
// Article dateModified on every page whose visible content changed in this work. Generator-written pages
// (vet-costs-by-state, dog-supplements) are left to their generators so their --check still passes.
if (stage >= STAGE) {
  const { execSync } = require("child_process");
  const changed = execSync("git diff --name-only HEAD -- guides vet-costs vet-bill-calculator dog-cost-calculator breeds mind-map-demo", { cwd: ROOT, encoding: "utf8" })
    .split("\n").filter(f => f.endsWith(".html") && !/vet-costs-by-state|dog-supplements/.test(f) && (!ONLY.length || ONLY.includes(f)));
  for (const f of changed) {
    const h = get(f);
    if (/"dateModified":\s*"[\d-]+"/.test(h)) pages[f] = h.replace(/("dateModified":\s*")[\d-]+"/g, (m, k) => k + '2026-12-07"');
  }
}

for (const [f, h] of Object.entries(pages)) { fs.writeFileSync(path.join(ROOT, f), h); console.log("wrote " + f); }
