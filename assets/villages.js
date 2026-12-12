/* Villages on the map (Ilaw). Display layer only: it never changes the eight scores in model.js.
   Each village has made-up traits. A village lights up when its traits let it use the platform
   under the current Connectivity, Power and Device picks. 2 = works, 1 = works but not well, 0 = does not work.
   The light is the weakest of the three checks. All traits are hypothetical. */
(function () {
  "use strict";
  var LEVEL = { internet: ["None", "Weak", "Strong"], power: ["Off", "On"], income: ["Poor", "Mid", "High"], access: ["Poor", "Mid", "High"] };

  var VILLAGES = [
    { id: "town",     name: "Makiling",  x: 170, y: 330, internet: 2, power: 1, income: 2, access: 2, note: "Town school. Strong internet and grid power." },
    { id: "upland",   name: "Pulag",     x: 300, y: 165, internet: 1, power: 1, income: 1, access: 1, note: "Farming village. Weak internet, grid power." },
    { id: "coast",    name: "Mayon",     x: 420, y: 395, internet: 1, power: 1, income: 1, access: 1, note: "Coastal barangay. Weak internet, grid power." },
    { id: "fish",     name: "Halcon",    x: 575, y: 290, internet: 1, power: 0, income: 0, access: 0, note: "Fishing island. Weak internet, no grid power." },
    { id: "mountain", name: "Kitanglad", x: 455, y: 110, internet: 0, power: 0, income: 0, access: 0, note: "Indigenous community in the mountains. No internet, no grid power." },
    { id: "far",      name: "Iraya",     x: 700, y: 160, internet: 0, power: 0, income: 0, access: 0, note: "Last-mile island, boat access only. No internet, no grid power." }
  ];

  // One check per decision that depends on a village trait. Returns { level, why }.
  var CHECKS = {
    connectivity: {
      label: "Connection", trait: "internet",
      cloud:   function (v) { return v.internet === 2 ? [2, "strong signal keeps lessons live"] : [0, "needs a live connection the village doesn't have"]; },
      offline: function (v) { return v.internet > 0 ? [2, "lessons cached, syncs when signal comes"] : [1, "lessons work offline, but progress never syncs"]; },
      hub:     function (v) { return [2, "local hub serves lessons with no internet"]; }
    },
    power: {
      label: "Power", trait: "power",
      grid:   function (v) { return v.power ? [2, "on the grid"] : [0, "no grid, so devices can't charge"]; },
      diesel: function (v) { return v.access > 0 ? [2, "fuel arrives on time"] : [1, "fuel comes by boat and sometimes runs out"]; },
      solar:  function (v) { return [2, "makes its own power"]; }
    },
    devices: {
      label: "Devices", trait: "income",
      byod:    function (v) { return [[0, "most families can't buy a device"], [1, "some families own a device"], [2, "most families own a device"]][v.income]; },
      shared:  function (v) { return [2, "school owns shared sets"]; },
      one2one: function (v) { return [2, "every learner gets a device"]; }
    }
  };

  // Rollout only changes who is served first; it does not dim a village.
  function servedFirst(v, rollout) {
    if (rollout === "urban") return v.access === 2;
    if (rollout === "lastmile") return v.income === 0;
    return true; // equal per region: everyone in the same round
  }

  function check(v, pick) {
    var rows = ["connectivity", "power", "devices"].map(function (k) {
      var r = CHECKS[k][pick[k]](v);
      return { key: k, label: CHECKS[k].label, trait: CHECKS[k].trait, level: r[0], why: r[1] };
    });
    var level = Math.min.apply(null, rows.map(function (r) { return r.level; }));
    return { rows: rows, level: level, first: servedFirst(v, pick.rollout) };
  }

  globalThis.VILLAGES = { LIST: VILLAGES, LEVEL: LEVEL, check: check };
})();
