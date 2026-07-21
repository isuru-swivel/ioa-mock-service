// Pure transaction merge — no Redis, so it's unit-testable.
//
// The app assigns transactionId itself and POSTs only the transactions for the
// current action (a delta). getSquadTransactions returns the accumulated set.
// So the store UPSERTS by transactionId: existing entries with a matching id are
// replaced in place, new ids are appended. (Replacing the whole array would wipe
// prior interchanges on every move — see utils/generate-payload.ts in the app.)
export function mergeTransactions(existing, incoming) {
  const byId = new Map();
  for (const t of existing) byId.set(t.transactionId, t);
  for (const t of incoming) byId.set(t.transactionId, t); // upsert: last write wins
  return Array.from(byId.values());
}
