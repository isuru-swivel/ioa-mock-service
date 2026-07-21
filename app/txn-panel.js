"use client";

import { useEffect, useState } from "react";
import { getTxns, seedTxns, clearTxns } from "@/lib/api-client";

const TEMPLATE = JSON.stringify(
  [
    {
      transactionId: 101,
      playerId: 12345,
      period: 1,
      periodSeconds: 320,
      utcDate: 1721557486026,
      isReturned: null,
      moveType: "BenchMove",
      substituteReason: 0,
      breachReason: null,
      isStartingBench: false,
      isInjury: false,
      isRevoke: false,
      isBreach: false,
      doesCount: true,
    },
  ],
  null,
  2
);

export default function TxnPanel() {
  const [matchId, setMatchId] = useState("183470114");
  const [squadId, setSquadId] = useState("40");
  const [text, setText] = useState(TEMPLATE);
  const [stored, setStored] = useState(null); // { count, transactions }
  const [message, setMessage] = useState(null);
  const [origin, setOrigin] = useState("");

  useEffect(() => setOrigin(window.location.origin), []);
  const iccBase = `${origin || "http://localhost:4000"}/api/icc`;

  const onLoad = async () => {
    try {
      const res = await getTxns(matchId.trim(), squadId.trim());
      setStored({ count: res.count, transactions: res.transactions });
      setMessage({ kind: "ok", text: `Loaded ${res.count} transaction(s) for match ${matchId} / squad ${squadId}.` });
    } catch (e) {
      setMessage({ kind: "err", text: e.message });
    }
  };

  const onSeed = async () => {
    let arr;
    try {
      arr = JSON.parse(text);
    } catch (e) {
      return setMessage({ kind: "err", text: `Invalid JSON — ${e.message}` });
    }
    if (!Array.isArray(arr)) return setMessage({ kind: "err", text: "Body must be a JSON array." });
    try {
      const res = await seedTxns(matchId.trim(), squadId.trim(), arr);
      setMessage({ kind: "ok", text: `Seeded ${res.count} transaction(s) (replaced stored set).` });
      onLoad();
    } catch (e) {
      setMessage({ kind: "err", text: e.message });
    }
  };

  const onClear = async () => {
    try {
      await clearTxns(matchId.trim(), squadId.trim());
      setStored({ count: 0, transactions: [] });
      setMessage({ kind: "ok", text: `Cleared transactions for match ${matchId} / squad ${squadId}.` });
    } catch (e) {
      setMessage({ kind: "err", text: e.message });
    }
  };

  return (
    <>
      <div className="panel-head">
        <p className="sub">
          Test double for the ICC transaction API. The app POSTs interchange transactions here (upserted by <code>transactionId</code>) and reads them back on reload. Seed a scenario or inspect what the app wrote.
        </p>
        <div className="endpoint">
          <label>Point the app&apos;s TRANSACTION_API_URL here</label>
          <div className="urlrow">
            <code className="url">{iccBase}</code>
            <button className="ghost" onClick={() => navigator.clipboard?.writeText(iccBase)} title="Copy">Copy</button>
          </div>
        </div>
      </div>

      <section className="fetchbar">
        <div className="field">
          <label>Match ID</label>
          <input value={matchId} onChange={(e) => setMatchId(e.target.value)} placeholder="183470114" />
        </div>
        <div className="field">
          <label>Squad ID</label>
          <input value={squadId} onChange={(e) => setSquadId(e.target.value)} placeholder="40" />
        </div>
        <button className="primary" onClick={onLoad}>Load</button>
        <button onClick={onSeed}>Seed (replace)</button>
        <button className="danger" onClick={onClear}>Clear</button>
      </section>

      {message && (
        <div className={`toast ${message.kind}`} onClick={() => setMessage(null)}>{message.text}</div>
      )}

      <div className="layout">
        <section className="controls">
          <h2>Seed transactions</h2>
          <p className="note">
            Paste a <code>SquadTransaction[]</code>. <b>Seed</b> replaces the stored set (exact scenario). The app-facing <code>setSquadTransactions</code> route upserts instead.
          </p>
          <textarea className="txn-input" spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} />
          <p className="muted small">Served paths: <code>/api/icc/getSquadTransactions/{matchId}/{squadId}</code> · <code>/api/icc/setSquadTransactions/{matchId}/{squadId}</code></p>
        </section>

        <section className="preview">
          <h2>Stored transactions {stored ? `(${stored.count})` : ""}</h2>
          {!stored && <p className="muted">Click <b>Load</b> to see what&apos;s stored.</p>}
          {stored && stored.count === 0 && <p className="muted">None stored for this match/squad.</p>}
          {stored && stored.count > 0 && (
            <pre className="json">{JSON.stringify(stored.transactions, null, 2)}</pre>
          )}
        </section>
      </div>
    </>
  );
}
