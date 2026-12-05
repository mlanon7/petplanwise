/* One-shot cleanup (2026-12-04), follow-up to the 2026-12 growth sprint.
 *  1. Breed snapshot chips: drop the emoji icons (portfolio rule: no emojis in
 *     published copy). Weight chip gains a "Weight" label so it still reads.
 *     The generators that emit these chips are patched the same way.
 *  2. guides/heartworm-treatment-cost: worked example said $190 for a $1,200
 *     bill at 80% with the deductible already met; 20% of $1,200 is $240.
 *  3. guides/pet-mri-ct-cost: description/lede/list said MRI $1,800–$3,500 and
 *     CT $1,200–$2,500; the page's own cost table (and the guides hub card)
 *     say MRI $1,500–$3,500 and CT $1,000–$2,500. Copy now follows the table.
 *  4. "Last updated" stamp + JSON-LD dateModified on every non-breed page whose
 *     content changed in the 2026-12 sprint (commits a08bdc05, 7f48fbd0) and
 *     still showed a May/June date. Breed pages keep "Last reviewed: May 2026"
 *     because that line dates the cost-data review, which did not change.
 * Assertion-based: every replacement must match an exact count; any failure
 * aborts with no writes. Usage: node scripts/cleanup-2026-12.js [--dry]
 */
const fs = require("fs"), path = require("path"), cp = require("child_process");
const DRY = process.argv.includes("--dry");
const ROOT = path.join(__dirname, "..");
const out = new Map(), errs = [];
const read = f => out.has(f) ? out.get(f) : fs.readFileSync(path.join(ROOT, f), "utf8");
function rep(f, a, b, n) {
  const s = read(f), c = s.split(a).length - 1;
  if (n !== undefined && c !== n) { errs.push(`${f}: expected ${n}, found ${c}: ${a.slice(0, 60)}`); return; }
  out.set(f, s.split(a).join(b));
}

/* 1. Breed chips */
const CHIP = 'color:var(--primary-700,#115E59);">';
const breedDirs = fs.readdirSync(path.join(ROOT, "breeds")).filter(d => /-cost$/.test(d) && !/-cost-in-/.test(d));
let chipPages = 0;
for (const d of breedDirs) {
  const f = `breeds/${d}/index.html`;
  if (!fs.existsSync(path.join(ROOT, f))) continue;
  const s = read(f);
  if (!s.includes("breed-snapshot-chips")) continue;
  let t = s;
  for (const [a, b] of [["💵 ", ""], ["⚖️ ", "Weight "], ["⚖ ", "Weight "], ["⚡ ", ""], ["🕒 ", ""], ["👶 ", ""], ["🧒 ", ""], ["👤 ", ""]])
    t = t.split(CHIP + a).join(CHIP + b);
  if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(t)) errs.push(`${f}: emoji remains after chip cleanup`);
  if (t !== s) { out.set(f, t); chipPages++; }
}
if (chipPages !== 71) errs.push(`expected 71 breed pages with chips, got ${chipPages}`);

/* generators */
rep("scripts/inject-breed-intro-block.js", 'emoji: "👶"', 'emoji: ""', 1);
rep("scripts/inject-breed-intro-block.js", 'emoji: "🧒"', 'emoji: ""', 1);
rep("scripts/inject-breed-intro-block.js", 'emoji: "👤"', 'emoji: ""', 1);
rep("scripts/inject-breed-intro-block.js", "' + kid.emoji + ' ' + escapeHtml(kid.text)", "' + escapeHtml(kid.text)", 1);
rep("scripts/inject-breed-intro-block.js", '">⚖️ \' + ', '">Weight \' + ', 1);
rep("scripts/inject-breed-intro-block.js", '">⚡ Energy', '">Energy', 1);
rep("scripts/inject-breed-intro-block.js", '">🕒 Alone', '">Alone', 1);
rep("scripts/add-five-more-breeds.js", '"👶 Great with kids"', '"Great with kids"', 1);
rep("scripts/add-five-more-breeds.js", '"🧒 Best with respectful kids"', '"Best with respectful kids"', 1);
rep("scripts/add-five-more-breeds.js", '"👤 Adult-only home best"', '"Adult-only home best"', 1);
rep("scripts/add-five-more-breeds.js", '">⚖️ \' + ', '">Weight \' + ', 1);
rep("scripts/add-five-more-breeds.js", '">⚡ Energy', '">Energy', 1);
rep("scripts/add-five-more-breeds.js", '">🕒 Alone', '">Alone', 1);
rep("scripts/add-price-keyword.js", 'html.indexOf("💵 ") === -1', 'html.indexOf(">Price: ") === -1', 1);
rep("scripts/add-price-keyword.js", '"💵 Price: "', '"Price: "', 2);

/* 2. Heartworm worked example */
rep("guides/heartworm-treatment-cost/index.html",
  '$250 deductible met</td><td class="num">$190</td>', '$250 deductible met</td><td class="num">$240</td>', 1);

/* 3. MRI/CT copy follows the page's table */
rep("guides/pet-mri-ct-cost/index.html", "MRI costs $1,800–$3,500; pet CT scan costs $1,200–$2,500", "MRI costs $1,500–$3,500; pet CT scan costs $1,000–$2,500", 3);
rep("guides/pet-mri-ct-cost/index.html", "good for trauma assessment; $1,200–$2,500.", "good for trauma assessment; $1,000–$2,500.", 1);
rep("guides/pet-mri-ct-cost/index.html", "(IVDD, brain, spinal cord); $1,800–$3,500.", "(IVDD, brain, spinal cord); $1,500–$3,500.", 1);

/* 4. Dates */
const changed = new Set(cp.execSync("git diff --name-only 911d9d2f 7f48fbd0", { cwd: ROOT, encoding: "utf8" })
  .split("\n").filter(f => f.endsWith("index.html") && !f.startsWith("breeds/")));
["guides/heartworm-treatment-cost/index.html", "guides/pet-mri-ct-cost/index.html"].forEach(f => changed.add(f));
let stamped = 0;
for (const f of changed) {
  if (!fs.existsSync(path.join(ROOT, f))) continue;
  let s = read(f), t = s;
  t = t.replace(/(Last updated: <strong>)(?:January|February|March|April|May|June|July|August|September|October|November) 2026(<\/strong>)/g, "$1December 2026$2");
  t = t.replace(/("dateModified"\s*:\s*")2026-(?:0[1-9]|1[01])-\d\d(")/g, "$12026-12-04$2");
  if (t !== s) { out.set(f, t); stamped++; }
}

/* validate JSON-LD in every file we would write */
for (const [f, s] of out) {
  if (!f.endsWith(".html")) continue;
  for (const m of s.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { JSON.parse(m[1]); } catch (e) { errs.push(`${f}: JSON-LD ${e.message}`); }
  }
}
if (errs.length) { console.error("ABORT — no files written\n" + errs.join("\n")); process.exit(1); }
console.log(`breed chip pages: ${chipPages}; date-stamped pages: ${stamped}; files to write: ${out.size}`);
if (DRY) { console.log("(dry run)"); process.exit(0); }
for (const [f, s] of out) fs.writeFileSync(path.join(ROOT, f), s);
console.log("written");
for (const f of [...out.keys()].filter(f => f.endsWith(".js"))) cp.execFileSync(process.execPath, ["--check", path.join(ROOT, f)]);
console.log("patched generators pass node --check");
