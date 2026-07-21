import { newSession, advance, reconstruct, mmss, mss } from "./logic.js";
import assert from "node:assert";

// A base match as SDP would return it (static fields the state machine keeps).
const base = {
  id: 183470114,
  name: "Collingwood v Carlton",
  code: "COLL v CARL",
  venue: { id: 40, code: "MCG", name: "MCG" },
  home: { code: "COLL", id: 40, name: "Collingwood" },
  away: { code: "CARL", id: 30, name: "Carlton" },
  status: { id: 99, code: "OLD", typeName: "whatever" }, // should be overwritten
  periods: [{ period: 1, stale: true }],
  time: { periodSecs: 99999 },
};

let pass = 0;
const ok = (m) => { pass++; console.log("  ok -", m); };

// --- formatters ---
assert.equal(mmss(424), "07:04");
assert.equal(mss(1189), "19:49");
ok("formatters match sample displays");

// A fixed timeline of button clicks.
const T = 1_000_000_000_000;
let s = newSession(base);

// TEAMC — upcoming, clears everything, static fields preserved.
s = advance(s, "TEAMC", T);
{
  const b = reconstruct(s, T);
  assert.equal(b.status.code, "TEAMC");
  assert.equal(b.status.id, 10);
  assert.equal(b.status.typeName, "Upcoming");
  assert.deepEqual(b.periods, []);
  assert.deepEqual(b.time, {});
  assert.equal(b.name, "Collingwood v Carlton", "static base field preserved");
  assert.equal(b.home.code, "COLL");
  ok("TEAMC: generated status, empty periods, base fields intact");
}

// Q1 — start period 1 at T. utcMatchStartActual = T.
s = advance(s, "Q1", T);
{
  const b = reconstruct(s, T + 424_000); // +7:04
  assert.equal(b.status.code, "Q1");
  assert.equal(b.status.periodSecs, 424);
  assert.equal(b.status.periodDisplay, "Q1 07:04");
  assert.equal(b.periods.length, 1);
  assert.ok(!("utcPeriodEnd" in b.periods[0]), "running period has no end");
  assert.equal(b.periods[0].periodSecs, 424, "period ticks");
  assert.equal(b.time.periodSecs, 424);
  assert.equal(b.time.duration, "7:04");
  assert.equal(b.time.utcMatchStartActual, new Date(T).toISOString());
  ok("Q1: live quarter ticks up from match start");
}

// QT — end period 1 at T+1013s. Frozen interval.
s = advance(s, "QT", T + 1013_000);
{
  const b = reconstruct(s, T + 1013_000 + 60_000); // 60s later, still frozen
  assert.equal(b.status.code, "QT");
  assert.equal(b.status.periodDisplay, "Quarter Time");
  assert.equal(b.status.remainingTime, "00:00");
  assert.equal(b.status.periodSecs, 1013, "shows the ended period length");
  assert.equal(b.periods[0].utcPeriodEnd, new Date(T + 1013_000).toISOString());
  assert.equal(b.time.periodSecs, 1013, "total frozen at completed time");
  assert.equal(b.time.duration, "16:53");
  ok("QT: period 1 closed, interval frozen at 00:00");
}

// Q2 — start period 2 after a break, then observe 176s in.
const q2Start = T + 1013_000 + 300_000; // 5-min break
s = advance(s, "Q2", q2Start);
{
  const b = reconstruct(s, q2Start + 176_000);
  assert.equal(b.status.periodSecs, 176);
  assert.equal(b.status.periodDisplay, "Q2 02:56");
  assert.equal(b.periods.length, 2);
  assert.equal(b.periods[0].periodSecs, 1013, "completed period untouched");
  assert.equal(b.periods[1].periodSecs, 176, "only running period ticks");
  assert.equal(b.time.periodSecs, 1013 + 176, "completed + current");
  assert.equal(b.time.duration, "19:49");
  ok("Q2: keeps completed time, ticks only the running period");
}

// FT — walk to the end and confirm final.
s = advance(s, "HT", q2Start + 231_000);
s = advance(s, "Q3", q2Start + 231_000 + 200_000);
s = advance(s, "3QT", q2Start + 231_000 + 200_000 + 1000_000);
s = advance(s, "Q4", q2Start + 231_000 + 200_000 + 1000_000 + 200_000);
s = advance(s, "FT", q2Start + 231_000 + 200_000 + 1000_000 + 200_000 + 1100_000);
{
  const b = reconstruct(s);
  assert.equal(b.status.code, "FT");
  assert.equal(b.status.typeName, "Complete");
  assert.equal(b.periods.length, 4, "four periods played");
  assert.ok(b.periods.every((p) => "utcPeriodEnd" in p), "all periods ended at FT");
  ok("FT: four ended periods, status Complete");
}

console.log(`\n${pass} checks passed`);
