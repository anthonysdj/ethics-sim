/* =============================================================================
   app.js — renders all four pages from assets/model.js.
   The engine in model.js is the only place scores are produced. This file
   only draws them, explains them, and lets people change decisions.
   ============================================================================= */
(function () {
  "use strict";
  var M = globalThis.MODEL;
  if (!M) { document.body.innerHTML = "<p>model.js did not load.</p>"; return; }

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); };
  var num = function (n) { return n > 0 ? "+" + n : n < 0 ? "−" + Math.abs(n) : "0"; };
  var idOf = function (s) { return M.INDICATORS.filter(function (i) { return i.id === s; })[0]; };
  var srcTags = function (ids) {
    if (!ids || !ids.length) return "";
    return '<span class="src-tags">' + ids.map(function (r) {
      return '<a href="references.html#' + r + '" title="See source ' + r + '"' + (/^R2[1-8]$/.test(r) ? ' class="sm-sirtag"' : /^R(29|3\d|4[01])$/.test(r) ? ' class="sm-prtag"' : "") + '>' + r + "</a>";
    }).join("") + "</span>";
  };
  var areaTag = function (a) {
    var cls = a === "equity" ? "teal" : a === "governance" ? "indigo" : a === "sustainability" ? "moss" : "clay";
    return '<span class="tag ' + cls + '">' + esc(M.AREAS[a].label) + "</span>";
  };
  var toastTimer;
  function toast(msg) {
    var t = $("#toast");
    if (!t) return;
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove("show"); }, 2200);
  }
  function copy(text, msg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast(msg); }, function () { toast("Copy failed — select the text manually."); });
    } else toast("Clipboard unavailable in this browser.");
  }
  function setNav() {
    var p = document.body.getAttribute("data-page");
    $$(".nav a").forEach(function (a) { if (a.getAttribute("data-nav") === p) a.classList.add("active"); });
  }
  setNav();

  /* =========================================================================
     HOME
     ====================================================================== */
  function renderHome() {
    var map = $("#decision-map");
    if (map) {
      var clusters = [];
      M.VARIABLES.forEach(function (v) { if (clusters.indexOf(v.cluster) === -1) clusters.push(v.cluster); });
      map.innerHTML = clusters.map(function (c) {
        return '<div class="decision-map-group"><h4>' + esc(c) + "</h4><ul>" +
          M.VARIABLES.filter(function (v) { return v.cluster === c; }).map(function (v) {
            return "<li><b>" + esc(v.label) + "</b> <span class='muted tiny'>(" + v.ruleId + ", " + v.options.length + " options) — " + esc(v.question) + "</span></li>";
          }).join("") + "</ul></div>";
      }).join("");
    }

    var cmp = $("#home-compare");
    if (!cmp) return;
    var a = M.PRESETS[0], b = M.PRESETS[1];
    var ra = M.compute(a.state), rb = M.compute(b.state);
    cmp.innerHTML =
      '<div class="compare">' +
        '<div class="compare-col a"><span class="eyebrow">Configuration A</span><h3>' + esc(a.label) + "</h3>" +
          '<p class="tiny muted">' + esc(a.note) + "</p>" +
          M.INDICATORS.map(function (i) { return row(i, ra.scores[i.id]); }).join("") +
        "</div>" +
        '<div class="compare-mid">vs</div>' +
        '<div class="compare-col b"><span class="eyebrow">Configuration B</span><h3>' + esc(b.label) + "</h3>" +
          '<p class="tiny muted">' + esc(b.note) + "</p>" +
          M.INDICATORS.map(function (i) { return row(i, rb.scores[i.id]); }).join("") +
        "</div>" +
      "</div>";
    function row(ind, v) {
      var col = v >= 50 ? "var(--teal)" : "var(--coral)";
      return '<div class="compare-row"><span>' + esc(ind.label) + " <span class='cap'>" + ind.ruleId + "</span></span>" +
        '<b style="color:' + col + '">' + v + "</b></div>";
    }
  }

  /* =========================================================================
     SIMULATOR
     ====================================================================== */
  function renderSimulator() {
    var host = $("#simulator-root");
    if (!host) return;

    var state = stateFromHash() || M.DEFAULT_STATE.slice();
    var lens = "all";
    var openWhy = {};

    /* ---- build the static skeleton once ---- */
    var clusterOrder = [];
    M.VARIABLES.forEach(function (v) { if (clusterOrder.indexOf(v.cluster) === -1) clusterOrder.push(v.cluster); });

    var decisionsHTML = clusterOrder.map(function (c) {
      return '<div class="cluster"><div class="cluster-title">' + esc(c) + "</div>" +
        M.VARIABLES.map(function (v, vi) {
          if (v.cluster !== c) return "";
          return '<div class="decision" data-var="' + vi + '">' +
            '<div class="decision-label"><h4>' + esc(v.label) + '</h4><span class="rid">' + v.ruleId + "</span></div>" +
            '<div class="decision-q">' + esc(v.question) + "</div>" +
            '<div class="opts">' + v.options.map(function (o, oi) {
              return '<button type="button" class="opt" data-var="' + vi + '" data-opt="' + oi + '">' + esc(o.label) + "</button>";
            }).join("") + "</div>" +
            '<div class="opt-hint"></div><div class="chips"></div>' +
            '<button type="button" class="why-link">Why do these numbers exist?</button>' +
            '<div class="why-text" hidden></div>' +
          "</div>";
        }).join("") + "</div>";
    }).join("");

    var areaOrder = ["equity", "governance", "sustainability", "other"];
    var indicatorsHTML = areaOrder.map(function (a) {
      return '<div class="ind-group"><h4>' + esc(M.AREAS[a].label) + '<span class="line"></span></h4>' +
        M.INDICATORS.filter(function (i) { return i.area === a; }).map(function (i) {
          return '<div class="ind" data-ind="' + i.id + '">' +
            '<div class="ind-top"><span class="ind-name"><span class="rid">' + i.ruleId + "</span>" + esc(i.label) + "</span>" +
            '<span><span class="ind-val">50</span><span class="ind-delta"></span></span></div>' +
            '<div class="ind-short">' + esc(i.short) + "</div>" +
            '<div class="bar"><div class="bar-mid"></div><div class="bar-fill"></div></div>' +
            '<div class="ind-foot"><span>higher is better</span><span class="foot-note"></span></div>' +
          "</div>";
        }).join("") + "</div>";
    }).join("");

    host.innerHTML =
      '<div class="toolbar" style="margin-bottom:22px">' +
        '<span class="label">Start from</span>' +
        M.PRESETS.map(function (p, i) { return '<button type="button" class="preset-btn" data-preset="' + i + '">' + esc(p.label) + "</button>"; }).join("") +
        '<button type="button" class="preset-btn" id="btn-reset">↺ Reset</button>' +
        '<span style="flex:1"></span>' +
        '<button type="button" class="preset-btn" id="btn-copy-link">Copy link to these decisions</button>' +
        '<button type="button" class="preset-btn" id="btn-copy-summary">Copy written summary</button>' +
      "</div>" +
      '<div class="sim-grid">' +
        '<div class="panel"><div class="panel-head"><h2>Decisions · ' + M.VARIABLES.length + ' variables</h2>' +
          '<span class="hint">Each option has a gain and a loss. None is simply "right".</span></div>' +
          '<div class="panel-body" id="decisions-body">' + decisionsHTML + "</div></div>" +
        '<div class="panel"><div class="panel-head"><h2>Consequences · ' + M.INDICATORS.length + ' indicators</h2>' +
          '<span class="hint">Hypothetical 0–100 index · 50 = neutral</span></div>' +
          '<div class="panel-body">' +
            '<div class="scale-legend"><span>0</span><span>50 · neutral baseline</span><span>100</span></div>' +
            '<div id="indicators-body">' + indicatorsHTML + "</div>" +
            '<div class="flag-strip" id="flags"></div>' +
            '<div style="margin-top:18px;border-top:1px solid var(--line-soft);padding-top:16px">' +
              '<span class="eyebrow">Read through an ethical lens <span class="muted" style="text-transform:none;letter-spacing:0;font-weight:400">(display only — never changes a number)</span></span>' +
              '<div class="chips" id="lens-buttons">' + M.LENSES.map(function (l) {
                return '<button type="button" class="preset-btn" data-lens="' + l.id + '" style="font-size:.76rem">' + esc(l.label) + "</button>";
              }).join("") + "</div>" +
              '<p class="tiny muted" id="lens-note" style="margin:10px 0 0"></p>' +
            "</div>" +
          "</div></div>" +
      "</div>" +
      '<div class="dark-panel"><div class="dark-cols">' +
        '<div><h3>Why the scores changed</h3><ul id="explain-why"></ul></div>' +
        '<div><h3>Who gains, who loses</h3><ul id="explain-who"></ul></div>' +
        '<div><h3>The trade-off</h3><div id="explain-trade"></div></div>' +
      "</div></div>" +
      '<details class="rules" id="rules-details"><summary>Show the rules and the arithmetic behind these numbers</summary>' +
        '<div class="rules-body">' +
          '<p class="tiny muted" style="margin-top:16px">Every indicator starts at <b>50</b>. Base effects and interaction effects are added, then the result is capped between 0 and 100. Each cell below shows the three option effects in option order; the highlighted number is the option you selected. Rule IDs link to the full justifications on page 3.</p>' +
          '<div class="table-scroll"><table class="matrix" id="matrix"></table></div>' +
          '<h4 style="margin-top:22px">Interactions firing right now</h4><div id="fired-interactions"></div>' +
          '<h4 style="margin-top:22px">Full arithmetic, indicator by indicator</h4><div id="math-traces"></div>' +
          '<p class="tiny muted" style="margin-top:18px">For the evidence, assumptions and limitations behind every rule, see <a href="model.html">How the Model Works</a> and <a href="references.html">References</a>.</p>' +
        "</div></details>";

    /* ---- interaction handlers ---- */
    $("#decisions-body").addEventListener("click", function (e) {
      var opt = e.target.closest(".opt");
      if (opt) {
        state[+opt.getAttribute("data-var")] = +opt.getAttribute("data-opt");
        update(); return;
      }
      var why = e.target.closest(".why-link");
      if (why) {
        var box = why.parentNode;
        var vi = +box.getAttribute("data-var");
        openWhy[vi] = !openWhy[vi];
        var txt = $(".why-text", box);
        txt.hidden = !openWhy[vi];
        why.textContent = openWhy[vi] ? "Hide the reasoning" : "Why do these numbers exist?";
      }
    });
    $$(".preset-btn[data-preset]").forEach(function (b) {
      b.addEventListener("click", function () { state = M.PRESETS[+b.getAttribute("data-preset")].state.slice(); update(); });
    });
    $("#btn-reset").addEventListener("click", function () { state = M.DEFAULT_STATE.slice(); update(); });
    $("#btn-copy-link").addEventListener("click", function () {
      /* A file:// link points to THIS computer's folder, so it is useless to a
         teammate who unzipped the package elsewhere. Copy the decision summary
         instead and say why. Published http(s) copies keep the real share link. */
      if (location.protocol === "file:") {
        copy(summaryText(M.compute(state)), "Local-file links only work on this computer — copied the written summary instead.");
        return;
      }
      copy(location.href.split("#")[0] + "#s=" + state.join(","), "Link copied — paste it to reopen these exact decisions.");
    });
    $("#btn-copy-summary").addEventListener("click", function () { copy(summaryText(M.compute(state)), "Written summary copied."); });
    $("#lens-buttons").addEventListener("click", function (e) {
      var b = e.target.closest("[data-lens]"); if (!b) return;
      lens = b.getAttribute("data-lens"); updateLens();
    });

    /* ---- update everything ---- */
    function update() {
      var r = M.compute(state);
      history.replaceState(null, "", "#s=" + state.join(","));

      /* decisions panel */
      $$(".decision", $("#decisions-body")).forEach(function (box) {
        var vi = +box.getAttribute("data-var"), v = M.VARIABLES[vi], o = v.options[state[vi]];
        $$(".opt", box).forEach(function (b) { b.classList.toggle("active", +b.getAttribute("data-opt") === state[vi]); });
        $(".opt-hint", box).textContent = o.hint;
        var entries = Object.keys(o.effects).map(function (k) { return { k: k, d: o.effects[k] }; })
          .sort(function (x, y) { return Math.abs(y.d) - Math.abs(x.d); }).slice(0, 4);
        $(".chips", box).innerHTML = entries.map(function (x) {
          var ind = idOf(x.k);
          return '<span class="chip ' + (x.d > 0 ? "pos" : "neg") + '">' + num(x.d) + " " + esc(ind ? ind.label : x.k) + "</span>";
        }).join("") + '<span class="chip neutral">' + v.ruleId + "</span>";
        var wt = $(".why-text", box);
        wt.innerHTML = "<b>" + esc(o.label) + ":</b> " + esc(o.why) + "<br><br>" +
          "<b>Gains:</b> " + esc(o.gains) + "<br><b>Loses:</b> " + esc(o.loses) +
          "<br><br><span class='muted'>Evidence " + srcTags(o.sources || v.sources) +
          " · Design assumption: " + esc(v.assumption) + "</span>";
        wt.hidden = !openWhy[vi];
        $(".why-link", box).textContent = openWhy[vi] ? "Hide the reasoning" : "Why do these numbers exist?";
      });

      /* indicators */
      $$(".ind", $("#indicators-body")).forEach(function (box) {
        var k = box.getAttribute("data-ind"), v = r.scores[k], d = v - 50;
        $(".ind-val", box).textContent = v;
        var de = $(".ind-delta", box);
        de.textContent = d === 0 ? "" : num(d);
        de.className = "ind-delta " + (d > 0 ? "up" : "down");
        var fill = $(".bar-fill", box);
        fill.className = "bar-fill " + (d >= 0 ? "pos" : "neg");
        /* The bar is a 0–100 scale with the 50 baseline at its centre, so a
           delta of d points occupies d% of the FULL track width (not d/50). */
        if (d >= 0) { fill.style.left = "50%"; fill.style.right = "auto"; fill.style.width = d + "%"; }
        else { fill.style.left = "auto"; fill.style.right = "50%"; fill.style.width = Math.abs(d) + "%"; }
        $(".foot-note", box).textContent = r.capped[k] ? "raw " + r.raw[k] + " → capped" : "raw " + r.raw[k];
      });

      /* flags */
      $("#flags").innerHTML = r.flags.length
        ? r.flags.map(function (f) { return '<div class="flag"><strong>' + esc(f.label) + "</strong>" + esc(f.text) + " " + srcTags(f.sources) + "</div>"; }).join("")
        : '<div class="flag ok"><strong>No rights floor breached</strong>None of the three non-compensatory constraints fired. This is not an overall verdict: read the eight indicators separately.</div>';

      /* explanation panel */
      var allRules = [];
      M.INDICATORS.forEach(function (i) {
        r.trace[i.id].forEach(function (t) { allRules.push({ label: t.label, delta: t.delta, ind: i.label, kind: t.kind }); });
      });
      var top = allRules.slice().sort(function (a, b) { return Math.abs(b.delta) - Math.abs(a.delta); }).slice(0, 6);
      $("#explain-why").innerHTML = top.map(function (t) {
        return "<li>" + esc(t.label) + " <span class='delta'>" + num(t.delta) + "</span> " + esc(t.ind) +
          (t.kind === "interaction" ? " <span class='muted'>(interaction)</span>" : "") + "</li>";
      }).join("") + '<li class="muted tiny" style="padding-left:0">Showing the six largest rule effects. The <a href="#rules-details" style="color:var(--gold)">full arithmetic below</a> lists every one.</li>';

      var ranked = r.decisions.slice().sort(function (a, b) {
        var sa = Object.values(a.option.effects).reduce(function (x, y) { return x + Math.abs(y); }, 0);
        var sb = Object.values(b.option.effects).reduce(function (x, y) { return x + Math.abs(y); }, 0);
        return sb - sa;
      }).slice(0, 3);
      $("#explain-who").innerHTML = ranked.map(function (d) {
        return '<li><span class="hl">' + esc(d.option.label) + "</span> · <span class='gain'>Gains:</span> " + esc(d.option.gains) +
          " <span class='loss'>Loses:</span> " + esc(d.option.loses) + "</li>";
      }).join("");

      var sorted = M.INDICATORS.slice().sort(function (a, b) { return r.scores[b.id] - r.scores[a.id]; });
      var hi = sorted[0], lo = sorted[sorted.length - 1], gap = r.scores[hi.id] - r.scores[lo.id];
      $("#explain-trade").innerHTML =
        '<div class="tradeoff-big">' + esc(hi.label) + " " + r.scores[hi.id] +
        " <span style='color:var(--gold)'>vs</span> " + esc(lo.label) + " " + r.scores[lo.id] + "</div>" +
        "<p>These are <span class='hl'>" + gap + " index points</span> apart. The strongest area is " + esc(hi.label) +
        " (" + esc(hi.short) + "); the weakest is " + esc(lo.label) + " (" + esc(lo.short) + ").</p>" +
        "<p>Raising the weak one usually means changing a decision that currently supports the strong one. That is the trade-off to argue about — not a score to maximise.</p>" +
        (lens === "utilitarian" ? "<p>Descriptive mean of all eight indices: <span class='delta'>" + r.mean + "</span>. It is a summary, not a verdict.</p>" : "") +
        (r.flags.length ? "<p><span class='loss'>" + r.flags.length + " non-compensatory constraint(s) fired.</span> Under a rights-based reading these cannot be offset by the other scores.</p>" : "");

      /* live rule matrix */
      var head = "<thead><tr><th>Decision (option order 1 / 2 / 3)</th>" + M.INDICATORS.map(function (i) {
        return '<th class="num" title="' + esc(i.label) + '">' + i.ruleId + "</th>";
      }).join("") + "</tr></thead>";
      var body = M.VARIABLES.map(function (v, vi) {
        return "<tr><td><a href='model.html#rule-" + v.ruleId + "'>" + v.ruleId + " " + esc(v.label) + "</a></td>" +
          M.INDICATORS.map(function (i) {
            return '<td class="num">' + v.options.map(function (o, oi) {
              var d = o.effects[i.id] || 0;
              var s = d ? num(d) : "·";
              return oi === state[vi] ? '<span class="sel">' + s + "</span>" : s;
            }).join(" / ") + "</td>";
          }).join("") + "</tr>";
      }).join("");
      $("#matrix").innerHTML = head + "<tbody>" + body + "</tbody>";

      /* fired interactions */
      $("#fired-interactions").innerHTML = r.fired.length
        ? r.fired.map(function (f) {
            var deltas = Object.keys(f.branch.effects).map(function (k) {
              return num(f.branch.effects[k]) + " " + esc(idOf(k).label);
            }).join(", ");
            return '<div class="branch"><b><a href="model.html#int-' + f.interaction.id + '">' + f.interaction.id + "</a> " +
              esc(f.interaction.name) + "</b> — " + esc(f.branch.label) + "<br>" +
              '<span class="muted">' + esc(f.branch.reason) + "</span><br>" +
              "<b>Effects:</b> " + deltas + srcTags(f.interaction.sources) + "</div>";
          }).join("")
        : '<p class="tiny muted">No interaction fires for this combination. Change two related decisions (for example Connectivity and Power) to see one activate.</p>';

      /* full arithmetic */
      $("#math-traces").innerHTML = M.INDICATORS.map(function (i) {
        var terms = r.trace[i.id].map(function (t) {
          return '<span class="' + (t.delta > 0 ? "plus" : "minus") + '">' + (t.delta > 0 ? "+ " : "− ") + Math.abs(t.delta) + "</span>" +
            ' <span class="muted">(' + esc(t.label) + ")</span>";
        }).join("  ");
        return "<h4>" + i.ruleId + " · " + esc(i.label) + "</h4><div class='math'>50 " +
          (terms || "<span class='muted'>(no rule affects this indicator)</span>") +
          " = <span class='res'>" + r.raw[i.id] + "</span>" +
          (r.capped[i.id] ? " → capped at <span class='res'>" + r.scores[i.id] + "</span>" : "") + "</div>";
      }).join("");

      /* presets active + lens */
      $$(".preset-btn[data-preset]").forEach(function (b) {
        var p = M.PRESETS[+b.getAttribute("data-preset")].state;
        b.classList.toggle("active", p.every(function (x, k) { return x === state[k]; }));
      });
      updateLens();
    }

    function updateLens() {
      var def = M.LENSES.filter(function (l) { return l.id === lens; })[0] || M.LENSES[0];
      $$("#lens-buttons [data-lens]").forEach(function (b) { b.classList.toggle("active", b.getAttribute("data-lens") === lens); });
      $("#lens-note").innerHTML = "<b>" + esc(def.label) + ":</b> " + esc(def.note);
      $$(".ind", $("#indicators-body")).forEach(function (box) {
        box.classList.toggle("dim", def.focus.indexOf(box.getAttribute("data-ind")) === -1);
      });
    }

    function summaryText(r) {
      var lines = ["PARA SA LAHAT — decision configuration (hypothetical, not a prediction)", ""];
      lines.push("DECISIONS");
      r.decisions.forEach(function (d) { lines.push("  " + d.variable.ruleId + " " + d.variable.label + ": " + d.option.label); });
      lines.push("", "INDICATORS (0-100, 50 = neutral)");
      M.INDICATORS.forEach(function (i) { lines.push("  " + i.ruleId + " " + i.label + ": " + r.scores[i.id] + " (raw " + r.raw[i.id] + ")"); });
      lines.push("", "INTERACTIONS THAT FIRED");
      if (!r.fired.length) lines.push("  none");
      r.fired.forEach(function (f) {
        lines.push("  " + f.interaction.id + " " + f.interaction.name + " — " + f.branch.label + ": " +
          Object.keys(f.branch.effects).map(function (k) { return num(f.branch.effects[k]) + " " + idOf(k).label; }).join(", "));
      });
      lines.push("", "NON-COMPENSATORY CONSTRAINTS");
      lines.push(r.flags.length ? r.flags.map(function (f) { return "  ! " + f.label; }).join("\n") : "  none fired");
      lines.push("", "Descriptive mean (NOT a verdict): " + r.mean);
      lines.push("All weights are illustrative ordinal index points. See model.html for sources and assumptions.");
      return lines.join("\n");
    }

    function stateFromHash() {
      var m = /(?:\?|#|&)s=([0-9,]+)/.exec(location.hash);
      if (!m) return null;
      var s = m[1].split(",").map(Number);
      if (s.length !== M.VARIABLES.length) return null;
      if (!s.every(function (x, i) { return Number.isInteger(x) && x >= 0 && x < M.VARIABLES[i].options.length; })) return null;
      return s;
    }
    window.addEventListener("hashchange", function () {
      var s = stateFromHash(); if (s) { state = s; update(); }
    });
    update();
  }

  /* =========================================================================
     HOW THE MODEL WORKS
     ====================================================================== */
  function renderModel() {
    var el = $("#indicator-definitions");
    if (!el) return;

    el.innerHTML = '<div class="table-scroll"><table><thead><tr><th>ID</th><th>Indicator</th><th>Area</th><th>What it measures</th><th>High score means</th><th>Low score means</th><th>Group\'s consequence</th><th>Evidence</th></tr></thead><tbody>' +
      M.INDICATORS.map(function (i) {
        return "<tr><td class='num'>" + i.ruleId + "</td><td><b>" + esc(i.label) + "</b></td><td>" + areaTag(i.area) + "</td>" +
          "<td>" + esc(i.short) + "</td><td>" + esc(i.high) + "</td><td>" + esc(i.low) + "</td>" + (i.mam ? '<td class="sm sm-mam" data-src="isha">' + esc(i.mam) + "</td>" : "<td></td>") + "<td>" + srcTags(i.sources) + "</td></tr>";
      }).join("") + "</tbody></table></div>";

    var wt = $("#weight-tiers");
    if (wt) wt.innerHTML = '<div class="table-scroll"><table><thead><tr><th>Weight size</th><th>What it means</th></tr></thead><tbody>' +
      M.WEIGHT_TIERS.map(function (t) { return "<tr><td class='num'><b>" + esc(t.size) + "</b></td><td>" + esc(t.meaning) + "</td></tr>"; }).join("") +
      "</tbody></table></div>";

    /* complete base rule ledger, one expandable table per variable */
    var rules = $("#base-rules");
    if (rules) {
      rules.innerHTML = '<div class="accordion">' + M.VARIABLES.map(function (v) {
        var active = M.INDICATORS.filter(function (i) { return v.options.some(function (o) { return o.effects[i.id]; }); });
        return '<details id="rule-' + v.ruleId + '" class="anchor"><summary><span>' + v.ruleId + " · " + esc(v.label) +
          ' <span class="muted tiny">(' + v.cluster + ")</span></span></summary>" +
          '<div class="body">' +
            "<p><b>Decision:</b> " + esc(v.question) + "</p>" +
            "<p><b>Why this variable exists:</b> " + esc(v.why) + "</p>" +
            '<div class="table-scroll"><table><thead><tr><th>Option</th>' + active.map(function (i) {
              return '<th class="num" title="' + esc(i.label) + '">' + i.ruleId + " · " + esc(i.label) + "</th>";
            }).join("") + "</tr></thead><tbody>" +
            v.options.map(function (o) {
              return "<tr><td><b>" + esc(o.label) + "</b><br><span class='muted tiny'>" + esc(o.hint) + "</span></td>" +
                active.map(function (i) {
                  var d = o.effects[i.id] || 0;
                  return '<td class="num">' + (d ? "<b style='color:" + (d > 0 ? "var(--teal)" : "var(--coral)") + "'>" + num(d) + "</b>" : "·") + "</td>";
                }).join("") + "</tr>";
            }).join("") + "</tbody></table></div>" +
            v.options.map(function (o) {
              return '<div class="branch"><b>' + esc(o.label) + ":</b> " + esc(o.why) +
                "<br><span class='muted'>Gains: " + esc(o.gains) + " | Loses: " + esc(o.loses) + "</span>" + srcTags(o.sources || v.sources) + "</div>";
            }).join("") +
            "<p class='tiny muted'><b>Assumption / limitation:</b> " + esc(v.assumption) + " &nbsp; Variable evidence: " + srcTags(v.sources) + "</p>" +
          "</div></details>";
      }).join("") + "</div>";
    }

    /* interactions */
    var ints = $("#interactions");
    if (ints) {
      ints.innerHTML = M.INTERACTIONS.map(function (x) {
        var pairNames = x.pair.map(function (p) {
          var v = M.VARIABLES.filter(function (vv) { return vv.id === p; })[0];
          return v ? v.ruleId + " " + v.label : p;
        });
        return '<div class="card interaction anchor" id="int-' + x.id + '">' +
          '<div class="pair">' + x.id + " · PAIR: " + esc(pairNames.join("  ×  ")) + "</div>" +
          "<h3>" + esc(x.name) + "</h3>" +
          '<p class="why">' + esc(x.why) + "</p>" +
          x.branches.map(function (b) {
            var conds = Object.keys(b.match).map(function (k) {
              var v = M.VARIABLES.filter(function (vv) { return vv.id === k; })[0];
              return (v ? v.ruleId + " " + v.label : k) + " ∈ {" + b.match[k].join(" / ") + "}";
            });
            return '<div class="branch"><b>IF ' + esc(conds.join(" AND ")) + "</b> → THEN " +
              Object.keys(b.effects).map(function (k) { return "<b>" + num(b.effects[k]) + "</b> " + esc(idOf(k).label); }).join(", ") +
              "<br><span class='muted'>" + esc(b.label) + ": " + esc(b.reason) + "</span></div>";
          }).join("") +
          '<p class="assume"><b>Assumption / limitation:</b> ' + esc(x.assumption) + "</p>" +
          "<p class='tiny'><b>Evidence:</b> " + srcTags(x.sources) + "</p>" +
        "</div>";
      }).join("");
    }

    /* non-compensatory constraints */
    var cons = $("#constraints-body");
    if (cons) cons.innerHTML = '<div class="table-scroll"><table><thead><tr><th>ID</th><th>Trigger (a rule, not a score)</th><th>What it means</th><th>Evidence</th></tr></thead><tbody>' +
      M.CONSTRAINTS.map(function (c) {
        return "<tr><td class='num'>" + c.id + "</td><td><b>" + esc(c.label) + "</b></td><td>" + esc(c.text) + "</td><td>" + srcTags(c.sources) + "</td></tr>";
      }).join("") + "</tbody></table></div>";

    /* lenses */
    var lenses = $("#lenses-body");
    if (lenses) lenses.innerHTML = '<div class="table-scroll"><table><thead><tr><th>Lens</th><th>Framework</th><th>Indicators it emphasises</th><th>How this shapes interpretation</th></tr></thead><tbody>' +
      M.LENSES.map(function (l) {
        var fw = l.id === "utilitarian" ? "Utilitarianism" : l.id === "rights" ? "Rights / deontology" :
          l.id === "justice" ? "Justice as fairness" : l.id === "professional" ? "Professional responsibility" : "All frameworks at once";
        return "<tr><td><b>" + esc(l.label) + "</b></td><td>" + fw + "</td><td>" +
          l.focus.map(function (k) { return idOf(k).ruleId; }).join(", ") + "</td><td>" + esc(l.note) + "</td></tr>";
      }).join("") + "</tbody></table></div>";

    /* live validation, brute force over all configurations */
    var lv = $("#live-validation");
    if (lv) {
      var sizes = M.VARIABLES.map(function (v) { return v.options.length; });
      var total = sizes.reduce(function (a, b) { return a * b; }, 1);
      var t0 = (typeof performance !== "undefined" ? performance.now() : Date.now());
      var allHigh = 0, bad = 0, lo = 999, hi = -1;
      for (var t = 0; t < total; t++) {
        var q = t, s = sizes.map(function (sz) { var r = q % sz; q = Math.floor(q / sz); return r; });
        var r = M.compute(s), ids = M.INDICATORS.map(function (i) { return i.id; });
        if (ids.every(function (k) { return r.scores[k] >= 70; })) allHigh++;
        if (ids.some(function (k) { return !Number.isFinite(r.scores[k]) || r.scores[k] < 0 || r.scores[k] > 100; })) bad++;
        lo = Math.min(lo, r.mean); hi = Math.max(hi, r.mean);
      }
      var ms = Math.round((typeof performance !== "undefined" ? performance.now() : Date.now()) - t0);
      var problems = [];
      M.VARIABLES.forEach(function (v) { v.options.forEach(function (o) {
        var vals = Object.values(o.effects);
        if (!vals.some(function (n) { return n > 0; }) || !vals.some(function (n) { return n < 0; })) problems.push(v.ruleId + "/" + o.id);
      }); });
      var pairs = M.INTERACTIONS.map(function (x) { return x.pair.slice().sort().join("+"); });
      var checks = [
        [M.VARIABLES.length >= 5, M.VARIABLES.length + " decision variables, each with " + M.VARIABLES[0].options.length + "+ options (need 5+ / 2+)"],
        [M.INDICATORS.length >= 5, M.INDICATORS.length + " distinct consequence indicators (need 5+)"],
        [M.INTERACTIONS.length >= 4, M.INTERACTIONS.length + " interactions (need 4+)"],
        [new Set(pairs).size === pairs.length, "every interaction uses a different variable pair"],
        [problems.length === 0, problems.length === 0 ? "every option carries at least one gain and one loss" : "options without a trade-off: " + problems.join(", ")],
        [bad === 0, total.toLocaleString() + " configurations tested: all scores finite and inside 0–100"],
        [allHigh === 0, "no configuration scores 70+ on every indicator (" + allHigh + " found) — trade-offs survive"]
      ];
      lv.innerHTML = checks.map(function (c) {
        return '<div style="margin:7px 0"><span class="' + (c[0] ? "check-pass" : "check-fail") + '">' + (c[0] ? "PASS" : "FAIL") + "</span> " + esc(c[1]) + "</div>";
      }).join("") +
        '<p class="tiny muted" style="margin-top:14px">Computed in this browser in ' + ms + " ms from the same rule table the simulator uses. " +
        "Mean-of-eight range across all configurations: <b>" + lo + " – " + hi + "</b>. " +
        "The same checks, plus a dominance test and a trace-reconciliation test, run offline with <span class='mono'>node assets/validate.mjs</span>.</p>";
    }
  }

  /* =========================================================================
     REFERENCES
     ====================================================================== */
  function renderReferences() {
    var list = $("#reference-list");
    if (!list) return;
    list.innerHTML = M.REFERENCES.map(function (r) {
      return '<div class="ref-item anchor' + (r.from === "sir" ? ' sm sm-sir" data-src="jundel' : r.from === "princess" ? ' sm sm-pr" data-src="princess' : "") + '" id="' + r.id + '"><div class="ref-id">' + r.id + "</div><div>" +
        "<h4>" + esc(r.cite) + "</h4>" +
        '<div class="meta">' + esc(r.type) + " · " + r.year + (r.from === "sir" ? " · from the group's planning document, not yet checked" : r.from === "princess" ? " · from Princess's research, checked 12 December 2026" : " · accessed 7 December 2026") + "</div>" +
        '<p class="used"><b>Used for:</b> ' + esc(r.usedFor) + "</p>" +
        '<a class="url" href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer">' + esc(r.url) + "</a>" +
        (r.id === "R8" || r.id === "R14" ? '<p class="tiny" style="color:var(--coral);margin:8px 0 0"><b>Verify before submission:</b> policy status / publication date may have changed since this draft.</p>' : "") +
        "</div></div>";
    }).join("");

    var usage = {};
    function add(refs, rule) {
      (refs || []).forEach(function (r) { (usage[r] = usage[r] || []).push(rule); });
    }
    M.INDICATORS.forEach(function (i) { add(i.sources, i.ruleId); });
    M.VARIABLES.forEach(function (v) { add(v.sources, v.ruleId); v.options.forEach(function (o) { add(o.sources, v.ruleId); }); });
    M.INTERACTIONS.forEach(function (x) { add(x.sources, x.id); });
    M.CONSTRAINTS.forEach(function (c) { add(c.sources, c.id); });

    var map = $("#evidence-map");
    if (map) map.innerHTML = '<div class="table-scroll"><table><thead><tr><th>Source</th><th>Rules and interactions it grounds</th><th>Count</th></tr></thead><tbody>' +
      M.REFERENCES.map(function (r) {
        var u = Array.from(new Set(usage[r.id] || [])).sort();
        return "<tr><td class='num'><a href='#" + r.id + "'>" + r.id + "</a></td><td>" +
          (u.length ? u.map(function (x) { return "<span class='tag'>" + x + "</span>"; }).join(" ") : '<span class="muted">Background / framing</span>') +
          "</td><td class='num'>" + u.length + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }

  /* ---- boot ---- */
  var page = document.body.getAttribute("data-page");
  if (page === "home") renderHome();
  if (page === "simulator") renderSimulator();
  if (page === "model") renderModel();
  if (page === "references") renderReferences();
})();
