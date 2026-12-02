// Ilaw rule-based model. ALL numbers are HYPOTHETICAL placeholders until each rule is backed by a source.
// Follows formulas.md (agreed with Ton 2026-11-28 to 2026-11-30).
// Step 1: each option gives points (village points 0/10/20; province effects +20..-20).
// Step 2: each consequence bar = min-max: (your points - worst) / (best - worst) x 100.
// Step 3: Overall = average of the 6 bars.

// Village trait levels. Each trait lists its level names from worst to best.
const TRAITS = {
  internet: { label: "Internet", levels: ["None", "Weak", "Strong"] },
  power:    { label: "Power", levels: ["Off", "On"] },
  income:   { label: "Income", levels: ["Poor", "Mid", "High"] },
  access:   { label: "Access", levels: ["Poor", "Mid", "High"] },
  privacy:  { label: "Privacy officer", levels: ["Poor", "Mid", "High"] },
};
const TRAIT_KEYS = Object.keys(TRAITS);
const traitName = (k, s) => TRAITS[k].levels[s[k]];

const SCHOOLS = [
  { id: "town",     name: "Makiling",        x: 170, y: 330, internet: 2, power: 1, income: 2, access: 2, privacy: 2, note: "Town school. Strong internet, grid power, trained privacy officer." },
  { id: "upland",   name: "Pulag",        x: 300, y: 165, internet: 1, power: 1, income: 1, access: 1, privacy: 1, note: "Farming village. Weak internet, grid power." },
  { id: "coast",    name: "Mayon",       x: 420, y: 395, internet: 1, power: 1, income: 1, access: 1, privacy: 1, note: "Coastal barangay. Weak internet, grid power." },
  { id: "fish",     name: "Halcon",        x: 575, y: 290, internet: 1, power: 0, income: 0, access: 0, privacy: 0, note: "Fishing island. Weak internet, no grid power." },
  { id: "mountain", name: "Kitanglad", x: 455, y: 110, internet: 0, power: 0, income: 0, access: 0, privacy: 0, note: "Indigenous community in the mountains. No internet, no grid power." },
  { id: "far",      name: "Iraya",          x: 700, y: 160, internet: 0, power: 0, income: 0, access: 0, privacy: 0, note: "Remote island, boat access only. No internet, no grid power." },
];

const DECISIONS = [
  { id: "rollout", label: "Rollout priority", options: [
    { id: "poorest", label: "Poorest first" },
    { id: "easiest", label: "Easiest first" },
    { id: "all",     label: "All at once" } ] },
  { id: "sync", label: "Access and sync", options: [
    { id: "online",  label: "Online only" },
    { id: "signal",  label: "Sync when signal" },
    { id: "carried", label: "Carried sync" } ] },
  { id: "devices", label: "Devices", options: [
    { id: "byod",   label: "Own phones" },
    { id: "shared", label: "Shared tablets" },
    { id: "new",    label: "New device each" } ] },
  { id: "power", label: "Power source", options: [
    { id: "grid",      label: "Grid only" },
    { id: "solar",     label: "Solar kit" },
    { id: "generator", label: "Diesel generator" } ] },
  { id: "data", label: "Student data", options: [
    { id: "minimal", label: "Basic records only" },
    { id: "full",    label: "Track everything" } ] },
];
const VARS = DECISIONS.map(d => d.id);
const optLabel = (dec, opt) => DECISIONS.find(x => x.id === dec).options.find(o => o.id === opt).label;

const BUDGET = 10; // million pesos, shown as a warning only
// Diesel generator includes ₱1M of fuel shipped in (₱1.5M generator + ₱1M fuel).
const COST = {
  rollout: { poorest: 1, easiest: 0.5, all: 2 },
  sync:    { online: 1, signal: 2, carried: 2.5 },
  devices: { byod: 0, shared: 3, new: 9 },
  power:   { grid: 0.5, solar: 3, generator: 2.5 },
  data:    { minimal: 0.5, full: 1.5 },
};

const INDICATORS = [
  { id: "inclusion",       label: "Inclusion",                    source: "Topic 6 inclusive design; Topic 5 non-discrimination; Topic 2 justice" },
  { id: "availability",    label: "Availability",                 source: "Topic 4 CIA triad" },
  { id: "confidentiality", label: "Confidentiality",              source: "Topic 4 CIA triad; Topic 3 RA 10173" },
  { id: "accountability",  label: "Accountability",               source: "Topic 5 responsibility and accountability" },
  { id: "environment",     label: "Environmental sustainability", source: "Topic 5 sustainability (environmental)" },
  { id: "economic",        label: "Economic sustainability",      source: "Topic 5 sustainability (economic)" },
];

// ---------- Step 1a: village points (0, 10 or 20) ----------
// Each option either always gives the same points, or depends on one village trait:
// pts lists the points for each level of that trait, worst level first.
const VILLAGE = {
  sync: {
    online:  { trait: "internet", pts: [0, 0, 20],  why: "needs a steady connection" },
    signal:  { trait: "internet", pts: [0, 10, 20], why: "syncs only when there's signal" },
    carried: { pts: 20, why: "works offline" },
  },
  devices: {
    byod:   { trait: "income", pts: [0, 10, 20], why: "poor families don't own phones" },
    shared: { pts: 20, why: "school owns them" },
    new:    { pts: 20, why: "every learner gets one" },
  },
  power: {
    grid:      { trait: "power", pts: [0, 20], why: "no grid, no power" },
    solar:     { pts: 20, why: "makes its own power" },
    generator: { trait: "access", pts: [10, 20, 20], why: "fuel comes by boat" },
  },
  // Rollout step 1 only (order points). Rollout = Order x Works.
  rollout: {
    poorest: { trait: "income", pts: [20, 10, 10], why: "poorest are served first" },
    easiest: { trait: "access", pts: [10, 10, 20], why: "easiest to reach are served first" },
    all:     { pts: 20, why: "everyone at the same time" },
  },
  data: {
    minimal: { pts: 10, why: "safe, but limited data for teachers to look into" },
    full:    { trait: "privacy", pts: [0, 10, 20], why: "tracking helps only where someone protects the data" },
  },
};
const rulePts = (rule, s) => typeof rule.pts === "number" ? rule.pts : rule.pts[s[rule.trait]];

// Confidentiality per village (0-100), by Student data and Privacy officer [Poor, Mid, High].
// Carried sync drops it one level (100 -> 50 -> 0): records travel on devices that can be lost.
const CONF = { minimal: [50, 100, 100], full: [0, 50, 100] }; // basic records still identify students, so a Poor officer lowers them too (Ton, 2026-11-30)
const confFor = (d, s) => {
  let v = CONF[d.data][s.privacy];
  if (d.sync === "carried") v = Math.max(0, v - 50);
  return v;
};

// All at once spreads support staff across every village, so repairs are slower.
const ALL_AT_ONCE_AVAIL = -10; // percentage points of Availability per village

// ---------- Step 1b: province effects (+20, +10, 0, -10, -20) ----------
const EFFECTS = {
  accountability: {
    rollout: { poorest: 20, all: 0, easiest: -20 },
    devices: { shared: 10, new: 0, byod: -10 }, // added 2026-12-02 (Ton): who answers for the device
    power:   { solar: 10, grid: 0, generator: -10 },
    data:    { minimal: 10, full: -10 },
  },
  environment: {
    devices: { shared: 20, byod: 10, new: -20 },
    power:   { solar: 10, grid: 0, generator: -20 },
    sync:    { online: 0, signal: 0, carried: -10 },
    data:    { minimal: 0, full: -10 },
  },
};
const WHY_EFFECT = {
  accountability: {
    rollout: { poorest: "a clear public rule, easy to check", all: "simple to explain, but no one is put first", easiest: "favors the convenient, hard to justify" },
    devices: { shared: "the school owns the tablets, keeps a register and answers for repairs and lost units", new: "the province owns them, but thousands of units in learners' homes are hard to track", byod: "no one is responsible for the device; if it breaks or is sold, the learner just drops out" },
    power: { solar: "the school owns and runs it", grid: "the power company answers for outages, not the school", generator: "the school relies on outside fuel deliveries it does not control" },
    data: { minimal: "little data, little to answer for", full: "more data, harder for parents to question" },
  },
  environment: {
    devices: { shared: "refurbished, reused every school year", byod: "the project buys nothing, but families may replace phones", new: "one new device per learner, then e-waste" },
    power: { solar: "clean power, but panels and batteries wear out", grid: "uses power that is already there", generator: "burns fuel every day" },
    sync: { online: "no extra equipment", signal: "no extra equipment", carried: "extra local servers use power" },
    data: { minimal: "little data stored", full: "more data stored and processed" },
  },
};
// Interaction between two decisions on a province bar
const COMBO_EFFECTS = [
  { bar: "environment", when: d => d.devices === "new" && d.sync === "carried", value: -10,
    label: "New device each + Carried sync", why: "charging a device for every learner offline" },
];

// ---------- one village ----------
function scoreSchool(s, d) {
  const pts = {};
  ["sync", "devices", "power", "data"].forEach(v => pts[v] = rulePts(VILLAGE[v][d[v]], s));
  const order = rulePts(VILLAGE.rollout[d.rollout], s);
  const works = pts.sync > 0 && pts.power > 0 && pts.devices > 0 ? 1 : 0;
  pts.rollout = order;
  const raw = { ...pts }; // points before the Works check
  const notes = [];
  if (!works) {
    // A village that can't use the platform gets nothing from it: every decision's points become 0.
    const why = [raw.sync === 0 && "no connection", raw.power === 0 && "no power", raw.devices === 0 && "no device"].filter(Boolean).join(", ");
    VARS.forEach(v => { pts[v] = 0; });
    notes.push(`Can't use it (${why}): every point × 0 = 0, Availability 0%`);
  }
  const inclusion = VARS.reduce((a, v) => a + pts[v], 0); // 0 to 100
  let availability = works ? (pts.sync + pts.power + pts.devices) / 60 * 100 : 0;
  if (works && d.rollout === "all") { availability = Math.max(0, availability + ALL_AT_ONCE_AVAIL); }
  // No platform, no data: an offline village has no Confidentiality value and is left out of the average.
  const confidentiality = works ? confFor(d, s) : null;
  return { pts, raw, order, works, inclusion, availability, confidentiality, notes };
}

// ---------- province points for the bars that apply to everyone ----------
function provincePoints(bar, d) {
  if (bar === "economic") return -totalCost(d);
  let p = 0;
  Object.entries(EFFECTS[bar]).forEach(([dec, map]) => p += map[d[dec]] || 0);
  COMBO_EFFECTS.forEach(c => { if (c.bar === bar && c.when(d)) p += c.value; });
  return p;
}
const totalCost = d => +VARS.reduce((a, k) => a + COST[k][d[k]], 0).toFixed(1);

// Raw value of each bar before min-max: village bars = average of the 6 villages (each 0-100),
// province bars = sum of effects (Economic = minus the cost, because cheaper is better).
const VILLAGE_BARS = ["inclusion", "availability", "confidentiality"];
const PROVINCE_BARS = ["accountability", "environment", "economic"];
function rawValues(d) {
  const schools = SCHOOLS.map(s => ({ ...s, ...scoreSchool(s, d) }));
  const raw = {};
  VILLAGE_BARS.forEach(k => { const use = k === "confidentiality" ? schools.filter(s => s.works) : schools;
    raw[k] = +(use.reduce((a, s) => a + s[k], 0) / use.length).toFixed(2); });
  PROVINCE_BARS.forEach(k => raw[k] = provincePoints(k, d));
  return { schools, raw };
}
// Every possible plan (3 x 3 x 3 x 3 x 2 = 162). The worst and best of each bar are found by trying them all.
const ALL_PLANS = DECISIONS.reduce((plans, dec) => plans.flatMap(p => dec.options.map(o => ({ ...p, [dec.id]: o.id }))), [{}]);
const RANGE = {};
{
  const all = ALL_PLANS.map(p => rawValues(p).raw);
  INDICATORS.forEach(i => { const v = all.map(r => r[i.id]); RANGE[i.id] = { worst: Math.min(...v), best: Math.max(...v) }; });
}

// Step 2: min-max
const minmax = (x, r) => (x - r.worst) / (r.best - r.worst) * 100;
const round = v => Math.round(v);

function runModel(d) {
  const { schools, raw } = rawValues(d);
  const scores = {}, calc = {};
  INDICATORS.forEach(i => {
    const r = RANGE[i.id];
    scores[i.id] = round(minmax(raw[i.id], r));
    calc[i.id] = { raw: raw[i.id], worst: r.worst, best: r.best, perVillage: VILLAGE_BARS.includes(i.id), values: VILLAGE_BARS.includes(i.id) ? schools.filter(s => i.id !== "confidentiality" || s.works).map(s => round(s[i.id])) : null };
  });
  const overall = round(INDICATORS.reduce((a, i) => a + scores[i.id], 0) / INDICATORS.length);
  const cost = totalCost(d);
  const inc = schools.map(s => s.inclusion);
  return { schools, scores, calc, overall, cost, overBudget: cost > BUDGET, gap: Math.max(...inc) - Math.min(...inc) };
}

// The min-max arithmetic for one bar, as plain steps
const n1 = v => +(+v).toFixed(1);
function calcSteps(id, c) {
  const f = v => id === "economic" ? `₱${n1(Math.abs(v))}M` : id === "accountability" || id === "environment" ? (v > 0 ? "+" : "") + n1(v) : `${n1(v)}`;
  const k = c.perVillage ? c.values.length : 0;
  const your = c.perVillage ? `average of the ${k === 6 ? "6 villages" : `${k} village${k > 1 ? "s that use" : " that uses"} the platform`} = (${c.values.join(" + ")}) ÷ ${k} = ${n1(c.raw)}` : id === "economic" ? `total cost ${f(c.raw)}` : `points ${f(c.raw)}`;
  const walked = n1(c.raw - c.worst), road = n1(c.best - c.worst);
  return { your, worst: f(c.worst), best: f(c.best), walked, road, pct: round(walked / road * 100) };
}

if (typeof module !== "undefined") module.exports = { runModel, scoreSchool, provincePoints, RANGE, ALL_PLANS, rawValues, calcSteps, VILLAGE, EFFECTS, COMBO_EFFECTS, CONF, COST, TRAITS, SCHOOLS, DECISIONS, INDICATORS, BUDGET, minmax };
