/* Validation harness — run with:  node assets/validate.mjs
   It checks the professor's structural requirements and the model's own
   "real trade-offs" claim. It does not change any file. */
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const M = require("./model.js");

let failures = 0;
const ok = (cond, msg, detail) => {
  if (!cond) { failures++; console.log("  FAIL  " + msg + (detail ? "  → " + detail : "")); }
  else console.log("  PASS  " + msg);
};

const ids = M.INDICATORS.map(i => i.id);
const varIds = M.VARIABLES.map(v => v.id);

console.log("\n=== 1. STRUCTURAL REQUIREMENTS ===");
ok(M.VARIABLES.length >= 5, `5+ decision variables (found ${M.VARIABLES.length})`);
ok(M.VARIABLES.every(v => v.options.length >= 2), "every variable has 2+ meaningful options",
   M.VARIABLES.filter(v => v.options.length < 2).map(v => v.id).join(", "));
ok(M.INDICATORS.length >= 5, `5+ consequence indicators (found ${M.INDICATORS.length})`);
ok(new Set(ids).size === ids.length, "indicator ids are distinct");
ok(["equity", "governance", "sustainability"].every(a => M.INDICATORS.some(i => i.area === a)),
   "all three mandated areas have at least one indicator");
ok(M.INTERACTIONS.length >= 4, `4+ variable interactions (found ${M.INTERACTIONS.length})`);
const pairs = M.INTERACTIONS.map(x => x.pair.slice().sort().join("+"));
ok(new Set(pairs).size === pairs.length, "every interaction uses a different variable pair",
   "duplicates: " + pairs.filter((p, i) => pairs.indexOf(p) !== i).join(", "));

console.log("\n=== 2. MODEL INTEGRITY ===");
const badKeys = [];
M.VARIABLES.forEach(v => v.options.forEach(o => Object.keys(o.effects).forEach(k => {
  if (!ids.includes(k)) badKeys.push(`${v.id}/${o.id}:${k}`);
})));
M.INTERACTIONS.forEach(x => x.branches.forEach(b => Object.keys(b.effects).forEach(k => {
  if (!ids.includes(k)) badKeys.push(`${x.id}:${k}`);
})));
ok(badKeys.length === 0, "all effect keys point to a real indicator", badKeys.join(", "));

const badMatch = [];
M.INTERACTIONS.forEach(x => {
  if (!x.pair.every(p => varIds.includes(p))) badMatch.push(x.id + " bad pair");
  x.branches.forEach(b => Object.keys(b.match).forEach(k => {
    const v = M.VARIABLES.find(vv => vv.id === k);
    if (!v) { badMatch.push(x.id + ":" + k); return; }
    b.match[k].forEach(o => { if (!v.options.some(oo => oo.id === o)) badMatch.push(`${x.id}:${k}/${o}`); });
  }));
});
ok(badMatch.length === 0, "all interaction conditions reference real variables and options", badMatch.join(", "));

const noFreeLunch = [];
M.VARIABLES.forEach(v => v.options.forEach(o => {
  const vals = Object.values(o.effects);
  if (!vals.some(n => n > 0) || !vals.some(n => n < 0)) noFreeLunch.push(`${v.id}/${o.id}`);
}));
ok(noFreeLunch.length === 0, "every option has at least one gain AND one loss (no free lunch)", noFreeLunch.join(", "));

const dominated = [];
M.VARIABLES.forEach(v => {
  for (let a = 0; a < v.options.length; a++) for (let b = 0; b < v.options.length; b++) {
    if (a === b) continue;
    const ea = v.options[a].effects, eb = v.options[b].effects;
    const allGte = ids.every(k => (ea[k] || 0) >= (eb[k] || 0));
    const oneGt = ids.some(k => (ea[k] || 0) > (eb[k] || 0));
    if (allGte && oneGt) dominated.push(`${v.id}: ${v.options[a].id} dominates ${v.options[b].id}`);
  }
});
ok(dominated.length === 0, "no option dominates another on every indicator", dominated.join(" | "));

const contributors = {};
ids.forEach(k => contributors[k] = new Set());
M.VARIABLES.forEach(v => v.options.forEach(o => Object.keys(o.effects).forEach(k => contributors[k].add(v.id))));
const thin = ids.filter(k => contributors[k].size < 3);
ok(thin.length === 0, "every indicator is affected by 3+ different variables",
   thin.map(k => `${k}=${contributors[k].size}`).join(", "));
console.log("        Contributing variables per indicator: " +
  ids.map(k => `${k}:${contributors[k].size}`).join("  "));

console.log("\n=== 3. EXHAUSTIVE BEHAVIOUR CHECK (all configurations) ===");
const sizes = M.VARIABLES.map(v => v.options.length);
const total = sizes.reduce((a, b) => a * b, 1);
let n = 0, bad = 0, allHigh = 0, allLow = 0, maxMean = -1, minMean = 999;
const best = Object.fromEntries(ids.map(k => [k, -1]));
const worst = Object.fromEntries(ids.map(k => [k, 101]));
for (let t = 0; t < total; t++) {
  let q = t; const state = sizes.map(s => { const r = q % s; q = Math.floor(q / s); return r; });
  const r = M.compute(state);
  const r2 = M.compute(state);
  n++;
  const finite = ids.every(k => Number.isFinite(r.scores[k]) && r.scores[k] >= 0 && r.scores[k] <= 100);
  const stable = ids.every(k => r.scores[k] === r2.scores[k]);
  const traceOK = ids.every(k => {
    const sum = 50 + r.trace[k].reduce((a, e) => a + e.delta, 0);
    return sum === r.raw[k] && r.scores[k] === M.clamp(sum);
  });
  if (!finite || !stable || !traceOK) bad++;
  ids.forEach(k => { best[k] = Math.max(best[k], r.scores[k]); worst[k] = Math.min(worst[k], r.scores[k]); });
  if (ids.every(k => r.scores[k] >= 70)) allHigh++;
  if (ids.every(k => r.scores[k] <= 30)) allLow++;
  maxMean = Math.max(maxMean, r.mean); minMean = Math.min(minMean, r.mean);
}
ok(bad === 0, `${n} configurations: scores in 0-100, deterministic, arithmetic trace reconciles`, `${bad} bad`);
ok(allHigh === 0, "no configuration scores 70+ on every indicator (real trade-offs survive)", `${allHigh} found`);
console.log(`        Configurations tested: ${n} | all-70+ configs: ${allHigh} | all-30- configs: ${allLow}`);
console.log(`        Mean-of-eight range across all configs: ${minMean} … ${maxMean}`);
console.log("        Indicator ranges: " + ids.map(k => `${k} ${worst[k]}–${best[k]}`).join("  "));

console.log("\n=== 4. PRESETS ===");
M.PRESETS.forEach(p => {
  const valid = p.state.length === M.VARIABLES.length &&
    p.state.every((s, i) => s >= 0 && s < M.VARIABLES[i].options.length);
  ok(valid, `preset ${p.id} (${p.label}) is a valid decision bundle`);
  if (valid) {
    const r = M.compute(p.state);
    console.log("        " + ids.map(k => `${k}=${r.scores[k]}`).join(" ") +
      " | mean=" + r.mean + " | flags=" + (r.flags.length ? r.flags.map(f => f.id).join(",") : "none"));
  }
});

console.log("\n=== 5. RESULT ===");
console.log(failures === 0
  ? "  ALL CHECKS PASSED. The rule table satisfies the brief structurally.\n"
  : `  ${failures} CHECK(S) FAILED — fix the rule table before submitting.\n`);
process.exit(failures === 0 ? 0 : 1);
