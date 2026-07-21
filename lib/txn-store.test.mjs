import { mergeTransactions } from "./txn-store.js";
import assert from "node:assert";

let pass = 0;
const ok = (m) => { pass++; console.log("  ok -", m); };

const tx = (id, extra = {}) => ({ transactionId: id, playerId: 1000 + id, moveType: "BenchMove", ...extra });

// empty + delta → delta
assert.deepEqual(mergeTransactions([], [tx(1), tx(2)]).map((t) => t.transactionId), [1, 2]);
ok("empty base + incoming → incoming");

// accumulate deltas (the interchange flow: each move posts only its new txns)
let s = [];
s = mergeTransactions(s, [tx(101)]);
s = mergeTransactions(s, [tx(102)]);
s = mergeTransactions(s, [tx(103)]);
assert.deepEqual(s.map((t) => t.transactionId), [101, 102, 103], "prior moves are NOT wiped");
ok("sequential deltas accumulate (not replaced)");

// upsert: same id updates in place, keeps position
const updated = mergeTransactions(
  [tx(101, { period: 1 }), tx(102, { period: 1 })],
  [tx(101, { period: 2, isRevoke: true })]
);
assert.equal(updated.length, 2, "no duplicate for id 101");
assert.deepEqual(updated.map((t) => t.transactionId), [101, 102], "order preserved");
assert.equal(updated[0].period, 2, "id 101 updated");
assert.equal(updated[0].isRevoke, true);
ok("upsert by transactionId updates in place");

// new + update in one payload
const mixed = mergeTransactions([tx(1)], [tx(1, { doesCount: true }), tx(2)]);
assert.deepEqual(mixed.map((t) => t.transactionId), [1, 2]);
assert.equal(mixed[0].doesCount, true);
ok("single payload with an update and a new record");

console.log(`\n${pass} checks passed`);
