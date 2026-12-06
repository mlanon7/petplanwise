#!/usr/bin/env node
/* NAPHIA's 2026 State of the Industry (data year 2025) puts the average
   accident-and-illness premium at $836/yr for dogs (~$70/mo) and $435/yr for
   cats (~$36/mo), up from $749 / $386. Premium CSVs scale by the same ratio
   (dog x1.116, cat x1.127) and every page that cites the old figures or the
   "NAPHIA 2024" label is updated. Each exact replacement must match, or the
   script throws.  Usage: node scripts/update-naphia-2026.js */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const rd = f => fs.readFileSync(path.join(ROOT, f), "utf8"), wr = (f, s) => fs.writeFileSync(path.join(ROOT, f), s);

wr("assets/data/csv/insurance-monthly-premium.csv", `species,stage,low,typical,high,source_url,last_reviewed
dog,puppy,31,56,89,https://naphia.org/industry-data/,2026-12
dog,adult,39,70,112,https://naphia.org/industry-data/,2026-12
dog,senior,78,117,195,https://naphia.org/industry-data/,2026-12
cat,kitten,16,27,47,https://naphia.org/industry-data/,2026-12
cat,adult,20,36,65,https://naphia.org/industry-data/,2026-12
cat,senior,38,68,107,https://naphia.org/industry-data/,2026-12
`);
let r = rd("assets/data/csv/insurance-ranges.csv");
r = r.replace("dog,typical,62,", "dog,typical,70,").replace("dog,high,120,", "dog,high,134,")
     .replace("cat,typical,32,", "cat,typical,36,").replace("cat,high,60,", "cat,high,68,");
wr("assets/data/csv/insurance-ranges.csv", r);

const EXACT = {
  "about/index.html": [
    ['<td class="num">$744</td><td class="num">$1,200</td><td>NAPHIA 2024 ($62.44/mo dogs)', '<td class="num">$836</td><td class="num">$1,350</td><td>NAPHIA 2026 (about $70/mo dogs)'],
    ['<td class="num">$384</td><td class="num">$720</td><td>NAPHIA 2024 ($32.21/mo cats)', '<td class="num">$435</td><td class="num">$780</td><td>NAPHIA 2026 (about $36/mo cats)'],
  ],
  "guides/average-cost-of-owning-a-cat/index.html": [
    ["NAPHIA 2024 ($32.21/month average premium for cats)", "NAPHIA 2026 (about $36/month average premium for cats)"],
    ["NAPHIA 2024 puts the average accident-and-illness premium at $32.21/month, or about $387/year. Over a 14-year lifespan that's $5,418.",
     "NAPHIA's 2026 report puts the average accident-and-illness premium at about $36/month, or about $435/year. Over a 14-year lifespan that's about $6,100."],
    ["average cat premium $32.21/month", "average cat premium about $36/month"],
  ],
  "guides/average-cost-of-owning-a-dog/index.html": [
    ["NAPHIA 2024 puts the average accident-and-illness premium at $62/month for dogs (~$744/year). Over a 12-year lifespan that's $8,928.",
     "NAPHIA's 2026 report puts the average accident-and-illness premium at about $70/month for dogs (~$836/year). Over a 12-year lifespan that's about $10,000."],
    ["average accident+illness premium $62.44/month for dogs", "average accident+illness premium about $70/month for dogs"],
  ],
  "pet-insurance-vs-savings/index.html": [
    ["NAPHIA's 2024 State of the Industry reports an average accident-and-illness premium of about $62/month for dogs and $32/month for cats",
     "NAPHIA's 2026 State of the Industry reports an average accident-and-illness premium of about $70/month for dogs and $36/month for cats"],
    [`Dog</td><td>Puppy</td><td class="num">$25</td><td class="num">$45</td><td class="num">$75</td>`, `Dog</td><td>Puppy</td><td class="num">$31</td><td class="num">$56</td><td class="num">$89</td>`],
    [`Dog</td><td>Adult</td><td class="num">$30</td><td class="num">$55</td><td class="num">$90</td>`, `Dog</td><td>Adult</td><td class="num">$39</td><td class="num">$70</td><td class="num">$112</td>`],
    [`Dog</td><td>Senior</td><td class="num">$60</td><td class="num">$95</td><td class="num">$160</td>`, `Dog</td><td>Senior</td><td class="num">$78</td><td class="num">$117</td><td class="num">$195</td>`],
    [`Cat</td><td>Kitten</td><td class="num">$12</td><td class="num">$22</td><td class="num">$40</td>`, `Cat</td><td>Kitten</td><td class="num">$16</td><td class="num">$27</td><td class="num">$47</td>`],
    [`Cat</td><td>Adult</td><td class="num">$15</td><td class="num">$30</td><td class="num">$55</td>`, `Cat</td><td>Adult</td><td class="num">$20</td><td class="num">$36</td><td class="num">$65</td>`],
    [`Cat</td><td>Senior</td><td class="num">$30</td><td class="num">$55</td><td class="num">$90</td>`, `Cat</td><td>Senior</td><td class="num">$38</td><td class="num">$68</td><td class="num">$107</td>`],
    ["NAPHIA — 2024 State of the Industry", "NAPHIA — 2026 State of the Industry"],
  ],
  "pet-cost-simulator/index.html": [
    ["(about $749/year for dogs, $386/year for cats per NAPHIA 2025)", "(about $836/year for dogs, $435/year for cats per NAPHIA 2026)"],
    ["['Insurance premiums (dog $749/yr, cat $386/yr) & claims', 'NAPHIA State of the Industry, 2025', 'https://naphia.org/news/naphia-news/soi-report-2025/']",
     "['Insurance premiums (dog $836/yr, cat $435/yr) & claims', 'NAPHIA State of the Industry, 2026', 'https://naphia.org/industry-data/']"],
    ["(b.species === 'cat' ? 386 : 749) * years;     // NAPHIA 2025 avg A&I premium", "(b.species === 'cat' ? 435 : 836) * years;     // NAPHIA 2026 avg A&I premium"],
  ],
  "breeds/beagle-cost/index.html": [
    ["about $35–$100 a month for an adult (about $62 typical", "about $39–$112 a month for an adult (about $70 typical", 3],
    ["$28–$80 a month for a puppy", "$31–$89 a month for a puppy", 2],
    ["about $70–$175 a month", "about $78–$195 a month", 2],
  ],
  "cat-cost-calculator/index.html": [
    ["roughly $20–$60 a month (NAPHIA-aligned", "roughly $20–$65 a month (NAPHIA-aligned", 2],
    ["$20–$60/month (NAPHIA-aligned", "$20–$65/month (NAPHIA-aligned"],
  ],
  "guides/cat-vet-visit-cost/index.html": [
    ["run $18–$58 a month, about $32 typical", "run $20–$65 a month, about $36 typical"],
  ],
  "guides/dog-vs-cat-lifetime-cost/index.html": [
    ["about $35–$100/mo for dogs (typical about $62) and $18–$58/mo for cats (typical about $32;", "about $39–$112/mo for dogs (typical about $70) and $20–$65/mo for cats (typical about $36;", 2],
    ["roughly $8,900 over a 12-year dog lifespan and $5,800 over a 15-year", "roughly $10,100 over a 12-year dog lifespan and $6,500 over a 15-year", 2],
  ],
};
for (const [f, reps] of Object.entries(EXACT)) {
  let s = rd(f);
  for (const [a, b, n = 1] of reps) {
    if (!s.includes(a) && s.includes(b)) continue; // already applied
    const c = s.split(a).length - 1;
    if (c !== n) throw new Error(`${f}: expected ${n} of "${a.slice(0, 60)}", found ${c}`);
    s = s.split(a).join(b);
  }
  wr(f, s);
}

// Label sweep: "NAPHIA 2024" / "NAPHIA's 2024" -> 2026 in published HTML and the calculator.
const SKIP = /^(node_modules|\.git|\.claude|docs|audit|scripts|tests|_research|breed_images|\.playwright-mcp)$/;
let n = 0;
(function walk(dir) {
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.test(d.name)) continue;
    const p = path.join(dir, d.name);
    if (d.isDirectory()) { walk(p); continue; }
    if (!/\.html$|^calculator(-\d+[a-z])?\.js$/.test(d.name)) continue;
    const s = fs.readFileSync(p, "utf8"), t = s.replace(/NAPHIA('s)? 2024/g, (_, q) => { n++; return "NAPHIA" + (q || "") + " 2026"; });
    if (t !== s) fs.writeFileSync(p, t);
  }
})(ROOT);
console.log("label replacements: " + n);
