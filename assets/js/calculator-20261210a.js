/* =============================================================
   Pet Cost Calculator Engine — single source of truth.
   Vanilla JS, no deps. Mounts onto any element with data-calculator.
   Data is loaded async from /assets/data/csv/*.csv via csv-loader.js;
   we wait for window.PETCOST_DATA.ready() before mounting.
   ============================================================= */
(function () {
  "use strict";
  window.PetCostEngine = window.PetCostEngine || {};
  var D = window.PETCOST_DATA = window.PETCOST_DATA || {};

  var fmt = function (n) { return "$" + Math.round(n).toLocaleString("en-US"); };
  var fmtRange = function (lo, hi) { return fmt(lo) + " – " + fmt(hi); };

  /* ---------- multiplier helpers ---------- */
  function pickAge(species, stage, key) {
    var m = (D.ageMultipliers || {})[species] || {};
    var stageMap = m[stage] || m.adult || {};
    if (typeof stageMap === "number") return stageMap;
    return (stageMap[key] != null) ? stageMap[key] : (stageMap.default != null ? stageMap.default : 1);
  }
  function pickLifestyle(level, key) {
    var m = (D.lifestyleMultipliers || {})[level] || (D.lifestyleMultipliers || {}).standard || {};
    if (typeof m === "number") return m;
    return (m[key] != null) ? m[key] : (m.default != null ? m.default : 1);
  }
  function pickState(state, key) {
    var v = (D.stateMultipliers || {})[state];
    if (!v) return 1;
    return (D.stateAdjusted && D.stateAdjusted.has(key)) ? v : 1;
  }
  function pickCity(slug, key) {
    if (!slug) return 1;
    var c = (D.cityMultipliers || {})[slug];
    if (!c) return 1;
    return (D.stateAdjusted && D.stateAdjusted.has(key)) ? c.mult : 1;
  }
  function pickBreed(slug) { return (slug && D.breeds) ? D.breeds[slug] : null; }
  function breedMult(b, key) {
    if (!b) return 1;
    if (key === "grooming") return b.grooming || 1;
    // health risk means more vet visits and dental work; it does not change vaccine or preventive prices
    if (["routine_vet","dental"].indexOf(key) >= 0) return b.healthRisk || 1;
    return 1;
  }
  function applyM(b, m) { return { low: b.low * m, typical: b.typical * m, high: b.high * m }; }
  function combine() {
    var acc = { low: 0, typical: 0, high: 0 };
    for (var i = 0; i < arguments.length; i++) {
      var x = arguments[i] || {};
      acc = { low: acc.low + (x.low || 0), typical: acc.typical + (x.typical || 0), high: acc.high + (x.high || 0) };
    }
    return acc;
  }

  function humanCat(k) {
    return ({
      food:"Food", treats:"Treats", litter:"Litter", routine_vet:"Routine vet care",
      vaccines:"Vaccines", preventatives:"Flea/tick & heartworm", grooming:"Grooming",
      training:"Training", boarding:"Boarding / daycare", supplies:"Supplies",
      license:"License/registration", dental:"Dental care", insurance:"Pet insurance"
    })[k] || k;
  }

  /* ---------- THE ENGINE ---------- */
  function computePet(species, opts) {
    opts = opts || {};
    var breed = pickBreed(opts.breed);
    var effectiveSize = (breed && breed.size) ? breed.size : (opts.size || "medium");
    var cats = (species === "dog")
      ? ["food","treats","routine_vet","vaccines","preventatives","grooming","training","boarding","supplies","license"]
      : ["food","treats","litter","routine_vet","vaccines","preventatives","dental","supplies","grooming"];

    var breakdown = [];
    var annual = { low: 0, typical: 0, high: 0 };

    cats.forEach(function (k) {
      var base = ((D.baseCosts || {})[species] || {})[k];
      if (!base) return;
      var sizeMult = (species === "dog") ? ((D.sizeMultipliers || {})[effectiveSize] || 1) : 1;
      var ageMult = pickAge(species, opts.stage, k);
      var lifeMult = pickLifestyle(opts.lifestyle, k);
      var locMult = opts.city ? pickCity(opts.city, k) : pickState(opts.state, k);
      // vaccines are priced per dose, not by weight; preventives are priced by weight band
      var bMult = breedMult(breed, k);
      var isSizeKey = ["food","grooming","boarding","preventatives","supplies","insurance","routine_vet"].indexOf(k) >= 0;
      var m = (isSizeKey ? sizeMult : 1) * ageMult * lifeMult * locMult * bMult;
      var cost = applyM(base, m);
      breakdown.push({ key: k, name: humanCat(k), cost: cost });
      annual = combine(annual, cost);
    });

    if (opts.insurance === "yes") {
      var ip = ((D.insurance || {}).monthlyPremium || {})[species];
      var stageKey = species === "cat" ? (opts.stage === "puppy" ? "kitten" : opts.stage) : (opts.stage === "kitten" ? "puppy" : opts.stage);
      var p = ip ? (ip[stageKey] || ip.adult) : null;
      if (p) {
        var ins = { low: p.low * 12, typical: p.typical * 12, high: p.high * 12 };
        breakdown.push({ key: "insurance", name: "Pet insurance", cost: ins });
        annual = combine(annual, ins);
      }
    }

    var oneBlock = ((D.firstYearOneTime || {})[species] || {});
    var oneTime = { low: 0, typical: 0, high: 0 };
    Object.keys(oneBlock).forEach(function (k) { oneTime = combine(oneTime, oneBlock[k]); });
    if (oneTime.typical === 0) {
      oneTime = { low: annual.low * 0.10, typical: annual.typical * 0.12, high: annual.high * 0.18 };
    }

    var years;
    if (breed && breed.avgLife) years = breed.avgLife;
    else if (species === "dog") years = ((D.lifeExpectancy || {}).dog || {})[effectiveSize] || 12;
    else if (species === "cat") years = ((D.lifeExpectancy || {}).cat || {})[opts.indoor === "outdoor" ? "outdoor" : "indoor"] || 14;
    else years = 12;

    var firstYear = combine(annual, oneTime);

    /* ---- Phase-weighted lifetime projection ----
       Don't multiply the *current* stage's annual cost by full lifespan
       (the old logic made a "senior in Manhattan, premium lifestyle"
       project to $213K because it modeled senior costs for every year).
       Instead, split the projection into puppy/kitten + adult + senior
       phases, re-compute the annual for each phase, then sum. */
    function annualForStage(stg) {
      var a = { low: 0, typical: 0, high: 0 };
      cats.forEach(function (k) {
        var base = ((D.baseCosts || {})[species] || {})[k];
        if (!base) return;
        var sizeMult = (species === "dog") ? ((D.sizeMultipliers || {})[effectiveSize] || 1) : 1;
        var ageMult = pickAge(species, stg, k);
        var lifeMult = pickLifestyle(opts.lifestyle, k);
        var locMult = opts.city ? pickCity(opts.city, k) : pickState(opts.state, k);
        var bMult = breedMult(breed, k);
        var isSizeKey = ["food","grooming","boarding","preventatives","supplies","insurance","routine_vet"].indexOf(k) >= 0;
        var m = (isSizeKey ? sizeMult : 1) * ageMult * lifeMult * locMult * bMult;
        a = combine(a, applyM(base, m));
      });
      if (opts.insurance === "yes") {
        var ip = ((D.insurance || {}).monthlyPremium || {})[species];
        var stageKey = species === "cat" ? (stg === "puppy" ? "kitten" : stg) : (stg === "kitten" ? "puppy" : stg);
        var p = ip ? (ip[stageKey] || ip.adult) : null;
        if (p) a = combine(a, { low: p.low * 12, typical: p.typical * 12, high: p.high * 12 });
      }
      return a;
    }
    var puppyStage = species === "dog" ? "puppy" : "kitten";
    var puppyAnnual = annualForStage(puppyStage);
    var adultAnnual = annualForStage("adult");
    var seniorAnnual = annualForStage("senior");
    /* Year allocation: puppyhood ~1yr, senior ~20% of life (min 2, max 4),
       remainder is adult. One-time first-year costs apply once. */
    var seniorYears = Math.min(4, Math.max(2, Math.round(years * 0.20)));
    var puppyYears = 1;
    var adultYears = Math.max(1, years - puppyYears - seniorYears);
    var lifetime = {
      low:     puppyAnnual.low     * puppyYears + adultAnnual.low     * adultYears + seniorAnnual.low     * seniorYears + oneTime.low,
      typical: puppyAnnual.typical * puppyYears + adultAnnual.typical * adultYears + seniorAnnual.typical * seniorYears + oneTime.typical,
      high:    puppyAnnual.high    * puppyYears + adultAnnual.high    * adultYears + seniorAnnual.high    * seniorYears + oneTime.high
    };

    var monthly = { low: annual.low / 12, typical: annual.typical / 12, high: annual.high / 12 };
    var ef = (D.emergencyFund || {})[species] || { low: 1500, typical: 3000, high: 6000 };

    /* Per-phase annual costs + year allocation, exposed so the UI can chart
       the phase-weighted projection (the engine's defining feature). */
    var phases = [
      { key: puppyStage, label: species === "cat" ? "Kitten" : "Puppy", years: puppyYears, annual: puppyAnnual },
      { key: "adult", label: "Adult", years: adultYears, annual: adultAnnual },
      { key: "senior", label: "Senior", years: seniorYears, annual: seniorAnnual }
    ];

    return {
      breakdown: breakdown, annual: annual, firstYear: firstYear, lifetime: lifetime,
      monthly: monthly, oneTime: oneTime, years: years, emergencyFund: ef, phases: phases
    };
  }

  /* ---------- Insurance vs. savings: one covered bill against premiums ----------
     The bill falls in one policy year, so the deductible and the annual limit apply to it once.
     Premiums are paid every month of the modeled period, whether or not the bill happens.
     breakEven = the single-bill size at which the payout equals the premiums; null when the
     payout can never reach them (0% reimbursement, or an annual limit below the premiums). */
  function insuranceVsSavings(i) {
    var num = function (v, lo, hi) { v = Number(v); if (!isFinite(v)) v = 0; return Math.min(hi, Math.max(lo, v)); };
    var premium = num(i.premium, 0, 1e6), deductible = num(i.deductible, 0, 1e7), r = num(i.reimbursement, 0, 100) / 100;
    var limit = num(i.annualLimit, 0, 1e8), bill = num(i.bill, 0, 1e8), years = num(i.years, 1, 50);
    var premiums = premium * 12 * years;
    var payout = Math.min(limit, Math.max(0, bill - deductible) * r);
    var withIns = premiums + bill - payout, without = bill;
    var breakEven = (r > 0 && limit >= premiums) ? deductible + premiums / r : null;
    var diff = without - withIns; // > 0: insurance costs less
    return { premiums: premiums, payout: payout, withIns: withIns, without: without, breakEven: breakEven, years: years,
      deductible: deductible, reimbursement: r * 100, limit: limit, bill: bill,
      winner: Math.abs(diff) < 1 ? "even" : diff > 0 ? "insurance" : "savings", difference: Math.abs(diff) };
  }

  window.PetCostEngine.computePet = computePet;
  window.PetCostEngine.insuranceVsSavings = insuranceVsSavings;
  window.PetCostEngine.fmt = fmt;
  window.PetCostEngine.fmtRange = fmtRange;

  /* ============================================================
     UI MOUNTING (browser only — guarded by document existence)
     ============================================================ */
  if (typeof document === "undefined" || !document.addEventListener) return;

  function el(tag, attrs, children) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === "class") e.className = attrs[k];
      else if (k === "html") e.innerHTML = attrs[k];
      else if (k.indexOf("on") === 0) e.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    }
    if (children) (Array.isArray(children) ? children : [children]).forEach(function (c) {
      if (c == null) return;
      e.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    });
    return e;
  }

  // v2: v1 saved every option, so a breed page's preset (premium + insurance) leaked into other calculators
  function lsKey(t) { return "petcost:v2:" + t; }
  function loadOpts(t) { try { return JSON.parse(localStorage.getItem(lsKey(t))) || null; } catch (e) { return null; } }
  function saveOpts(t, o) { try { localStorage.setItem(lsKey(t), JSON.stringify(o)); } catch (e) {} }

  function track(name, props) {
    try {
      if (window.__petcostDebug) console.log("[track]", name, props);
      if (window.ppwTrack) window.ppwTrack(name, Object.assign({ page_type: window.ppwPageType ? window.ppwPageType() : "" }, props || {}));
    } catch (e) {}
  }
  function updateUrlState(opts) {
    if (!window.history || !window.history.replaceState) return;
    try {
      var qs = new URLSearchParams();
      ["species","size","stage","state","lifestyle","insurance","indoor","breed","city"].forEach(function (k) {
        if (opts[k] != null && opts[k] !== "") qs.set(k, opts[k]);
      });
      var url = window.location.pathname + (qs.toString() ? "?" + qs.toString() : "") + window.location.hash;
      window.history.replaceState(null, "", url);
    } catch (e) {}
  }
  function copyEstimateText(species, opts, r) {
    return [
      "Pet cost estimate (" + (opts.breed ? opts.breed.replace(/-/g," ") : species) + ")",
      "Monthly: " + fmt(r.monthly.typical),
      "Annual: " + fmt(r.annual.typical),
      "First year: " + fmt(r.firstYear.typical),
      "Lifetime (" + r.years + " yr): " + fmt(r.lifetime.typical),
      "Suggested emergency fund: " + fmt(r.emergencyFund.typical),
      "", "Inputs: " + JSON.stringify(opts), window.location.href
    ].join("\n");
  }

  var _ffSeq = 0;
  function formField(label, control, hint) {
    var w = el("div", { class: "field" });
    var lblId = "ff-lbl-" + (++_ffSeq);
    var lbl = el("label", { id: lblId }, label);
    w.appendChild(lbl);
    /* Associate the label with its control so screen readers + voice control
       announce a name (WCAG 1.3.1/4.1.2). A bare form control gets for/id; the
       numInput wrapper gets its inner <input> linked; a radiogroup (chips) or
       other container is named via aria-labelledby. */
    var ctl = (control.matches && control.matches("input,select,textarea"))
      ? control
      : (control.querySelector ? control.querySelector("input,select,textarea") : null);
    if (ctl) {
      if (!ctl.id) ctl.id = "ff-ctl-" + _ffSeq;
      lbl.setAttribute("for", ctl.id);
    } else if (control.setAttribute) {
      control.setAttribute("aria-labelledby", lblId);
    }
    w.appendChild(control);
    if (hint) w.appendChild(el("div", { class: "hint" }, hint));
    return w;
  }
  function chips(items, selected, onChange) {
    var w = el("div", { class: "chips", role: "radiogroup" });
    items.forEach(function (pair) {
      var c = el("button", {
        type: "button", role: "radio",
        class: "chip" + (selected === pair[0] ? " is-active" : ""),
        "aria-checked": selected === pair[0] ? "true" : "false",
        onclick: function (e) {
          w.querySelectorAll(".chip").forEach(function (x) { x.classList.remove("is-active"); x.setAttribute("aria-checked","false"); });
          e.currentTarget.classList.add("is-active");
          e.currentTarget.setAttribute("aria-checked","true");
          onChange(pair[0]);
        }
      }, pair[1]);
      w.appendChild(c);
    });
    return w;
  }
  var STATE_NAMES = {AL:"Alabama",AK:"Alaska",AZ:"Arizona",AR:"Arkansas",CA:"California",CO:"Colorado",CT:"Connecticut",DE:"Delaware",DC:"District of Columbia",FL:"Florida",GA:"Georgia",HI:"Hawaii",ID:"Idaho",IL:"Illinois",IN:"Indiana",IA:"Iowa",KS:"Kansas",KY:"Kentucky",LA:"Louisiana",ME:"Maine",MD:"Maryland",MA:"Massachusetts",MI:"Michigan",MN:"Minnesota",MS:"Mississippi",MO:"Missouri",MT:"Montana",NE:"Nebraska",NV:"Nevada",NH:"New Hampshire",NJ:"New Jersey",NM:"New Mexico",NY:"New York",NC:"North Carolina",ND:"North Dakota",OH:"Ohio",OK:"Oklahoma",OR:"Oregon",PA:"Pennsylvania",RI:"Rhode Island",SC:"South Carolina",SD:"South Dakota",TN:"Tennessee",TX:"Texas",UT:"Utah",VT:"Vermont",VA:"Virginia",WA:"Washington",WV:"West Virginia",WI:"Wisconsin",WY:"Wyoming"};
  /* "US" = national average (no state multiplier). Options sort by full name. */
  function stateSelect(selected, onChange) {
    var sel = el("select", { onchange: function (e) { onChange(e.target.value); } });
    var us = el("option", { value: "US" }, "U.S. average");
    if (!selected || selected === "US") us.setAttribute("selected", "selected");
    sel.appendChild(us);
    Object.keys(D.stateMultipliers || {}).sort(function (x, y) { return (STATE_NAMES[x] || x).localeCompare(STATE_NAMES[y] || y); }).forEach(function (code) {
      var o = el("option", { value: code }, (STATE_NAMES[code] || code) + " (" + code + ")");
      if (code === selected) o.setAttribute("selected", "selected");
      sel.appendChild(o);
    });
    return sel;
  }
  function citySelect(selected, onChange) {
    var sel = el("select", { onchange: function (e) { onChange(e.target.value || null); } });
    sel.appendChild(el("option", { value: "" }, "— None / use state —"));
    var cities = D.cityMultipliers || {};
    Object.keys(cities).sort(function (a, b) { return cities[a].name.localeCompare(cities[b].name); }).forEach(function (slug) {
      var c = cities[slug];
      var o = el("option", { value: slug }, c.name + " (" + c.state + ")");
      if (slug === selected) o.setAttribute("selected", "selected");
      sel.appendChild(o);
    });
    return sel;
  }
  function numInput(initial, onChange, prefix) {
    var wrap = el("div", { style: "position:relative" });
    if (prefix) wrap.appendChild(el("span", {
      style: "position:absolute;left:10px;top:50%;transform:translateY(-50%);color:var(--muted);font-size:14px;pointer-events:none;"
    }, prefix));
    var i = el("input", {
      type: "number", value: initial, min: "0",
      style: prefix ? "padding-left:24px;" : "",
      oninput: function (e) { onChange(Number(e.target.value) || 0); }
    });
    wrap.appendChild(i);
    return wrap;
  }
  function stat(label, value) {
    return el("div", { class: "stat" }, [el("div", { class: "label" }, label), el("div", { class: "value" }, value)]);
  }
  function locationDisclaimer() {
    return el("div", { class: "loc-disclaimer" },
      "State multipliers blend BEA regional price levels with BLS vet-technician wages; city multipliers are our estimates scaled from the state figure. Planning adjustments, not clinic quotes.");
  }

  /* Range visualization — Low ── Typical ── High as a gradient bar with a
     marker at the typical value. Makes the planning RANGE (the whole point of
     the site) visual instead of a line of grey text. Themed via CSS vars. */
  var REDUCED = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  /* Feedback that the tool responded: the headline counts from the previous
     value to the new one. Only on change, never on first paint. `host` is the
     results panel, which survives re-renders and remembers the last value. */
  function tweenAmount(host, node, target) {
    var prev = host.__amt; host.__amt = target;
    if (REDUCED || prev == null || prev === target || !window.requestAnimationFrame) return;
    var t0 = null;
    node.textContent = fmt(prev);
    requestAnimationFrame(function step(ts) {
      if (t0 === null) t0 = ts;
      var p = Math.min(1, (ts - t0) / 280), e = 1 - Math.pow(1 - p, 3);
      if (!node.isConnected) return;
      node.textContent = fmt(prev + (target - prev) * e);
      if (p < 1) requestAnimationFrame(step);
    });
  }

  /* `note` says in plain words what the two ends of the range assume.
     `host` (optional) lets the marker glide from its previous position. */
  function rangeBarEl(lo, typ, hi, note, host) {
    var span = hi - lo;
    var pct = span > 0 ? ((typ - lo) / span) * 100 : 50;
    pct = Math.max(5, Math.min(95, pct));
    var wrap = el("div", { class: "range-viz" });
    var track = el("div", { class: "range-viz-track" });
    var mk = el("div", { class: "range-viz-marker", style: "left:" + pct.toFixed(1) + "%" });
    mk.appendChild(el("span", { class: "range-viz-flag" }, "Typical"));
    track.appendChild(mk);
    wrap.appendChild(track);
    wrap.appendChild(el("div", { class: "range-viz-ends" }, [
      el("span", { class: "lo" }, "Low " + fmt(lo)),
      el("span", { class: "hi" }, "High " + fmt(hi))
    ]));
    if (note) wrap.appendChild(el("p", { class: "range-viz-note" }, note));
    if (host) {
      var prev = host.__pct; host.__pct = pct;
      if (!REDUCED && prev != null && prev !== pct && mk.animate) {
        mk.animate([{ left: prev.toFixed(1) + "%" }, { left: pct.toFixed(1) + "%" }], { duration: 280, easing: "cubic-bezier(.23,1,.32,1)" });
      }
    }
    return wrap;
  }

  /* Cumulative cost-over-life timeline — an area chart of total spend as the
     pet ages: the puppy-year setup spike, the steady adult plateau, and the
     senior-care rise. Visualizes the phase-weighted projection (the engine's
     defining feature). SVG colors reference CSS vars so dark mode re-themes. */
  function lifetimeTimelineEl(r, species) {
    var phases = (r && r.phases) || [];
    if (phases.length < 2 || !r.years) return null;

    /* Per-year cumulative typical spend; the first year carries the one-time
       setup cost (matches how lifetime adds oneTime exactly once). */
    var pts = [{ x: 0, cum: 0 }];
    var cum = 0, yr = 0;
    phases.forEach(function (p, pi) {
      for (var i = 0; i < p.years; i++) {
        var add = p.annual.typical + ((pi === 0 && i === 0 && r.oneTime) ? r.oneTime.typical : 0);
        cum += add; yr += 1;
        pts.push({ x: yr, cum: cum });
      }
    });
    var totalYears = yr, total = cum;
    if (totalYears < 2 || total <= 0) return null;

    var W = 520, H = 286, padL = 52, padR = 16, padT = 46, padB = 42;
    var plotW = W - padL - padR, plotH = H - padT - padB, baseY = padT + plotH;
    var sx = function (x) { return padL + (x / totalYears) * plotW; };
    var sy = function (v) { return baseY - (v / total) * plotH; };

    var S = [];
    S.push('<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="Cumulative cost over your pet\'s life" style="display:block;width:100%;max-width:560px;margin:0 auto;font-family:Inter,system-ui,sans-serif;overflow:visible;">');
    S.push('<defs><linearGradient id="ltl-grad" x1="0" y1="0" x2="0" y2="1">'
      + '<stop offset="0" style="stop-color:var(--primary);stop-opacity:0.30"/>'
      + '<stop offset="1" style="stop-color:var(--primary);stop-opacity:0.02"/>'
      + '</linearGradient></defs>');

    /* phase background bands + top labels */
    var startYr = 0;
    phases.forEach(function (p, pi) {
      var x0 = sx(startYr), x1 = sx(startYr + p.years), midx = (x0 + x1) / 2;
      if (pi !== 1) S.push('<rect x="' + x0.toFixed(1) + '" y="' + padT + '" width="' + (x1 - x0).toFixed(1) + '" height="' + plotH + '" fill="' + (pi === 0 ? 'var(--surface-3)' : 'var(--surface-2)') + '" opacity="0.55"/>');
      S.push('<text x="' + midx.toFixed(1) + '" y="' + (padT - 10) + '" text-anchor="middle" font-size="11" font-weight="500" style="fill:var(--muted)">' + p.label + '</text>');
      startYr += p.years;
    });

    /* horizontal gridlines + $ axis labels (0, half, total) */
    [0, 0.5, 1].forEach(function (f) {
      var v = total * f, y = sy(v);
      S.push('<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y.toFixed(1) + '" stroke="var(--border)" stroke-width="1"/>');
      S.push('<text x="' + (padL - 8) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" font-size="10.5" style="fill:var(--muted)">' + fmt(v) + '</text>');
    });

    /* area + cumulative line */
    var lineD = pts.map(function (pt, i) { return (i ? 'L' : 'M') + sx(pt.x).toFixed(1) + ' ' + sy(pt.cum).toFixed(1); }).join(' ');
    var areaD = 'M' + sx(0).toFixed(1) + ' ' + baseY + ' ' + pts.map(function (pt) { return 'L' + sx(pt.x).toFixed(1) + ' ' + sy(pt.cum).toFixed(1); }).join(' ') + ' L' + sx(totalYears).toFixed(1) + ' ' + baseY + ' Z';
    S.push('<path d="' + areaD + '" fill="url(#ltl-grad)"/>');
    S.push('<path d="' + lineD + '" fill="none" stroke="var(--primary)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>');

    /* phase-boundary dots */
    var b = 0;
    phases.forEach(function (p) { b += p.years; var pt = pts[b]; if (pt) S.push('<circle cx="' + sx(pt.x).toFixed(1) + '" cy="' + sy(pt.cum).toFixed(1) + '" r="3.6" style="fill:var(--surface);stroke:var(--primary)" stroke-width="2"/>'); });

    /* x-axis age ticks */
    [1, Math.round(totalYears / 2), totalYears].filter(function (v, i, a) { return a.indexOf(v) === i; }).forEach(function (t) {
      S.push('<text x="' + sx(t).toFixed(1) + '" y="' + (baseY + 18) + '" text-anchor="middle" font-size="10.5" style="fill:var(--muted)">Age ' + t + '</text>');
    });

    /* end-of-life total callout: own row above the phase labels so it never overlaps "Senior" */
    S.push('<text x="' + (W - padR).toFixed(1) + '" y="' + (padT - 28) + '" text-anchor="end" font-size="14" font-weight="600" style="fill:var(--ink)">' + fmt(total) + '</text>');
    S.push('</svg>');

    var box = el("div", { class: "timeline-chart" });
    box.appendChild(el("div", { class: "timeline-chart-title" }, "What you'll spend over " + r.years + " years"));
    box.appendChild(el("p", { class: "timeline-chart-sub" },
      "Cumulative typical cost as your " + species + " ages — the puppy-year setup spike, the steady adult years, and the senior-care rise. Each stage is estimated on its own, then summed."));
    box.appendChild(el("div", { html: S.join("") }));
    return box;
  }

  function renderPetResults(host, species, opts, r) {
    var tabState = host.__tab || "first";
    var RANGE_NOTE = "Low adds up the low end of every cost line: basic food and routine care only. High adds up the high end of every line, including premium choices and a costly vet year. Most owners land near typical.";
    var headlineMap = {
      first:    { val: r.firstYear, label: "First year, typical", note: RANGE_NOTE },
      annual:   { val: r.annual, label: "Per year, typical", note: RANGE_NOTE },
      monthly:  { val: r.monthly, label: "Per month, typical", note: RANGE_NOTE },
      lifetime: { val: r.lifetime, label: "Lifetime (" + r.years + " years), typical", note: "Low is a healthy pet on basic care for its whole life. High is premium care with expensive vet years throughout. Most owners land near typical." },
      emergency:{ val: r.emergencyFund, label: "Suggested emergency fund", note: "Low covers one typical emergency visit. High covers a major surgery or hospital stay." }
    };
    var head = headlineMap[tabState] || headlineMap.first;

    host.innerHTML = "";
    host.appendChild(el("h2", null, "Your estimate"));
    var amountEl = el("span", { class: "amount" }, fmt(head.val.typical));
    host.appendChild(el("div", { class: "result-headline" }, [
      amountEl,
      el("span", { class: "range" }, head.label)
    ]));
    tweenAmount(host, amountEl, head.val.typical);
    host.appendChild(rangeBarEl(head.val.low, head.val.typical, head.val.high, head.note, host));

    var tabs = el("div", { class: "result-tabs", role: "tablist" });
    [["first","First year"],["annual","Annual"],["monthly","Monthly"],["lifetime","Lifetime"],["emergency","Emergency fund"]].forEach(function (t) {
      var btn = el("button", {
        type: "button", role: "tab",
        class: "result-tab" + (tabState === t[0] ? " is-active" : ""),
        "aria-selected": tabState === t[0] ? "true" : "false",
        onclick: function () { host.__tab = t[0]; renderPetResults(host, species, opts, r); track("result_tab_changed", { tab: t[0] }); }
      }, t[1]);
      tabs.appendChild(btn);
    });
    host.appendChild(tabs);

    var top3 = r.breakdown.slice().sort(function (a, b) { return b.cost.typical - a.cost.typical; }).slice(0, 3);
    if (top3.length) {
      var t3 = el("div", { class: "top3-drivers" });
      t3.appendChild(el("h3", null, "Top 3 cost drivers"));
      var t3row = el("ul", { class: "top3-list" });
      top3.forEach(function (b) {
        t3row.appendChild(el("li", null, [
          el("span", { class: "top3-label" }, b.name),
          el("span", { class: "top3-amount" }, fmt(b.cost.typical) + "/yr")
        ]));
      });
      t3.appendChild(t3row);
      host.appendChild(t3);
    }

    var pc = lifetimeTimelineEl(r, species);
    if (pc) host.appendChild(pc);

    /* Sort by typical desc so the biggest cost drivers surface first */
    var sortedBreakdown = r.breakdown.slice().sort(function (a, b) {
      return b.cost.typical - a.cost.typical;
    });
    var max = Math.max.apply(null, sortedBreakdown.map(function (b) { return b.cost.typical; }));
    var wrap = el("div", { class: "breakdown" });
    wrap.appendChild(el("h3", null, "Full annual breakdown"));
    var tbl = el("table");
    tbl.appendChild(el("thead", null, el("tr", null, [
      el("th", null, "Category"),
      el("th", { class: "num" }, "Low"),
      el("th", { class: "num" }, "Typical"),
      el("th", { class: "num" }, "High")
    ])));
    var tb = el("tbody");
    sortedBreakdown.forEach(function (b) {
      var w = max > 0 ? (b.cost.typical / max) * 100 : 0;
      tb.appendChild(el("tr", null, [
        el("td", null, [el("div", null, b.name), el("div", { class: "bar-track" }, el("div", { class: "bar-fill", style: "width:" + w + "%" }))]),
        el("td", { class: "num" }, fmt(b.cost.low)),
        el("td", { class: "num" }, fmt(b.cost.typical)),
        el("td", { class: "num" }, fmt(b.cost.high))
      ]));
    });
    tbl.appendChild(tb);
    wrap.appendChild(tbl);
    host.appendChild(wrap);

    host.appendChild(el("p", { class: "note mt-2" },
      ["Cost ranges draw mainly on APPA spending data (via the Insurance Information Institute), ASPCA and NAPHIA. ", el("a", { href: "/sources/" }, "All sources"), "."]));

    var breed = pickBreed(opts.breed);
    if (breed) {
      var note = el("div", { class: "breed-risk-note" });
      note.innerHTML = "<strong>" + breed.name + " note:</strong> " + breed.notes;
      host.appendChild(note);
    }

    /* Action buttons */
    var actions = el("div", { class: "result-actions" });
    var copyBtn = el("button", {
      type: "button", class: "btn btn-ghost btn-sm",
      onclick: function () {
        var txt = copyEstimateText(species, opts, r);
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(function () {
            copyBtn.textContent = "✓ Copied";
            track("estimate_copied", { type: species });
            setTimeout(function () { copyBtn.textContent = "Copy estimate"; }, 1800);
          }).catch(function () { copyBtn.textContent = "Copy failed"; });
        }
      }
    }, "Copy estimate");
    actions.appendChild(copyBtn);
    actions.appendChild(el("button", {
      type: "button", class: "btn btn-ghost btn-sm",
      onclick: function () { window.print(); }
    }, "Print"));
    host.appendChild(actions);
  }

  function mountPet(host, species, prefill) {
    var defaults = { size: "medium", stage: "adult", state: "US", lifestyle: "standard", insurance: "no", indoor: "indoor" };
    var base = Object.assign({}, defaults, prefill || {}); // what this page shows before any visitor input
    var saved = loadOpts(species) || {};
    var restored = Object.keys(saved).filter(function (k) { return k !== "breed" && !(prefill && prefill[k] != null) && saved[k] !== base[k]; });
    var opts = Object.assign({}, base);
    restored.forEach(function (k) { opts[k] = saved[k]; });
    if (opts.breed && D.breeds && D.breeds[opts.breed] && !(prefill && prefill.size)) {
      opts.size = D.breeds[opts.breed].size;
    }

    var form = el("div", { class: "calc-form" });
    form.appendChild(el("h2", null, "Tell us about your " + species));
    if (restored.length) {
      form.appendChild(el("p", { class: "calc-restored" }, [
        "Using your last answers. ",
        el("button", { type: "button", class: "btn-text", onclick: function () {
          try { localStorage.removeItem(lsKey(species)); } catch (e) {}
          mountPet(host, species, prefill);
        } }, "Reset")
      ]));
    }

    var breedKnown = !!(opts.breed && D.breeds && D.breeds[opts.breed]);
    if (species === "dog") {
      // The engine always uses the breed size on breed pages, so the size control would do nothing there.
      if (!breedKnown) form.appendChild(formField("Size", chips([
        ["toy","Toy (<10 lb)"],["small","Small"],["medium","Medium"],["large","Large"],["giant","Giant (90+ lb)"]
      ], opts.size, function (v) { opts.size = v; sync(); })));
      form.appendChild(formField("Age stage", chips([
        ["puppy","Puppy"],["adult","Adult"],["senior","Senior"]
      ], opts.stage, function (v) { opts.stage = v; sync(); })));
    } else {
      form.appendChild(formField("Age stage", chips([
        ["kitten","Kitten"],["adult","Adult"],["senior","Senior"]
      ], opts.stage, function (v) { opts.stage = v; sync(); })));
      // no indoor/outdoor choice: life-expectancy.csv gives both 11 years and no cost line depends on
      // it, so the control changed nothing. Add it back only with a sourced difference.
    }

    /* Capture the state and city <select> elements so we can keep them in
       sync — picking a metro should auto-update the state, picking a state
       that doesn't match the current metro should clear the metro. */
    var stateSel = stateSelect(opts.state, function (v) {
      opts.state = v;
      /* If the currently-selected metro belongs to a different state, drop it */
      if (opts.city && D.cityMultipliers && D.cityMultipliers[opts.city]
          && D.cityMultipliers[opts.city].state !== v) {
        opts.city = null;
        if (citySel) citySel.value = "";
      }
      sync();
    });
    var citySel = citySelect(opts.city, function (v) {
      opts.city = v;
      if (v && D.cityMultipliers && D.cityMultipliers[v]) {
        opts.state = D.cityMultipliers[v].state;
        /* Reflect the new state in the state dropdown UI */
        if (stateSel) stateSel.value = opts.state;
      }
      sync();
    });
    form.appendChild(formField("State", stateSel));
    form.appendChild(formField("Major metro (optional)", citySel,
      "Optional. Overrides the state with a metro-specific planning multiplier."));
    form.appendChild(locationDisclaimer());
    form.appendChild(formField("Lifestyle", chips([
      ["basic","Basic"],["standard","Standard"],["premium","Premium"]
    ], opts.lifestyle, function (v) { opts.lifestyle = v; sync(); })));
    form.appendChild(formField("Pet insurance", chips([
      ["no","No"],["yes","Yes"]
    ], opts.insurance, function (v) { opts.insurance = v; sync(); })));

    var results = el("div", { class: "calc-results", "aria-live": "polite", "aria-atomic": "false" });
    host.innerHTML = "";
    host.appendChild(form);
    host.appendChild(results);
    var bar = stickyBar(host, results); // phones: the result is far below the inputs

    function sync() {
      var r = computePet(species, opts);
      renderPetResults(results, species, opts, r);
      bar.update(fmt(r.firstYear.typical), "first year · " + fmt(r.firstYear.low) + " – " + fmt(r.firstYear.high));
      updateUrlState(opts);
      if (!mounted) return; // loading a page is not an answer; save only after the visitor changes something
      // save the visitor's own answers, never this page's preset, and keep answers saved on other pages
      var keep = Object.assign({}, loadOpts(species) || {});
      delete keep.breed;
      Object.keys(opts).forEach(function (k) {
        if (k === "breed") return;
        if (prefill && prefill[k] != null && opts[k] === base[k]) return; // the page's preset, untouched
        if (opts[k] == null || opts[k] === defaults[k]) delete keep[k]; else keep[k] = opts[k];
      });
      saveOpts(species, keep);
    }
    var mounted = false;
    sync();
    mounted = true;
  }

  function mountVetBill(host) {
    var procs = D.procedures || {};
    var GROUPS = ["Routine care", "Tests and imaging", "Dental", "Medication", "Surgery", "Emergency", "Ongoing condition"];
    var presetAttr = host.getAttribute("data-preset");
    // Only the standalone calculator page writes its selection to the URL.
    var urlState = presetAttr == null && /^\/vet-bill-calculator\/?$/.test(location.pathname);
    var qs = urlState ? new URLSearchParams(location.search) : null;
    var species = (qs && qs.get("species")) || host.getAttribute("data-species") || "dog";
    if (species !== "cat") species = "dog";
    var initial = presetAttr != null ? presetAttr : "exam_only,vaccines_" + species + "_year";
    if (qs && qs.get("items") != null) initial = qs.get("items");
    var urlSt = qs && qs.get("state");
    var state = {
      items: {},
      species: species,
      // an unknown state code would price at the U.S. average but label the result with the raw string
      stateCode: urlSt && (D.stateMultipliers || {})[urlSt] ? urlSt : "US"
    };
    // a preset or shared link can name a row the other species cannot see or untick
    initial.split(",").forEach(function (k) { if (procs[k] && visible(k)) state.items[k] = 1; });
    var touched = false;

    function visible(k) { var s = procs[k].species || "any"; return s === "any" || s === state.species; }

    var form = el("div", { class: "calc-form" });
    var head = el("div", { class: "calc-form-head" });
    head.appendChild(el("h2", null, "Build your estimate"));
    var clearBtn = el("button", { type: "button", class: "btn-text", onclick: function () {
      state.items = {}; renderList(); changed();
    } }, "Clear selection");
    head.appendChild(clearBtn);
    form.appendChild(head);
    form.appendChild(formField("Pet", chips([["dog", "Dog"], ["cat", "Cat"]], state.species, function (v) {
      state.species = v;
      Object.keys(state.items).forEach(function (k) { if (!visible(k)) delete state.items[k]; });
      renderList(); changed();
    })));
    form.appendChild(formField("Your state", stateSelect(state.stateCode, function (v) { state.stateCode = v; changed(); }, true)));
    var list = el("div", { class: "vb-list" });
    form.appendChild(list);
    form.appendChild(el("p", { class: "hint mt-2" }, [
      "Not on the list? ",
      el("a", { href: "/guides/" }, "Browse every procedure and condition guide"),
      "."
    ]));

    function renderList() {
      list.innerHTML = "";
      GROUPS.forEach(function (g) {
        var keys = Object.keys(procs).filter(function (k) { return (procs[k].group || "Other") === g && visible(k); });
        if (!keys.length) return;
        var picked = keys.filter(function (k) { return state.items[k]; }).length;
        var det = el("details", { class: "vb-group" });
        // open the groups holding a preset item; Routine care only when nothing is picked yet
        if (picked || (g === "Routine care" && !Object.keys(state.items).length)) det.open = true;
        var countEl = el("span", { class: "vb-count" });
        function setCount() {
          var n = keys.filter(function (k) { return state.items[k]; }).length;
          countEl.textContent = n ? n + " selected" : keys.length + (keys.length === 1 ? " item" : " items");
        }
        setCount();
        det.appendChild(el("summary", null, [el("span", null, g), countEl]));
        keys.forEach(function (key) {
          var p = procs[key];
          var cb = el("input", { type: "checkbox", id: "vb-" + key, onchange: function (e) {
            if (e.target.checked) state.items[key] = 1; else delete state.items[key];
            setCount(); changed();
          } });
          if (state.items[key]) cb.checked = true;
          det.appendChild(el("label", { class: "vb-row", for: "vb-" + key }, [cb,
            el("span", { class: "vb-name" }, p.name),
            el("span", { class: "vb-rng" }, fmtRange(p.low, p.high))]));
        });
        list.appendChild(det);
      });
    }

    // The column keeps the full-height background; the inner block is what sticks on desktop.
    var resultsCol = el("div", { class: "calc-results" });
    var results = el("div", { class: "calc-results-in", "aria-live": "polite" });
    resultsCol.appendChild(results);
    host.innerHTML = "";
    host.appendChild(form);
    host.appendChild(resultsCol);
    var bar = stickyBar(host, results);

    function changed() {
      if (!touched) { touched = true; track("calc_interact", { calculator: "vet-bill" }); }
      if (urlState && window.history && history.replaceState) {
        var q = new URLSearchParams();
        q.set("species", state.species); q.set("state", state.stateCode);
        q.set("items", Object.keys(state.items).join(","));
        history.replaceState(null, "", location.pathname + "?" + q.toString());
      }
      sync();
    }

    function sync() {
      var sm = state.stateCode === "US" ? 1 : (D.stateMultipliers[state.stateCode] || 1);
      var where = state.stateCode === "US" ? "U.S. average" : (STATE_NAMES[state.stateCode] || state.stateCode) + " prices";
      var total = { low: 0, typical: 0, high: 0 };
      var rows = [];
      Object.keys(state.items).forEach(function (k) {
        if (!state.items[k] || !procs[k]) return;
        var p = procs[k];
        var c = { low: p.low * sm, typical: p.typical * sm, high: p.high * sm };
        total = combine(total, c);
        rows.push({ name: p.name, c: c });
      });
      results.innerHTML = "";
      results.appendChild(el("h2", null, "Estimated bill"));
      if (!rows.length) {
        results.appendChild(el("p", { class: "vb-empty" }, "Tick the procedures your vet mentioned to see a low, typical and high cost."));
        bar.update(null);
        return;
      }
      var amountEl = el("span", { class: "amount" }, fmt(total.typical));
      results.appendChild(el("div", { class: "result-headline" }, [
        amountEl,
        el("span", { class: "range" }, "typical, " + where)
      ]));
      tweenAmount(results, amountEl, total.typical);
      results.appendChild(rangeBarEl(total.low, total.typical, total.high,
        "Low and high are the published price range for each item. Where you land depends on the clinic, your pet's size and whether there are complications.", results));
      var wrap = el("div", { class: "breakdown" });
      var tbl = el("table");
      tbl.appendChild(el("thead", null, el("tr", null, [
        el("th", null, "Line item"),
        el("th", { class: "num" }, "Low"),
        el("th", { class: "num" }, "Typical"),
        el("th", { class: "num" }, "High")
      ])));
      var tb = el("tbody");
      rows.forEach(function (r) {
        tb.appendChild(el("tr", null, [
          el("td", null, r.name),
          el("td", { class: "num" }, fmt(r.c.low)),
          el("td", { class: "num" }, fmt(r.c.typical)),
          el("td", { class: "num" }, fmt(r.c.high))
        ]));
      });
      tbl.appendChild(tb);
      wrap.appendChild(tbl);
      results.appendChild(wrap);
      results.appendChild(el("div", { class: "disclaimer" }, "Planning estimate, not a vet quote. Ask your clinic for a written, itemized estimate before treatment."));

      var actions = el("div", { class: "result-actions" });
      var copyBtn = el("button", { type: "button", class: "btn btn-ghost btn-sm", onclick: function () {
        var txt = ["Vet bill estimate (" + where + ")"].concat(rows.map(function (r) {
          return "- " + r.name + ": " + fmt(r.c.low) + " to " + fmt(r.c.high) + " (typical " + fmt(r.c.typical) + ")";
        }), ["Total: " + fmt(total.low) + " to " + fmt(total.high) + " (typical " + fmt(total.typical) + ")",
             "Planning estimate from PetPlanWise, not a vet quote: " + location.origin + location.pathname]).join("\n");
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(function () {
            copyBtn.textContent = "Copied";
            track("estimate_copied", { type: "vet-bill" });
            setTimeout(function () { copyBtn.textContent = "Copy estimate"; }, 1800);
          }).catch(function () { copyBtn.textContent = "Copy failed"; });
        }
      } }, "Copy estimate");
      actions.appendChild(copyBtn);
      actions.appendChild(el("button", { type: "button", class: "btn btn-ghost btn-sm", onclick: function () {
        track("estimate_printed", { type: "vet-bill" }); window.print();
      } }, "Print for your vet"));
      results.appendChild(actions);
      results.appendChild(cantPayEl());
      bar.update(fmt(total.typical), fmt(total.low) + " – " + fmt(total.high));
    }
    renderList();
    sync();
  }

  /* "What if I can't pay this?" — the next step for anyone looking at a bill
     they can't cover. Links only; no figures here, so nothing goes stale. */
  function cantPayEl() {
    var d = el("details", { class: "cant-pay" });
    d.appendChild(el("summary", null, "What if I can't pay this?"));
    var ul = el("ul");
    [
      ["Ask for an itemized estimate", " and which items can wait, be staged, or be done as outpatient care."],
      ["Ask about a payment plan.", " Many clinics offer one, especially for established clients."],
      ["Compare financing before you sign.", null, "/guides/pet-insurance-vs-carecredit/", "Pet financing vs. insurance"],
      ["Look for lower-cost care:", " nonprofit clinics, shelters and veterinary schools.", "/guides/affordable-vet-near-me/", "Affordable vet options"],
      ["Apply for help.", " Several charities help pay vet bills.", "/guides/cant-afford-vet-bill/", "Ways to pay a vet bill"]
    ].filter(function (it) { return it[2] !== location.pathname; }).forEach(function (it) {
      var li = el("li", null, [el("strong", null, it[0])]);
      if (it[1]) li.appendChild(document.createTextNode(it[1]));
      if (it[2]) { li.appendChild(document.createTextNode(" ")); li.appendChild(el("a", { href: it[2] }, it[3])); }
      ul.appendChild(li);
    });
    d.appendChild(ul);
    d.addEventListener("toggle", function () { if (d.open) track("cant_pay_open", {}); });
    return d;
  }

  /* Phone-only summary bar: while the form is on screen but the result panel
     is not, show the current typical figure pinned to the bottom of the view. */
  function stickyBar(host, results) {
    var b = el("button", { type: "button", class: "calc-sticky", hidden: "hidden", onclick: function () {
      results.scrollIntoView({ behavior: "smooth", block: "start" });
    } });
    var main = el("span", { class: "calc-sticky-amt" });
    var sub = el("span", { class: "calc-sticky-rng" });
    b.appendChild(el("span", { class: "calc-sticky-lbl" }, "Estimate"));
    b.appendChild(main); b.appendChild(sub);
    b.appendChild(el("span", { class: "calc-sticky-go" }, "View"));
    host.appendChild(b);
    var hostIn = false, resIn = false, has = false;
    function show() { b.hidden = !(has && hostIn && !resIn); }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (e) { hostIn = e[0].isIntersecting; show(); }).observe(host);
      new IntersectionObserver(function (e) { resIn = e[0].isIntersecting; show(); }, { threshold: 0.25 }).observe(results);
    }
    return { update: function (amt, rng) {
      has = !!amt;
      if (amt) {
        if (main.textContent && main.textContent !== amt) { b.classList.remove("is-bump"); void b.offsetWidth; b.classList.add("is-bump"); }
        main.textContent = amt; sub.textContent = rng || "";
      }
      show();
    } };
  }

  function mountEmergency(host) {
    var scen = D.emergencyScenarios || {};
    var keys = Object.keys(scen);
    var want = host.getAttribute("data-scenario"); // page topic, e.g. acl_surgery
    var state = { selected: scen[want] ? want : (keys[1] || keys[0]), stateCode: "US", insurance: "no" };

    var form = el("div", { class: "calc-form" });
    form.appendChild(el("h2", null, "Emergency scenario"));
    var opts = keys.map(function (k) { return [k, scen[k].name]; });
    form.appendChild(formField("Scenario", chips(opts, state.selected, function (v) { state.selected = v; sync(); })));
    form.appendChild(formField("State", stateSelect(state.stateCode, function (v) { state.stateCode = v; sync(); })));
    form.appendChild(formField("Pet insurance?", chips([
      ["no","No"],["yes","Yes — 80% reimbursement after $500 deductible"]
    ], state.insurance, function (v) { state.insurance = v; sync(); })));

    var results = el("div", { class: "calc-results", "aria-live": "polite" });
    host.innerHTML = "";
    host.appendChild(form);
    host.appendChild(results);

    function sync() {
      var p = scen[state.selected];
      var m = (D.stateMultipliers || {})[state.stateCode] || 1;
      var cost = { low: p.low * m, typical: p.typical * m, high: p.high * m };
      var oop = cost, savings = null;
      if (state.insurance === "yes") {
        var calcOOP = function (v) { return Math.max(0, v - 500) * 0.20 + Math.min(500, v); };
        oop = { low: calcOOP(cost.low), typical: calcOOP(cost.typical), high: calcOOP(cost.high) };
        savings = { typical: cost.typical - oop.typical };
      }
      results.innerHTML = "";
      results.appendChild(el("h2", null, p.name));
      if (p.emergency) {
        var w = el("div", { class: "emergency-warning" });
        w.innerHTML = "<div><strong>Time-sensitive — call your vet or ER now:</strong> " + p.emergency + "</div>";
        results.appendChild(w);
      }
      results.appendChild(el("div", { class: "result-headline" }, [
        el("span", { class: "amount" }, fmt(cost.typical))
      ]));
      results.appendChild(rangeBarEl(cost.low, cost.typical, cost.high));
      if (state.insurance === "yes") {
        results.appendChild(el("div", { class: "result-summary mt-2" }, [
          stat("Out-of-pocket (typical)", fmt(oop.typical)),
          stat("You save (typical)", fmt(savings.typical))
        ]));
      } else {
        results.appendChild(el("div", { class: "result-summary mt-2" }, [
          stat("Suggested emergency fund", fmt(Math.max(2500, cost.typical))),
          stat("Without insurance you pay", fmt(cost.typical)),
          stat("Worst-case", fmt(cost.high))
        ]));
      }
    }
    sync();
  }

  function mountInsurance(host) {
    var state = { species: "dog", stage: "adult", premium: 62, deductible: 500, reimbursement: 80, annualLimit: 10000, expectedClaim: 3500, years: 8 };

    function setDefaultPremium() {
      var stageKey = state.species === "cat" ? (state.stage === "puppy" ? "kitten" : state.stage) : (state.stage === "kitten" ? "puppy" : state.stage);
      var ip = ((D.insurance || {}).monthlyPremium || {})[state.species] || {};
      var p = ip[stageKey];
      if (p) state.premium = p.typical;
    }

    var form = el("div", { class: "calc-form" });
    form.appendChild(el("h2", null, "Run the numbers"));
    form.appendChild(formField("Pet", chips([["dog","Dog"],["cat","Cat"]], state.species, function (v) { state.species = v; setDefaultPremium(); rerender(); })));
    form.appendChild(formField("Age stage", chips([
      ["puppy","Puppy / Kitten"],["adult","Adult"],["senior","Senior"]
    ], state.stage, function (v) { state.stage = v; setDefaultPremium(); rerender(); })));

    var fieldsHost = el("div");
    form.appendChild(fieldsHost);

    var results = el("div", { class: "calc-results", "aria-live": "polite" });
    host.innerHTML = "";
    host.appendChild(form);
    host.appendChild(results);

    function rerender() {
      fieldsHost.innerHTML = "";
      fieldsHost.appendChild(formField("Monthly premium", numInput(state.premium, function (v) { state.premium = v; sync(); }, "$")));
      fieldsHost.appendChild(formField("Annual deductible", numInput(state.deductible, function (v) { state.deductible = v; sync(); }, "$")));
      fieldsHost.appendChild(formField("Reimbursement %", numInput(state.reimbursement, function (v) { state.reimbursement = v; sync(); }, "%")));
      fieldsHost.appendChild(formField("Annual limit", numInput(state.annualLimit, function (v) { state.annualLimit = v; sync(); }, "$")));
      fieldsHost.appendChild(formField("Years to model", numInput(state.years, function (v) { state.years = v; sync(); })));
      fieldsHost.appendChild(formField("One large covered vet bill", numInput(state.expectedClaim, function (v) { state.expectedClaim = v; sync(); }, "$")));
      sync();
    }
    function sync() {
      var x = insuranceVsSavings({ premium: state.premium, deductible: state.deductible, reimbursement: state.reimbursement,
        annualLimit: state.annualLimit, bill: state.expectedClaim, years: state.years });
      var yrs = x.years + (x.years === 1 ? " year" : " years");
      var headline = x.winner === "even" ? "Insurance and savings come out even"
        : (x.winner === "insurance" ? "Insurance" : "Self-savings") + " comes out ahead";

      results.innerHTML = "";
      results.appendChild(el("h2", null, "Result over " + yrs));
      results.appendChild(el("div", { class: "result-headline" }, [
        el("span", { class: "amount" }, headline),
        el("span", { class: "range" }, x.winner === "even" ? "Within $1" : "Difference: " + fmt(x.difference))
      ]));
      results.appendChild(el("div", { class: "result-summary mt-2" }, [
        stat("Premiums over " + yrs, fmt(x.premiums)),
        stat("Your cost with insurance", fmt(x.withIns)),
        stat("Your cost without", fmt(x.without))
      ]));
      results.appendChild(el("p", { class: "hint mt-2" }, "Insurance pays " + fmt(x.payout) + " of the " + fmt(x.bill) +
        " bill: the amount above the " + fmt(x.deductible) + " deductible, at " + Math.round(x.reimbursement) + "%, up to the " +
        fmt(x.limit) + " annual limit. The bill is counted once, in one policy year; premiums are counted for every month of the " + yrs + "."));
      results.appendChild(el("p", { class: "hint" }, x.breakEven == null
        ? "Break-even: not reachable with these settings. " + (x.reimbursement === 0 ? "At 0% reimbursement the policy pays nothing." : "The annual limit (" + fmt(x.limit) + ") is below the premiums (" + fmt(x.premiums) + "), so one bill can never pay them back.")
        : "Break-even: a single covered bill of about " + fmt(x.breakEven) + " repays " + yrs + " of premiums. Smaller bills leave self-savings ahead; larger ones favor insurance."));
      // the partner slot under this tool only switches on when insurance wins
      var verdict = x.winner === "insurance" ? "insurance" : "savings";
      if (document.body.getAttribute("data-ins-verdict") !== verdict) {
        document.body.setAttribute("data-ins-verdict", verdict);
        document.dispatchEvent(new CustomEvent("ppw:ins-verdict"));
      }
    }
    setDefaultPremium();
    rerender();
  }

  function mountGeneral(host, prefill) {
    var opts = Object.assign({ species: "dog", size: "medium", stage: "adult", state: "US", lifestyle: "standard", insurance: "no", indoor: "indoor" }, prefill || {});
    var form = el("div", { class: "calc-form" });
    form.appendChild(el("h2", null, "Quick estimate"));
    form.appendChild(formField("Pet", chips([["dog","Dog"],["cat","Cat"]], opts.species, function (v) { opts.species = v; redraw(); sync(); })));
    var speciesArea = el("div");
    form.appendChild(speciesArea);
    form.appendChild(formField("Age stage", chips([
      ["puppy","Puppy / Kitten"],["adult","Adult"],["senior","Senior"]
    ], opts.stage === "kitten" ? "puppy" : opts.stage, function (v) {
      opts.stage = (opts.species === "cat" && v === "puppy") ? "kitten" : v; sync();
    })));
    form.appendChild(formField("State", stateSelect(opts.state, function (v) { opts.state = v; sync(); })));
    form.appendChild(formField("Lifestyle", chips([
      ["basic","Basic"],["standard","Standard"],["premium","Premium"]
    ], opts.lifestyle, function (v) { opts.lifestyle = v; sync(); })));
    form.appendChild(formField("Pet insurance", chips([
      ["no","No"],["yes","Yes"]
    ], opts.insurance, function (v) { opts.insurance = v; sync(); })));

    var results = el("div", { class: "calc-results", "aria-live": "polite" });
    host.innerHTML = "";
    host.appendChild(form);
    host.appendChild(results);

    function redraw() {
      speciesArea.innerHTML = "";
      if (opts.species === "dog") {
        speciesArea.appendChild(formField("Dog size", chips([
          ["toy","Toy"],["small","Small"],["medium","Medium"],["large","Large"],["giant","Giant"]
        ], opts.size, function (v) { opts.size = v; sync(); })));
      } else {
        // indoor/outdoor control removed: see mountPet
        if (opts.stage === "puppy") opts.stage = "kitten";
      }
    }
    function sync() {
      var stage = opts.species === "cat" ? (opts.stage === "puppy" ? "kitten" : opts.stage) : (opts.stage === "kitten" ? "puppy" : opts.stage);
      var r = computePet(opts.species, Object.assign({}, opts, { stage: stage }));
      renderPetResults(results, opts.species, opts, r);
    }
    redraw();
    sync();
  }


  /* ---------- HOMEHERO — simplified hero calculator ---------- */
  function mountHomeHero(host, prefill) {
    var opts = Object.assign({
      species: "dog", size: "medium", stage: "adult",
      state: "US", lifestyle: "standard", insurance: "no", indoor: "indoor"
    }, prefill || {});

    /* Result panel — stays separate from form, both rendered in two-col grid */
    var formCol = el("div", { class: "home-calc-form" });
    formCol.appendChild(el("h2", null, "Calculate Pet Ownership Costs"));

    /* Pet Type — big chips with SVG icons (no emoji — reliable cross-platform) */
    var ptLabel = el("label", null, "Pet Type");
    formCol.appendChild(ptLabel);
    var ptRow = el("div", { class: "pet-type-chips" });
    var petIcons = { dog: "<svg class=\"pet-ico\" width=\"28\" height=\"28\" viewBox=\"0 0 24 24\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M4.5 3.2c.5-1 1.7-1 2 0l1.4 4 .8-.2A6 6 0 0 1 10 7c.6 0 1.2.1 1.7.3.5-.2 1.1-.3 1.7-.3.5 0 .9.1 1.3.1l.7.2 1.4-4c.4-1 1.6-1 2-.1.4 1 .6 2.4.5 3.6-.1 1.6-.7 2.6-1.5 3.4l.6 1c.4.7.6 1.5.6 2.3v3.5c0 1.5-.5 3-1.4 4.1-.7.7-1.6 1.2-2.6 1.2H9c-1 0-1.9-.4-2.6-1.1A6.4 6.4 0 0 1 5 17.1v-3.5c0-.8.2-1.6.6-2.3l.6-1A4.7 4.7 0 0 1 4 7c0-1.2.2-2.6.5-3.6Zm5 11.3a1 1 0 0 0-.9.5L7.7 17a.6.6 0 0 0 .5.9h7.6a.6.6 0 0 0 .5-.9l-.9-2c-.2-.3-.5-.5-.9-.5h-5Zm.6-2.5a.8.8 0 1 0 0-1.6.8.8 0 0 0 0 1.6Zm4.8 0a.8.8 0 1 0 0-1.6.8.8 0 0 0 0 1.6ZM12 14a.6.6 0 0 0 .6-.6V13a.6.6 0 0 0-1.2 0v.4c0 .3.3.6.6.6Z\"/></svg>", cat: "<svg class=\"pet-ico\" width=\"28\" height=\"28\" viewBox=\"0 0 24 24\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M5.5 2.4c.4-.4 1-.4 1.4 0l2.6 2.6a8 8 0 0 1 5 0l2.6-2.6c.4-.4 1-.4 1.4 0 .3.3.4.7.3 1.1L17.7 7l.4.6c.6 1.1 1 2.4 1 3.8v5.5c0 1.6-.6 3.1-1.6 4.2-.7.7-1.7 1.1-2.7 1.1H9.2c-1 0-2-.4-2.7-1.1A6 6 0 0 1 4.9 17v-5.5c0-1.4.3-2.7 1-3.8l.3-.6L5 3.5c-.1-.4 0-.8.5-1.1Zm4 9.6a.9.9 0 1 0 0-1.8.9.9 0 0 0 0 1.8Zm5 0a.9.9 0 1 0 0-1.8.9.9 0 0 0 0 1.8ZM12 14.4c-1.1 0-2 .5-2.5 1.3a.6.6 0 0 0 .5 1H14a.6.6 0 0 0 .5-1A3 3 0 0 0 12 14.4Z\"/></svg>" };
    [["dog","Dog"],["cat","Cat"]].forEach(function (p) {
      var btn = el("button", {
        type: "button",
        class: "pet-type-chip" + (opts.species === p[0] ? " is-active" : ""),
        "aria-pressed": opts.species === p[0] ? "true" : "false",
        onclick: function (e) {
          ptRow.querySelectorAll("button").forEach(function (x) { x.classList.remove("is-active"); x.setAttribute("aria-pressed","false"); });
          e.currentTarget.classList.add("is-active");
          e.currentTarget.setAttribute("aria-pressed","true");
          opts.species = p[0];
          if (opts.species === "cat" && opts.stage === "puppy") opts.stage = "kitten";
          if (opts.species === "dog" && opts.stage === "kitten") opts.stage = "puppy";
          sync();
        }
      });
      var iconSpan = document.createElement("span");
      iconSpan.className = "pet-ico-wrap";
      iconSpan.innerHTML = petIcons[p[0]];
      btn.appendChild(iconSpan);
      var lbl = document.createElement("span");
      lbl.className = "pet-ico-label";
      lbl.textContent = p[1];
      btn.appendChild(lbl);
      ptRow.appendChild(btn);
    });
    var ptField = el("div", { class: "field" });
    ptField.appendChild(ptRow);
    formCol.appendChild(ptField);

    /* Size — dropdown for dogs only; cats default medium */
    var sizeWrap = el("div", { class: "field" });
    sizeWrap.appendChild(el("label", null, "Size"));
    var sizeSelect = el("select", {
      onchange: function (e) { opts.size = e.target.value; sync(); }
    });
    [
      ["toy","Toy (under 10 lbs)"],
      ["small","Small (10–25 lbs)"],
      ["medium","Medium (25–60 lbs)"],
      ["large","Large (60–90 lbs)"],
      ["giant","Giant (90+ lbs)"]
    ].forEach(function (s) {
      var o = el("option", { value: s[0] }, s[1]);
      if (opts.size === s[0]) o.setAttribute("selected","selected");
      sizeSelect.appendChild(o);
    });
    sizeWrap.appendChild(sizeSelect);
    formCol.appendChild(sizeWrap);

    /* Age — dropdown */
    var ageWrap = el("div", { class: "field" });
    ageWrap.appendChild(el("label", null, "Age"));
    var ageSelect = el("select", {
      onchange: function (e) {
        var v = e.target.value;
        opts.stage = (opts.species === "cat" && v === "puppy") ? "kitten" : v;
        sync();
      }
    });
    [
      ["puppy","Puppy / Kitten (under 1 year)"],
      ["adult","Adult (1–7 years)"],
      ["senior","Senior (7+ years)"]
    ].forEach(function (a) {
      var o = el("option", { value: a[0] }, a[1]);
      var match = (opts.stage === a[0]) || (a[0] === "puppy" && opts.stage === "kitten");
      if (match) o.setAttribute("selected","selected");
      ageSelect.appendChild(o);
    });
    ageWrap.appendChild(ageSelect);
    formCol.appendChild(ageWrap);

    /* Insurance — single styled checkbox row */
    var insWrap = el("label", { class: "insurance-toggle" });
    var insIn = el("input", {
      type: "checkbox",
      onchange: function (e) { opts.insurance = e.target.checked ? "yes" : "no"; sync(); }
    });
    if (opts.insurance === "yes") insIn.checked = true;
    insWrap.appendChild(insIn);
    var insTxt = document.createElement("span");
    insTxt.className = "insurance-toggle-label";
    insTxt.textContent = "I have pet insurance";
    insWrap.appendChild(insTxt);
    formCol.appendChild(insWrap);

    /* Result column */
    var resultCol = el("div", { class: "home-result", "aria-live": "polite", "aria-atomic": "false" });

    /* Mount: replace host inner with two-col grid */
    host.innerHTML = "";
    host.classList.add("home-hero-mount");
    var grid = el("div", { class: "home-hero-grid" });
    grid.appendChild(formCol);
    grid.appendChild(resultCol);
    host.appendChild(grid);

    function sync() {
      var stage = opts.species === "cat" ? (opts.stage === "puppy" ? "kitten" : opts.stage) : (opts.stage === "kitten" ? "puppy" : opts.stage);
      var r = computePet(opts.species, Object.assign({}, opts, { stage: stage }));
      renderHomeHero(resultCol, opts, r);
    }
    sync();
  }

  function renderHomeHero(host, opts, r) {
    host.innerHTML = "";

    /* Headline card: $ Monthly */
    var head = el("div", { class: "home-result-headline" });
    var lbl = el("div", { class: "label" });
    lbl.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/></svg> Monthly Cost Estimate';
    head.appendChild(lbl);
    var amount = el("span", { class: "amount" }, fmt(r.monthly.typical));
    var per = el("span", { class: "per" }, "/month");
    head.appendChild(amount);
    head.appendChild(per);
    var rng = el("div", { class: "range" }, [
      el("span", null, "Low: " + fmt(r.monthly.low)),
      el("span", null, "High: " + fmt(r.monthly.high))
    ]);
    head.appendChild(rng);
    host.appendChild(head);

    /* Two cards: Annual / Lifetime */
    var cards = el("div", { class: "home-result-cards" });
    var annualCard = el("div", { class: "home-card" });
    annualCard.appendChild(el("div", { class: "label" }, "Annual Cost"));
    annualCard.appendChild(el("div", { class: "val" }, fmt(r.annual.typical)));
    cards.appendChild(annualCard);
    var lifeCard = el("div", { class: "home-card" });
    lifeCard.appendChild(el("div", { class: "label" }, "Lifetime (" + r.years + " years)"));
    lifeCard.appendChild(el("div", { class: "val" }, fmt(r.lifetime.typical)));
    cards.appendChild(lifeCard);
    host.appendChild(cards);

    /* Top cost drivers — top 4 by typical desc */
    var drivers = el("div", { class: "home-drivers" });
    var dh = el("h3", null);
    dh.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg> Top Cost Drivers';
    drivers.appendChild(dh);
    var top4 = r.breakdown.slice().sort(function (a, b) { return b.cost.typical - a.cost.typical; }).slice(0, 4);
    var ul = el("ul");
    top4.forEach(function (b) {
      var li = el("li");
      li.appendChild(el("span", { class: "name" }, b.name));
      li.appendChild(el("span", { class: "val" }, fmt(b.cost.typical / 12) + "/mo"));
      ul.appendChild(li);
    });
    drivers.appendChild(ul);
    host.appendChild(drivers);

    /* Disclaimer */
    var d = el("div", { class: "home-disclaimer" });
    d.appendChild(el("span", { class: "ico" }, "i"));
    d.appendChild(el("span", null, "Estimates based on U.S. averages. Actual costs vary by location, breed, and lifestyle."));
    host.appendChild(d);
  }

  /* ---------- AUTO MOUNT — show loading skeleton, wait for CSV, then mount ---------- */
  function showSkeleton(node) {
    node.classList.add("calculator", "calc-loading");
    node.innerHTML =
      '<div class="calc-skeleton" role="status" aria-live="polite">' +
        '<div class="calc-skeleton-row"></div>' +
        '<div class="calc-skeleton-row"></div>' +
        '<div class="calc-skeleton-row"></div>' +
        '<span class="calc-skeleton-text">Loading cost data…</span>' +
      '</div>';
  }
  function showError(node, err) {
    node.classList.remove("calc-loading");
    node.classList.add("calc-error");
    node.innerHTML =
      '<div class="calc-error-box" role="alert">' +
        '<strong>Calculator data failed to load.</strong> ' +
        'Please refresh the page. If the problem persists, the cost CSVs at ' +
        '<code>/assets/data/csv/</code> may be missing or unreachable.' +
      '</div>';
    try { console.error("petcost calculator data load failed:", err); } catch (_) {}
  }
  function doMount() {
    document.querySelectorAll("[data-calculator]").forEach(function (node) {
      var t = node.getAttribute("data-calculator");
      var prefill = {};
      ["size","stage","state","lifestyle","species","indoor","insurance","breed","city"].forEach(function (k) {
        if (node.dataset[k]) prefill[k] = node.dataset[k];
      });
      try {
        var qs = new URLSearchParams(window.location.search);
        ["size","stage","state","lifestyle","species","indoor","insurance","breed","city"].forEach(function (k) {
          var v = qs.get(k); if (v) prefill[k] = v;
        });
      } catch (e) {}
      node.classList.remove("calc-loading");
      node.classList.add("calculator");
      if      (t === "general")    mountGeneral(node, prefill);
      else if (t === "dog")        mountPet(node, "dog", prefill);
      else if (t === "cat")        mountPet(node, "cat", prefill);
      else if (t === "vet-bill")   mountVetBill(node);
      else if (t === "emergency")  mountEmergency(node);
      else if (t === "insurance")  mountInsurance(node);
      else if (t === "homehero")   mountHomeHero(node, prefill);
    });
  }
  document.addEventListener("DOMContentLoaded", function () {
    var nodes = document.querySelectorAll("[data-calculator]");
    nodes.forEach(showSkeleton);
    var ready = (D && typeof D.ready === "function") ? D.ready() : Promise.resolve();
    ready.then(function () {
      // Verify we actually got data; if every key is empty, treat as failure.
      var ok = !!(D && D.baseCosts && Object.keys(D.baseCosts.dog || {}).length);
      if (!ok) throw new Error("PETCOST_DATA empty after load");
      doMount();
    }).catch(function (e) {
      nodes.forEach(function (n) { showError(n, e); });
    });
  });
})();
