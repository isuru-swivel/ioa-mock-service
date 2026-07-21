// UI labels for the state buttons. The server generates each state's JSON
// (see lib/logic.js STATE_DEFS) — these are just display strings.
export const STATES = [
  { code: "TEAMC", label: "Confirm", hint: "Confirmed Teams — pre-match, empty periods" },
  { code: "Q1", label: "Q1", hint: "Quarter 1 — live, ticks up" },
  { code: "QT", label: "QT", hint: "Quarter Time — frozen at 00:00" },
  { code: "Q2", label: "Q2", hint: "Quarter 2 — live, ticks up" },
  { code: "HT", label: "HT", hint: "Half Time — frozen at 00:00" },
  { code: "Q3", label: "Q3", hint: "Quarter 3 — live, ticks up" },
  { code: "3QT", label: "3QT", hint: "Three Quarter Time — frozen (inferred id 16)" },
  { code: "Q4", label: "Q4", hint: "Quarter 4 — live, ticks up (inferred id 17)" },
  { code: "FT", label: "FT", hint: "Full Time — complete (inferred id 30)" },
];
