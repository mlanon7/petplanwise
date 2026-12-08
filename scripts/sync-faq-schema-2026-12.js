#!/usr/bin/env node
/* sync-faq-schema-2026-12.js (one-shot, idempotent)
   Sibling of sync-breed-faq-schema-2026-12.js for the remaining pages whose
   FAQPage JSON-LD did not mirror the visible FAQ (<details>/<summary>).
   Structured data must match visible content, so for each page this:
     1. shows any question that existed only in the schema as a visible
        <details> at the top of the page's FAQ (same markup as its siblings),
        except the near-duplicates listed in DROP, which are already visible
        under slightly different wording;
     2. makes the FAQPage block mirror the visible FAQ. When the questions
        already line up, only the differing answer strings are patched in
        place; otherwise the block is rebuilt from the visible FAQ.
   No copy is written here: every question and answer is read from the page.
   Writes nothing if any page fails a check.
   Usage: node scripts/sync-faq-schema-2026-12.js [--dry] */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const DRY = process.argv.includes("--dry");
const FILES = [
  "breeds/abyssinian-cost/index.html",
  "breeds/american-shorthair-cost/index.html",
  "breeds/australian-cattle-dog-cost/index.html",
  "breeds/belgian-malinois-cost/index.html",
  "breeds/bernedoodle-cost/index.html",
  "breeds/bernese-mountain-dog-cost/index.html",
  "breeds/border-collie-cost/index.html",
  "breeds/boston-terrier-cost/index.html",
  "breeds/boxer-cost/index.html",
  "breeds/cane-corso-cost/index.html",
  "breeds/cavalier-king-charles-cost/index.html",
  "breeds/cavapoo-cost/index.html",
  "breeds/cocker-spaniel-cost/index.html",
  "breeds/doberman-cost/index.html",
  "breeds/german-shepherd-cost/index.html",
  "breeds/goldendoodle-cost/index.html",
  "breeds/great-dane-cost/index.html",
  "breeds/havanese-cost/index.html",
  "breeds/labradoodle-cost/index.html",
  "breeds/maltese-cost/index.html",
  "breeds/mastiff-cost/index.html",
  "breeds/miniature-schnauzer-cost/index.html",
  "breeds/munchkin-cost/index.html",
  "breeds/newfoundland-cost/index.html",
  "breeds/norwegian-forest-cat-cost/index.html",
  "breeds/pomeranian-cost/index.html",
  "breeds/pug-cost/index.html",
  "breeds/russian-blue-cost/index.html",
  "breeds/saint-bernard-cost/index.html",
  "breeds/savannah-cat-cost/index.html",
  "breeds/shiba-inu-cost/index.html",
  "breeds/shih-tzu-cost/index.html",
  "breeds/siberian-husky-cost/index.html",
  "breeds/vizsla-cost/index.html",
  "breeds/yorkshire-terrier-cost/index.html",
  "cat-cost-calculator/index.html",
  // state hubs whose schema-only "cost to own a pet" answer restated the quick answer (2026-12-08)
  "states/colorado-pet-cost/index.html",
  "states/indiana-pet-cost/index.html",
  "states/maryland-pet-cost/index.html",
  "states/massachusetts-pet-cost/index.html",
  "states/michigan-pet-cost/index.html",
  "states/minnesota-pet-cost/index.html",
  "states/missouri-pet-cost/index.html",
  "states/nevada-pet-cost/index.html",
  "states/new-jersey-pet-cost/index.html",
  "states/ohio-pet-cost/index.html",
  "states/oklahoma-pet-cost/index.html",
  "states/oregon-pet-cost/index.html",
  "states/tennessee-pet-cost/index.html",
  "states/virginia-pet-cost/index.html",
  "states/washington-pet-cost/index.html",
  "states/wisconsin-pet-cost/index.html",
  "guides/average-cost-of-owning-a-cat/index.html",
  "guides/cat-bloodwork-cost/index.html",
  "guides/cat-dental-cleaning-cost/index.html",
  "guides/cat-dental-extraction-cost/index.html",
  "guides/cat-neuter-cost/index.html",
  "guides/cat-sedation-cost/index.html",
  "guides/cat-vaccine-cost/index.html",
  "guides/cat-x-ray-cost/index.html",
  "guides/dog-acl-surgery-cost/index.html",
  "guides/dog-c-section-cost/index.html",
  "guides/dog-dental-cleaning-cost/index.html",
  "guides/dog-ear-infection-cost/index.html",
  "guides/dog-spay-cost/index.html",
  "guides/dog-vaccine-cost/index.html",
  "guides/dog-vs-cat-lifetime-cost/index.html",
  "guides/foreign-object-surgery-cost-dog/index.html",
  "guides/kitten-first-year-cost/index.html",
  "guides/lemonade-vs-embrace-pet-insurance/index.html",
  "guides/pet-insurance-vs-carecredit/index.html",
  "guides/pet-sedation-anesthesia-cost/index.html",
  "guides/pet-surgery-cost/index.html",
  "guides/pet-ultrasound-cost/index.html",
  "guides/puppy-first-year-cost/index.html",
  "guides/senior-dog-cost/index.html",
  "guides/vet-costs-by-state/index.html",
  "guides/why-are-vet-bills-so-expensive-in-2026/index.html",
  "index.html",
];
const DROP = {
  "guides/cat-bloodwork-cost/index.html": ["What is SDMA and why is it on the bill?"],
  "index.html": ["Is pet insurance worth it?"],
  // renamed in the visible FAQ so the pillar stops competing with the species guides
  "guides/pet-surgery-cost/index.html": ["How much does cat surgery cost?", "How much does dog surgery cost?"],
};
const text = (s) => s.replace(/<\/(p|li|ul|ol|div)>|<br\s*\/?>/g, " ").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&ndash;/g, "–").replace(/&mdash;/g, "—").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").replace(/ ([.,;:])/g, "$1").trim();
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const DETAILS = /<details[^>]*>\s*<summary[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g;
const errors = [], out = {};
for (const rel of FILES) {
  const before = fs.readFileSync(path.join(ROOT, rel), "utf8");
  const err = (m) => errors.push(rel + ": " + m);
  let h = before;
  const findBlock = (src) => {
    const hits = [];
    for (const m of src.matchAll(/(<script type="application\/ld\+json">)([\s\S]*?)<\/script>/g)) {
      let j; try { j = JSON.parse(m[2]); } catch (e) { err("JSON-LD does not parse: " + e.message); continue; }
      if (j && j["@type"] === "FAQPage") hits.push({ start: m.index + m[1].length, raw: m[2], json: j });
    }
    return hits;
  };
  let blocks = findBlock(h);
  if (blocks.length !== 1) { err("expected 1 FAQPage block, found " + blocks.length); continue; }
  const schema = blocks[0].json.mainEntity.map((q) => [text(q.name), text(q.acceptedAnswer.text)]);
  let vis = [...h.matchAll(DETAILS)].map((m) => [text(m[1]), text(m[2])]);
  if (!vis.length) { err("no visible FAQ"); continue; }
  // 1. surface schema-only questions as visible <details>
  const visQ = new Set(vis.map((v) => v[0]));
  const drop = new Set(DROP[rel] || []);
  const add = schema.filter(([q]) => !visQ.has(q) && !drop.has(q));
  let shown = 0;
  if (add.length) {
    const first = DETAILS.exec(h); DETAILS.lastIndex = 0;
    const ls = h.lastIndexOf("\n", first.index) + 1;
    const indent = h.slice(ls, first.index);
    if (indent.trim() !== "") { err("first <details> is not at the start of a line"); continue; }
    const nl = h.slice(ls - 2, ls) === "\r\n" ? "\r\n" : "\n";
    const wrapP = /<\/summary>\s*<p[ >]/.test(first[0]);
    const html = add.map(([q, a]) => indent + "<details><summary>" + esc(q) + "</summary>" + (wrapP ? "<p>" + esc(a) + "</p>" : esc(a)) + "</details>" + nl).join("");
    h = h.slice(0, ls) + html + h.slice(ls);
    shown = add.length;
    vis = [...h.matchAll(DETAILS)].map((m) => [text(m[1]), text(m[2])]);
    blocks = findBlock(h);
  }
  if (vis.some(([q, a]) => !q || !a) || new Set(vis.map((v) => v[0])).size !== vis.length) { err("empty or duplicate visible question"); continue; }
  // 2. mirror the visible FAQ in the FAQPage block
  const blk = blocks[0];
  let raw = blk.raw, mode = "in sync";
  const sameQs = schema.length === vis.length && schema.every(([q], i) => q === vis[i][0]);
  if (sameQs) {
    blk.json.mainEntity.forEach((q, i) => {
      if (text(q.acceptedAnswer.text) === vis[i][1]) return;
      const oldS = JSON.stringify(q.acceptedAnswer.text), newS = JSON.stringify(vis[i][1]);
      if (raw.split(oldS).length !== 2) { mode = "rebuild"; return; }
      raw = raw.split(oldS).join(newS); if (mode !== "rebuild") mode = "patched answers";
    });
  } else mode = "rebuild";
  if (mode === "rebuild") {
    raw = JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage",
      mainEntity: vis.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }).replace(/</g, "\u003c");
    mode = "rebuilt";
  }
  h = h.slice(0, blk.start) + raw + h.slice(blk.start + blk.raw.length);
  // verify
  const after = findBlock(h);
  const got = after.length === 1 ? after[0].json.mainEntity.map((q) => [text(q.name), text(q.acceptedAnswer.text)]) : [];
  if (got.length !== vis.length || got.some(([q, a], i) => q !== vis[i][0] || a !== vis[i][1])) { err("schema still differs from visible FAQ"); continue; }
  if ((before.match(/\r\n/g) || []).length > (h.match(/\r\n/g) || []).length + 40) { err("line endings changed"); continue; }
  console.log(rel + ": " + vis.length + " questions, " + mode + (shown ? ", " + shown + " shown as visible" : ""));
  if (h !== before) out[rel] = h;
}
if (errors.length) { console.error("ABORTED — no files written:\n  " + errors.join("\n  ")); process.exit(1); }
if (DRY) { console.log("--dry: nothing written."); process.exit(0); }
for (const [rel, h] of Object.entries(out)) fs.writeFileSync(path.join(ROOT, rel), h, "utf8");
console.log("wrote " + Object.keys(out).length + " pages.");
