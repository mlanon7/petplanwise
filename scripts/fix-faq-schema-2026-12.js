#!/usr/bin/env node
/* One-shot (2026-12-08): make each page's FAQPage JSON-LD match the FAQ readers see.
   scripts/check-faq-schema.js found 10 mismatches on 5 pages:
   - Boarding, grooming, training: the marked-up "How much does ... cost?" answer was not on the
     page, and it restated a lede that disagreed with the sources in base-costs.csv. The lede and a
     new visible FAQ now give the sourced figures (CareCredit; PetPlace), the per-option tables stay
     as labelled estimates, and two training rows move to the PetPlace bounds.
   - Pet insurance vs. savings (tool and guide): markup rebuilt from the visible FAQ; the tool page
     gains a visible "How much does pet insurance cost?" answer.
   - Pet cost simulator: its three marked-up questions had no visible FAQ; one is added.
   After the edits, every page's FAQPage mainEntity is rebuilt from its visible .faq <details>.
   Every exact replacement must match, or the script throws.
   Usage: node scripts/fix-faq-schema-2026-12.js */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const rd = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const wr = (p, s) => fs.writeFileSync(path.join(ROOT, p), s);
// The pages mix LF and CRLF, so a pattern with "\n" also tries "\r\n"; the file is never re-ended.
function rep(s, a, b, label) {
  if (!s.includes(a) && s.includes(a.replace(/\n/g, "\r\n"))) { a = a.replace(/\n/g, "\r\n"); b = b.replace(/\n/g, "\r\n"); }
  if (!s.includes(a)) throw new Error(label + ": text not found: " + a.slice(0, 80));
  return s.replace(a, b);
}
const strip = h => h.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const details = (q, a) => `<details><summary>${q}</summary><p>${a}</p></details>`;

// Rebuild FAQPage mainEntity from the visible FAQ: the <details> inside each class="faq" block.
function syncLd(s, label) {
  const qa = [];
  for (const blk of s.matchAll(/<div class="faq"[^>]*>([\s\S]*?)<\/div>/g))
    for (const m of blk[1].matchAll(/<details[^>]*>\s*<summary[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g)) qa.push([strip(m[1]), strip(m[2])]);
  if (!qa.length) throw new Error(label + ": no visible FAQ");
  let found = false;
  s = s.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/g, (all, a, body, c) => {
    let j; try { j = JSON.parse(body); } catch (e) { return all; }
    if (j["@type"] !== "FAQPage") return all;
    found = true;
    j.mainEntity = qa.map(([q, t]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: t } }));
    const multi = /\n/.test(body.trim());
    return a + (multi ? "\n  " + JSON.stringify(j) + "\n  " : JSON.stringify(j)) + c;
  });
  if (!found) throw new Error(label + ": no FAQPage JSON-LD");
  return s;
}

const PAGES = {
  "guides/dog-boarding-cost/index.html": s => {
    const lede = "Overnight dog boarding costs <strong>$33–$185 a night</strong>, about <strong>$47</strong> at a mid-range facility (CareCredit, citing the 2025 Synchrony cost study). By option, our estimates: standard kennels $25–$60, luxury suites $70–$200 and in-home sitters $35–$120 a night; daycare $25–$80 a day.";
    s = rep(s, "Most overnight boarding runs <strong>$25–$100/night</strong>. Standard kennels: <strong>$30–$60</strong>. Luxury suites: <strong>$80–$150</strong>. In-home sitters via Rover: <strong>$35–$90</strong>. Daycare alone: <strong>$25–$50/day</strong>.", lede, "boarding lede");
    return rep(s, '<div class="faq" style="max-width: var(--readw)">\n      <details><summary>What\'s required',
      '<div class="faq" style="max-width: var(--readw)">\n      ' + details("How much does dog boarding cost per night?", strip(lede)) + '\n      <details><summary>What\'s required', "boarding faq");
  },
  "guides/dog-grooming-cost/index.html": s => {
    const lede = "A basic bath starts around <strong>$30</strong> and a nail trim around <strong>$12</strong> at PetSmart's posted prices (CareCredit). A full groom with a haircut runs <strong>$60–$180</strong> by size and coat, our estimate in the table below. Coated breeds (Poodles, Doodles, Goldens, Bichons) cost the most, and mobile grooming adds about $20–$40.";
    s = rep(s, "Bath-and-tidy on a small dog: <strong>$30–$70</strong>. Full groom: <strong>$60–$150+</strong>. Coated breeds (Poodles, Doodles, Goldens, Bichons) run highest. Mobile and home-visit grooming adds $20–$40 over salon pricing.", lede, "grooming lede");
    return rep(s, '<div class="faq" style="max-width: var(--readw)">\n      <details><summary>How often',
      '<div class="faq" style="max-width: var(--readw)">\n      ' + details("How much does dog grooming cost?", strip(lede)) + '\n      <details><summary>How often', "grooming faq");
  },
  "guides/dog-training-cost/index.html": s => {
    const lede = "A group training program costs <strong>$150–$300</strong> and private sessions <strong>$70–$150</strong> each (PetPlace). Board-and-train runs about <strong>$1,000–$2,500 a week</strong> and a veterinary behaviorist consult <strong>$300–$600</strong>, our estimates.";
    s = rep(s, "Group puppy class: <strong>$100–$300 for 4–6 weeks</strong>. Private 1:1: <strong>$80–$200/hour</strong>. Board-and-train: <strong>$1,000–$2,500+/week</strong>. Behaviorist consults: <strong>$300–$600/session</strong>.", lede, "training lede");
    s = rep(s, '<td>Group puppy class (4–6 weeks)</td><td>Socialization + basics</td><td class="num">$100</td>', '<td>Group puppy class (4–6 weeks)</td><td>Socialization + basics</td><td class="num">$150</td>', "training row group");
    s = rep(s, '<td>Private 1:1 (per hour)</td><td>Specific issues</td><td class="num">$80</td><td class="num">$130</td><td class="num">$200</td>', '<td>Private 1:1 (per session)</td><td>Specific issues</td><td class="num">$70</td><td class="num">$130</td><td class="num">$150</td>', "training row private");
    return rep(s, '<div class="faq" style="max-width: var(--readw)">\n      <details><summary>Is board',
      '<div class="faq" style="max-width: var(--readw)">\n      ' + details("How much does dog training cost?", strip(lede)) + '\n      <details><summary>Is board', "training faq");
  },
  "pet-insurance-vs-savings/index.html": s => {
    s = rep(s, "<details><summary>Is pet insurance worth it?</summary><p>It depends on your savings buffer and your pet's risk profile. The calculator above models both for you specifically.</p></details>",
      details("Is pet insurance worth it?", "It depends on your savings buffer and your pet's risk profile. Insurance is most useful as protection against a large, unexpected accident or illness bill: one major event can repay years of premiums, while a pet that stays healthy usually leaves self-savings ahead. The calculator above models both for you.")
      + "\n        " + details("How much does pet insurance cost?", "NAPHIA's 2026 State of the Industry puts the average accident-and-illness premium at about $70 a month for dogs and $36 a month for cats. Our planning range for an adult is $39–$112 a month for a dog and $20–$65 for a cat; age, breed, location and the deductible move the price."), "tool faq");
    return s;
  },
  "guides/pet-insurance-vs-savings/index.html": s => s,
  "pet-cost-simulator/index.html": s => {
    const faq = [
      ["How much does a dog cost over its lifetime?", "Synchrony's Lifetime of Care study (2025) puts a dog's lifetime cost at $22,125–$60,602, but the figure varies widely. Routine care is predictable; the spread comes from rare, expensive health events. This simulator shows the whole range for your breed rather than a single average."],
      ["Is pet insurance worth it?", "Insurance rarely lowers the average lifetime cost; premiums (NAPHIA 2026 averages: about $836 a year for dogs and $435 for cats) are the price of a smaller worst case. It trades a rare five-figure bill for a fixed yearly cost. Run your own break-even in the <a href=\"/pet-insurance-vs-savings/\">insurance vs. savings calculator</a>."],
      ["How are these numbers calculated?", "Each simulated lifetime adds the predictable yearly costs over the pet's lifespan, then draws major health events from published incidence rates weighted by breed and gives each event a cost from published U.S. ranges. Running 10,000 lifetimes gives the distribution. The methods and sources are under How this works above. These are planning estimates, not predictions."],
    ];
    const block = '    <section class="sim-faq" style="margin-top:24px;">\n      <h2>Frequently asked</h2>\n      <div class="faq" style="max-width: var(--readw)">\n'
      + faq.map(([q, a]) => "        " + details(q, a)).join("\n") + "\n      </div>\n    </section>\n\n";
    return rep(s, '    <div class="sim-reviewer">', block + '    <div class="sim-reviewer">', "simulator faq");
  },
};

for (const [p, edit] of Object.entries(PAGES)) {
  const orig = rd(p);
  const s = syncLd(edit(orig), p);
  if (s !== orig) { wr(p, s); console.log("updated", p); }
}
