/* Loads the shipped cost engine (assets/js/calculator.js + csv-loader.js) in Node, the way
   tests/calculator.test.js does, so generators quote exactly what the on-page widgets compute.
   Usage: const E = await require("./lib-engine")(); E.computePet("dog", {...}) */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
module.exports = async function loadEngine() {
  const def = (n, v) => Object.defineProperty(global, n, { value: v, writable: true, configurable: true });
  def("localStorage", { getItem: () => null, setItem() {}, removeItem() {} });
  def("document", undefined); // engine-only: the UI mount code returns early without a document
  def("window", { location: { origin: "x", pathname: "/", search: "", hash: "" }, history: {}, addEventListener() {} });
  def("navigator", {});
  def("fetch", url => { const f = path.join(ROOT, String(url).replace(/^\//, "").split("?")[0]);
    return Promise.resolve({ ok: fs.existsSync(f), text: () => Promise.resolve(fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "") }); });
  for (const f of ["assets/data/csv-loader.js", "assets/js/calculator.js"]) (0, eval)(fs.readFileSync(path.join(ROOT, f), "utf8"));
  if (window.PETCOST_DATA.ready) await window.PETCOST_DATA.ready();
  return Object.assign({ D: window.PETCOST_DATA }, window.PetCostEngine);
};
