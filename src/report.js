// The results as plain text, for copying, sharing, saving to a file or printing.
// No DOM access, so this file can be unit tested.
import { G, eff, num } from "./calc.js";
import { kN, kgs, both } from "./format.js";
import { PRESETS } from "./conductors.js";

// [WLL input suffix, result key, name, what it carries]
var CHECKS = [
  ["Hoist","hoist","Hoist or tackle blocks","Full design load"],
  ["Rope","rope","Haul rope and capstan","Pull on the lead line"],
  ["Anchor","anchor","Top anchor point","Load plus lead line pull"],
  ["Redir","redir","Redirect block","Both rope legs on one block"],
  ["Sling","sling","Sling or strop, per leg","Share of design load"]
];
var UNIT = {kgm:"kg/m", lbft:"lb/ft", kN:"kN", kgf:"kg", lbf:"lb", m:"m", lk:"links", ft:"ft", kg:"kg", lb:"lb"};
var TMODE = {known:"From the drawing", sag:"Measured sag", wave:"Return wave", uts:"% of breaking load"};

// Utilisation of one item against the WLL entered for it, or null when none is entered.
function utilisation(load, wllKg){
  var w = num(wllKg);
  if (!(w > 0) || !isFinite(load)) return null;
  var u = (load * 1000 / G) / w;
  return { u: u, status: u > 1 ? "OVER" : (u > 0.85 ? "CLOSE" : "OK") };
}

function pad(label, value){ return "  " + label + ": " + value; }
function val(s, k, uk){ var v = num(s[k]); return isFinite(v) ? String(v) + (uk ? " " + (UNIT[s[uk]] || s[uk]) : "") : "–"; }
function stamp(d){
  var m = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  return d.getDate() + " " + m[d.getMonth()] + " " + d.getFullYear() + ", " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
}

function buildReport(S, r, opts){
  opts = opts || {};
  var E = eff(S), adv = E.tab === "adv", vert = E.load === "vert";
  var L = [];
  L.push("CONDUCTOR RIGGING LOADS");
  if (opts.name) L.push("Job: " + opts.name);
  L.push("Worked out: " + stamp(opts.date || new Date()));
  L.push("Mode: " + (adv ? "Advanced" : "Basic") + " · " + (vert ? "Vertical load" : "Tension load"));
  L.push("");
  var main = vert ? r.lift : r.tTot;
  L.push((vert ? (r.tr > 0 ? "LIFT LOAD AT ANGLE" : "VERTICAL LOAD") : "TENSION LOAD") + ": " + both(main));
  if (adv) L.push("RIGGING DESIGN LOAD: " + both(r.d) + (num(E.dyn) > 1 ? " (dynamic factor " + num(E.dyn) + ")" : ""));
  L.push("");

  L.push("Conductor");
  var preset = null;
  for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i][0] === S.cond) preset = PRESETS[i];
  L.push(pad("Conductor", preset ? preset[1] : "Custom"));
  L.push(pad("Mass", val(E, "mass", "massU")));
  if (adv || E.tmode === "uts") L.push(pad("Breaking load", val(E, "uts") === "–" ? "–" : val(E, "uts") + " kN"));
  L.push(pad("Conductors on this rigging", String(r.n)));
  L.push("");

  var needT = !vert || (adv && (num(E.dev) > 0 || E.vmode === "calc"));
  if (needT) {
    L.push("Tension");
    L.push(pad("Method", TMODE[E.tmode] || E.tmode));
    if (E.tmode === "known") L.push(pad("Tension per conductor", val(E, "tKnown", "tU")));
    if (E.tmode === "sag" || E.tmode === "wave" || (adv && !vert)) L.push(pad("Span length", val(E, "tSpan", "spU")));
    if (E.tmode === "sag") L.push(pad("Measured sag", val(E, "tSag", "hU")));
    if (E.tmode === "wave") { L.push(pad("Time for the returns", val(E, "wTime") + " s")); L.push(pad("Returns counted", val(E, "wN"))); }
    if (E.tmode === "uts") L.push(pad("Tension as % of breaking load", val(E, "tPct") + "%"));
    if (adv && !vert) L.push(pad("Height above the far structure", val(E, "tH", "hU")));
    if (E.tmode === "wave" && isFinite(r.sagW)) L.push(pad("Sag from the wave timing", r.sagW.toFixed(2) + " m"));
    L.push(pad("Horizontal tension, per conductor", both(r.t1)));
    L.push(pad("At this structure, per conductor", both(r.tSup)));
    if (!vert && isFinite(r.depAng)) {
      L.push(pad("Conductor leaves the structure at", Math.abs(r.depAng).toFixed(1) + "° " + (r.depAng >= 0 ? "below" : "above") + " horizontal"));
      L.push(pad("Horizontal part of the pull", both(r.hTot)));
      L.push(pad("Vertical part of the pull", isFinite(r.vPart) ? both(Math.abs(r.vPart)) + (r.vPart >= 0 ? " down" : " up") : "–"));
    }
    if (isFinite(r.tPct)) L.push(pad("Share of breaking load", r.tPct.toFixed(0) + "%"));
    L.push(pad("Tension on rigging", both(r.tTot)));
    L.push("");
  }

  if (vert) {
    L.push("Vertical load at the structure");
    if (E.vmode === "calc") {
      L.push(pad("Back span", val(E, "l1", "spU") + ", height above back structure " + val(E, "h1", "hU")));
      L.push(pad("Ahead span", val(E, "l2", "spU") + ", height above ahead structure " + val(E, "h2", "hU")));
      L.push(pad("Weight span used", isFinite(r.ws) ? r.wsA.toFixed(0) + " + " + r.wsB.toFixed(0) + " = " + r.ws.toFixed(0) + " m" : "–"));
    } else {
      L.push(pad("Weight span", val(E, "ws", "wsU")));
    }
    L.push(pad("Conductor weight", both(r.wCond)));
    if (adv) {
      L.push(pad("Hardware lifted", (num(E.hw) || 0) + " kg"));
      if (num(E.wt) > 0) L.push(pad("Hold-down weights", val(E, "wt", "wtU")));
      L.push(pad("Vertical load", both(r.v)));
      if (num(E.dev) > 0) { L.push(pad("Line deviation angle", num(E.dev) + "°")); L.push(pad("Sideways pull from angle", r.tr > 0 ? both(r.tr) : "–")); }
    }
    L.push(pad(r.tr > 0 ? "Lift load, " + r.liftAng.toFixed(0) + "° off vertical" : "Lift load on rigging", both(r.lift)));
    if (isFinite(r.wCond) && r.wCond < 0) L.push("  NOTE: negative weight span. The conductor is in uplift here; the rigging holds it down, not lifts it.");
    L.push("");
  }

  if (adv) {
    L.push("Rigging");
    L.push(pad("Method", E.method === "tackle" ? "Rope and blocks" : "Hoist in line"));
    L.push(pad("Dynamic factor", String(Math.max(1, num(E.dyn) || 1))));
    if (E.method === "tackle") {
      L.push(pad("Parts of line / sheaves / friction", val(E, "parts") + " / " + val(E, "sheaves") + " / " + val(E, "fric") + "%"));
      L.push(pad("Angle between rope legs at the redirect", val(E, "redir") + "°"));
    }
    L.push(pad("Sling legs", String(E.legs) === "2" ? "2, at " + val(E, "slingAngle") + "° between legs" : "1"));
    for (var j = 0; j < CHECKS.length; j++) {
      var c = CHECKS[j], load = r.out[c[1]];
      if (load === null || load === undefined) continue;
      var line = c[2] + ": " + kN(load) + (isFinite(load) ? ", needs WLL of at least " + kgs(load) : "");
      var ut = utilisation(load, S["w" + c[0]]);
      if (ut) line += " | WLL " + num(S["w" + c[0]]) + " kg, " + ut.status + " " + Math.round(ut.u * 100) + "%";
      L.push("  " + line);
    }
    L.push("");
  }

  L.push("Reference aid only. Check every figure against the route plan and profile, the manufacturer's ratings and company procedure before rigging. Still air, no wind or ice.");
  return L.join("\n");
}

export { CHECKS, utilisation, buildReport };
