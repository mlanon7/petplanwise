#!/usr/bin/env node
/* complete-guides-hub-2026-12.js (one-shot, idempotent)
   The guides hub (guides/index.html) had fallen behind the guide directories:
   four guides had no card at all, and the ItemList JSON-LD listed fewer guides
   than the hub links to. This script
     1. adds a card for each of the four unlinked guides (blurbs restate the
        target page's own title/description; no new figures), and
     2. appends an ItemList entry for every guide card that is not yet listed,
        then renumbers positions.
   Asserts each target directory exists, one ItemList block, contiguous
   positions, and that the JSON-LD still parses. Writes nothing on failure.
   Usage: node scripts/complete-guides-hub-2026-12.js [--dry] */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const DRY = process.argv.includes("--dry");
const FILE = path.join(ROOT, "guides/index.html");
const CARDS = [
  { slug: "cat-dental-extraction-cost", after: "cat-dental-cleaning-cost", h3: "Cat dental extraction", p: "About $400–$780 for a cleaning with one extraction." },
  { slug: "pet-er-vs-wait-decision-guide", after: "emergency-vet-visit-cost", h3: "Pet ER vs wait until morning", p: "When to go now and when to call your regular vet." },
  { slug: "hidden-pet-costs", after: "senior-dog-cost", h3: "Hidden pet costs", p: "12 line items that add $300–$1,500/yr." },
  { slug: "why-are-vet-bills-so-expensive-in-2026", after: "hidden-pet-costs", h3: "Why vet bills are so expensive", p: "Vet prices are up about 60% since 2014; six causes." },
];
const fail = (m) => { console.error("ABORTED — nothing written: " + m); process.exit(1); };
const before = fs.readFileSync(FILE, "utf8");
let s = before;
let addedCards = 0;
for (const c of CARDS) {
  if (!fs.existsSync(path.join(ROOT, "guides", c.slug, "index.html"))) fail("missing guide " + c.slug);
  if (s.includes('href="/guides/' + c.slug + '/"')) continue;
  const re = new RegExp('(<a class="card card-link" href="/guides/' + c.after + '/">[^\n]*</a>)(\r?\n)');
  if (!re.test(s)) fail("no anchor card for " + c.slug);
  s = s.replace(re, (all, card, nl) => card + nl + '<a class="card card-link" href="/guides/' + c.slug + '/"><h3>' + c.h3 + '</h3><p class="muted">' + c.p + "</p></a>" + nl);
  addedCards++;
}
const text = (h) => h.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim();
const blocks = [...s.matchAll(/<script type="application\/ld\+json">(\s*\{\s*"@context": "https:\/\/schema\.org",\s*"@type": "ItemList",[\s\S]*?)<\/script>/g)];
if (blocks.length !== 1) fail("expected 1 ItemList block, found " + blocks.length);
let blk = blocks[0][1];
const nl = blk.includes("\r\n") ? "\r\n" : "\n";
const listed = new Set(JSON.parse(blk).itemListElement.map((i) => i.url));
let addedItems = 0;
const seen = new Set();
for (const m of s.matchAll(/<a class="card card-link" href="\/guides\/([a-z0-9-]+)\/"><h3>([\s\S]*?)<\/h3>/g)) {
  const url = "https://petplanwise.com/guides/" + m[1] + "/";
  if (listed.has(url) || seen.has(url)) continue;
  seen.add(url);
  const item = ["," , "    {", '      "@type": "ListItem",', '      "position": 0,', '      "name": ' + JSON.stringify(text(m[2])) + ",", '      "url": "' + url + '"', "    }"].join(nl);
  const end = blk.lastIndexOf("}" + nl + "  ]");
  if (end < 0) fail("ItemList end not found");
  blk = blk.slice(0, end + 1) + item + blk.slice(end + 1);
  addedItems++;
}
let pos = 0;
blk = blk.replace(/"position": \d+/g, () => '"position": ' + (++pos));
let items;
try { items = JSON.parse(blk).itemListElement; } catch (e) { fail("ItemList does not parse: " + e.message); }
if (items.some((it, i) => it.position !== i + 1) || new Set(items.map((i) => i.url)).size !== items.length) fail("positions or duplicate URLs wrong");
s = s.replace(blocks[0][1], () => blk);
for (const m of s.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) { try { JSON.parse(m[1]); } catch (e) { fail("JSON-LD does not parse: " + e.message); } }
console.log("+" + addedCards + " cards, +" + addedItems + " ItemList entries (" + items.length + " total)");
if (DRY) { console.log("--dry: nothing written."); process.exit(0); }
if (s !== before) fs.writeFileSync(FILE, s, "utf8");
console.log(s === before ? "already complete." : "wrote guides/index.html");
