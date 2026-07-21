// Browser-side helpers. All same-origin now (Next serves UI + API together).

async function jsonOrThrow(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || data.body || `HTTP ${res.status}`);
  return data;
}

// Fetch the real match from SDP (server-side) and seed a session.
export async function fetchMatch({ matchId, token }) {
  return jsonOrThrow(
    await fetch("/api/fetch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ matchId, token }),
    })
  );
}

// Advance to a state (Confirm / Q1 / QT / ...).
export async function advance({ matchId, state }) {
  return jsonOrThrow(
    await fetch("/api/advance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ matchId, state }),
    })
  );
}

export async function clearState(matchId) {
  return jsonOrThrow(await fetch(`/api/state/${matchId}`, { method: "DELETE" }));
}

// --- transactions (control plane) ---
export async function getTxns(matchId, squadId) {
  return jsonOrThrow(await fetch(`/api/txn/${matchId}/${squadId}`));
}

export async function seedTxns(matchId, squadId, transactions) {
  return jsonOrThrow(
    await fetch(`/api/txn/${matchId}/${squadId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(transactions),
    })
  );
}

export async function clearTxns(matchId, squadId) {
  return jsonOrThrow(await fetch(`/api/txn/${matchId}/${squadId}`, { method: "DELETE" }));
}
