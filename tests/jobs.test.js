// Saved jobs and the exported results.
import { describe, it, expect } from "vitest";
import { parseJobs, saveJob, deleteJob, findJob, restoreState, fileName, cleanName } from "../src/jobs.js";
import { buildReport, utilisation } from "../src/report.js";
import { calc } from "../src/calc.js";

const T0 = new Date("2026-12-11T08:30:00Z");
const T1 = new Date("2026-12-12T08:30:00Z");

describe("saved jobs", () => {
  it("saves a named copy of the inputs, newest first", () => {
    let { jobs, job, replaced } = saveJob([], "  BPE-TKU-B   T112 ", { ws: 400, jobName: "x" }, T0, "a");
    expect(replaced).toBe(false);
    expect(job.name).toBe("BPE-TKU-B T112");
    expect(job.state).toEqual({ ws: 400 });           // the name is not part of the inputs
    ({ jobs } = saveJob(jobs, "T113", { ws: 300 }, T1, "b"));
    expect(jobs.map((j) => j.id)).toEqual(["b", "a"]);
  });
  it("saving under an existing name (any case) updates that job and moves it to the top", () => {
    let { jobs } = saveJob([], "T112", { ws: 400 }, T0, "a");
    ({ jobs } = saveJob(jobs, "T113", { ws: 300 }, T0, "b"));
    const res = saveJob(jobs, "t112", { ws: 450 }, T1);
    expect(res.replaced).toBe(true);
    expect(res.jobs.length).toBe(2);
    expect(res.jobs[0]).toMatchObject({ id: "a", name: "t112", state: { ws: 450 }, savedAt: T1.toISOString() });
  });
  it("keeps a copy, so later changes to the inputs don't change the saved job", () => {
    const state = { ws: 400 };
    const { job } = saveJob([], "T1", state, T0);
    state.ws = 999;
    expect(job.state.ws).toBe(400);
  });
  it("won't save without a name", () => {
    const res = saveJob([], "   ", { ws: 1 }, T0);
    expect(res.job).toBeNull();
    expect(res.jobs).toEqual([]);
  });
  it("deletes and finds by id", () => {
    let { jobs } = saveJob([], "A", {}, T0, "a");
    ({ jobs } = saveJob(jobs, "B", {}, T0, "b"));
    expect(findJob(jobs, "a").name).toBe("A");
    expect(deleteJob(jobs, "a").map((j) => j.id)).toEqual(["b"]);
  });
  it("reads stored jobs and drops anything unreadable", () => {
    expect(parseJobs(null)).toEqual([]);
    expect(parseJobs("not json")).toEqual([]);
    expect(parseJobs('{"a":1}')).toEqual([]);
    const good = { id: "a", name: "T1", savedAt: T0.toISOString(), state: { ws: 1 } };
    expect(parseJobs(JSON.stringify([good, { id: "b" }, null, { id: "c", name: " ", state: {} }]))).toEqual([good]);
  });
  it("opens a job over today's defaults, so older jobs still open", () => {
    const defaults = { ws: 400, dyn: 1.1, jobName: "" };
    const s = restoreState(defaults, { name: "Old job", state: { ws: 250 } });
    expect(s).toEqual({ ws: 250, dyn: 1.1, jobName: "Old job" });
  });
  it("makes a safe file name", () => {
    expect(fileName("BPE/TKU: T112?", new Date(2026, 11, 11))).toBe("rigging-loads-BPETKU-T112-2026-12-11.txt");
    expect(fileName("", new Date(2026, 0, 5))).toBe("rigging-loads-2026-01-05.txt");
    expect(cleanName("a\n  b")).toBe("a b");
  });
});

const base = {
  tab: "adv", load: "vert", cond: "wolf", mass: 0.73, uts: 69.2, n: 1,
  massU: "kgm", tU: "kN", wsU: "m", spU: "m", hU: "m", wt: 0, wtU: "kg",
  tmode: "known", tKnown: 14, tSpan: 350, tSag: 8, tPct: 20, wTime: 15.3, wN: 3, tH: 0,
  vmode: "ws", ws: 400, l1: 450, h1: 20, l2: 450, h2: 20, hw: 60, dev: 0,
  dyn: 1.1, method: "tackle", parts: 2, sheaves: 2, fric: 5, redir: 90, legs: "1", slingAngle: 60,
  wHoist: "1000", wRope: "", wAnchor: "300", wRedir: "", wSling: ""
};
const report = (o, opts) => { const s = { ...base, ...o }; return buildReport(s, calc(s), { name: "T112", date: new Date(2026, 11, 11, 9, 5), ...opts }); };

describe("exported results", () => {
  it("leads with the job, date and the main figures", () => {
    const r = calc(base);
    const text = report();
    const lines = text.split("\n");
    expect(lines[1]).toBe("Job: T112");
    expect(lines[2]).toBe("Worked out: 11 Dec 2026, 09:05");
    expect(lines[3]).toBe("Mode: Advanced · Vertical load");
    expect(text).toContain("VERTICAL LOAD: " + r.lift.toFixed(2) + " kN");
    expect(text).toContain("RIGGING DESIGN LOAD: ");
    expect(text).toContain("Wolf ACSR");
    expect(text).toContain("Reference aid only.");
  });
  it("shows each rigging item with the WLL check where one was entered", () => {
    const text = report();
    expect(text).toMatch(/Hoist or tackle blocks: .* kN, needs WLL of at least .* kg \| WLL 1000 kg, OK \d+%/);
    expect(text).toMatch(/Top anchor point: .* \| WLL 300 kg, OVER \d+%/);
    expect(text).toMatch(/Haul rope and capstan: .* kg$/m);  // no WLL entered, no check
  });
  it("Basic leaves out the rigging and hardware lines", () => {
    const text = report({ tab: "basic" });
    expect(text).toContain("Mode: Basic · Vertical load");
    expect(text).not.toContain("Rigging\n");
    expect(text).not.toContain("Hardware lifted");
    expect(text).not.toContain("RIGGING DESIGN LOAD");
  });
  it("tension jobs give the tension inputs and the pull at the structure", () => {
    const text = report({ load: "tens", tmode: "sag", tH: 5 });
    expect(text).toContain("TENSION LOAD: ");
    expect(text).toContain("Method: Measured sag");
    expect(text).toContain("Measured sag: 8 m");
    expect(text).toContain("Conductor leaves the structure at");
    expect(text).not.toContain("Vertical load at the structure");
  });
  it("keeps the drawing's own units on inputs", () => {
    const text = report({ ws: 2168, wsU: "lk", mass: 0.49, massU: "lbft" });
    expect(text).toContain("Weight span: 2168 links");
    expect(text).toContain("Mass: 0.49 lb/ft");
  });
  it("utilisation: OK up to 85%, CLOSE to 100%, OVER beyond", () => {
    const kN = (kg) => kg * 9.80665 / 1000;
    expect(utilisation(kN(840), 1000).status).toBe("OK");
    expect(utilisation(kN(900), 1000).status).toBe("CLOSE");
    expect(utilisation(kN(1001), 1000).status).toBe("OVER");
    expect(utilisation(kN(500), "")).toBeNull();
  });
});
