// Pure AFL match state machine — no Redis, no framework, so it's unit-testable.
//
// A base match (fetched from SDP) is the seed. Each state GENERATES its own
// status / periods / time from that base + the accumulated session, so the
// operator just clicks Confirm → Q1 → QT → ... instead of pasting JSON.

const pad2 = (n) => String(n).padStart(2, "0");
// "07:04" — zero-padded minutes, used by status.periodDisplay
export const mmss = (secs) => `${pad2(Math.floor(secs / 60))}:${pad2(secs % 60)}`;
// "7:04" — no leading zero on minutes, used by time.duration
export const mss = (secs) => `${Math.floor(secs / 60)}:${pad2(secs % 60)}`;

const iso = (ms) => new Date(ms).toISOString();
const clone = (o) => JSON.parse(JSON.stringify(o));

// State table. IDs 10-15 are taken from real SDP samples. 3QT / Q4 / FT are
// INFERRED (16, 17, 30) — adjust here if your SDP feed differs.
//   kind: upcoming = pre-match | running = live quarter (ticks)
//         interval = break, frozen at 00:00 | final = full time
//   action: reset (clear) | start (begin a period) | end (finish current period)
export const STATE_DEFS = {
  TEAMC: { id: 10, name: "Confirmed Teams", code: "TEAMC", typeId: 2, typeName: "Upcoming", kind: "upcoming", action: "reset" },
  Q1:    { id: 11, name: "Quarter 1",          code: "Q1",  typeId: 3, typeName: "Live",     kind: "running",  action: "start", period: 1 },
  QT:    { id: 12, name: "Quarter Time",       code: "QT",  typeId: 3, typeName: "Live",     kind: "interval", action: "end",   period: 1 },
  Q2:    { id: 13, name: "Quarter 2",          code: "Q2",  typeId: 3, typeName: "Live",     kind: "running",  action: "start", period: 2 },
  HT:    { id: 14, name: "Half Time",          code: "HT",  typeId: 3, typeName: "Live",     kind: "interval", action: "end",   period: 2 },
  Q3:    { id: 15, name: "Quarter 3",          code: "Q3",  typeId: 3, typeName: "Live",     kind: "running",  action: "start", period: 3 },
  "3QT": { id: 16, name: "Three Quarter Time", code: "3QT", typeId: 3, typeName: "Live",     kind: "interval", action: "end",   period: 3 },
  Q4:    { id: 17, name: "Quarter 4",          code: "Q4",  typeId: 3, typeName: "Live",     kind: "running",  action: "start", period: 4 },
  FT:    { id: 30, name: "Full Time",          code: "FT",  typeId: 4, typeName: "Complete", kind: "final",    action: "end",   period: 4 },
};

export const STATE_ORDER = ["TEAMC", "Q1", "QT", "Q2", "HT", "Q3", "3QT", "Q4", "FT"];

// A fresh session wrapping a base match fetched from SDP.
export function newSession(base) {
  return {
    base,
    state: null,
    periods: [], // { period, utcPeriodStart, startMs, utcPeriodEnd?, periodSecs? }
    running: null, // { period, startMs }
    completedSecs: 0,
    matchStartMs: null,
    updatedAt: new Date().toISOString(),
  };
}

function endRunning(session, now) {
  const r = session.running;
  if (!r) return;
  const secs = Math.max(0, Math.floor((now - r.startMs) / 1000));
  const entry = session.periods.find((p) => p.period === r.period && !p.utcPeriodEnd);
  if (entry) {
    entry.utcPeriodEnd = iso(now);
    entry.periodSecs = secs;
  }
  session.completedSecs += secs;
  session.running = null;
}

// Apply a state transition (button click). Returns a new session.
export function advance(session, stateCode, now = Date.now()) {
  const def = STATE_DEFS[stateCode];
  if (!def) throw new Error(`Unknown state: ${stateCode}`);
  const s = clone(session);

  if (def.action === "reset") {
    s.periods = [];
    s.running = null;
    s.completedSecs = 0;
    s.matchStartMs = null;
  } else if (def.action === "start") {
    if (s.running) endRunning(s, now); // safety: close an open period if one was skipped
    if (def.period === 1 && s.matchStartMs == null) s.matchStartMs = now;
    s.periods.push({ period: def.period, utcPeriodStart: iso(now), startMs: now });
    s.running = { period: def.period, startMs: now };
  } else if (def.action === "end") {
    endRunning(s, now);
  }

  s.state = stateCode;
  s.updatedAt = iso(now);
  return s;
}

// Build the full match JSON the endpoint serves, ticking the live clock.
export function reconstruct(session, now = Date.now()) {
  const blob = clone(session.base);
  if (!session.state) return blob; // fetched but no state chosen yet → raw SDP data

  const def = STATE_DEFS[session.state];
  const liveSecs = session.running ? Math.max(0, Math.floor((now - session.running.startMs) / 1000)) : 0;

  // periods (strip internal startMs; tick the running period)
  const periods = session.periods.map((p) => {
    const isRun = session.running && session.running.period === p.period && !p.utcPeriodEnd;
    const entry = { period: p.period, utcPeriodStart: p.utcPeriodStart };
    if (p.utcPeriodEnd) entry.utcPeriodEnd = p.utcPeriodEnd;
    entry.periodSecs = isRun ? liveSecs : (p.periodSecs ?? 0);
    return entry;
  });

  const periodSecsOf = (period) => periods.find((p) => p.period === period)?.periodSecs ?? 0;

  let status;
  let time;

  if (def.kind === "upcoming") {
    status = { id: def.id, name: def.name, code: def.code, typeId: def.typeId, typeName: def.typeName };
    blob.periods = [];
    blob.status = status;
    blob.time = {};
    blob.lastModified = { ...(blob.lastModified || {}), statisticUpdate: iso(now) };
    return blob;
  }

  if (def.kind === "running") {
    status = {
      period: def.period,
      periodSecs: liveSecs,
      periodDisplay: `${def.code} ${mmss(liveSecs)}`,
      id: def.id, name: def.name, code: def.code, typeId: def.typeId, typeName: def.typeName,
    };
  } else if (def.kind === "interval") {
    const secs = periodSecsOf(def.period);
    status = {
      period: def.period,
      periodSecs: secs,
      periodDisplay: def.name,
      remainingSecs: 0,
      remainingDisplay: def.name,
      remainingTime: "00:00",
      id: def.id, name: def.name, code: def.code, typeId: def.typeId, typeName: def.typeName,
    };
  } else if (def.kind === "final") {
    status = {
      period: def.period,
      periodSecs: periodSecsOf(def.period),
      periodDisplay: def.name,
      id: def.id, name: def.name, code: def.code, typeId: def.typeId, typeName: def.typeName,
    };
  }

  const totalSecs = session.completedSecs + liveSecs;
  time = {};
  if (session.matchStartMs != null) time.utcMatchStartActual = iso(session.matchStartMs);
  time.periodSecs = totalSecs;
  time.duration = mss(totalSecs);

  blob.status = status;
  blob.periods = periods;
  blob.time = time;
  blob.lastModified = { ...(blob.lastModified || {}), statisticUpdate: iso(now) };
  return blob;
}
