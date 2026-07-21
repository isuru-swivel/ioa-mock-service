"use client";

import { useEffect, useState } from "react";
import { STATES } from "@/lib/states";
import { fetchMatch, advance, clearState } from "@/lib/api-client";

export default function MatchPanel() {
  const [matchId, setMatchId] = useState("183470114");
  const [token, setToken] = useState("");
  const [fetching, setFetching] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [summary, setSummary] = useState(null);
  const [served, setServed] = useState(null); // { state, blob } snapshot from the last click
  const [message, setMessage] = useState(null); // { kind: "ok"|"err", text }
  const [busy, setBusy] = useState(null); // state code being activated
  const [origin, setOrigin] = useState("");

  useEffect(() => setOrigin(window.location.origin), []);
  const url = `${origin || "http://localhost:4000"}/match/${matchId || "{matchId}"}`;

  const onFetch = async () => {
    if (!matchId.trim()) return setMessage({ kind: "err", text: "Enter a Match ID." });
    if (!token.trim()) return setMessage({ kind: "err", text: "Enter an auth token." });
    setFetching(true);
    setMessage(null);
    try {
      const res = await fetchMatch({ matchId: matchId.trim(), token: token.trim() });
      setSummary(res.summary);
      setServed(null);
      setLoaded(true);
      setMessage({ kind: "ok", text: `Loaded ${res.summary?.name || res.matchId} from SDP. Now click Confirm → Q1 → …` });
    } catch (e) {
      setLoaded(false);
      setMessage({ kind: "err", text: `SDP fetch failed: ${e.message}` });
    } finally {
      setFetching(false);
    }
  };

  const onActivate = async (state) => {
    setBusy(state.code);
    try {
      const res = await advance({ matchId: matchId.trim(), state: state.code });
      setServed({ state: state.code, blob: res.blob });
      setMessage({ kind: "ok", text: `Now serving ${state.code}.` });
    } catch (e) {
      setMessage({ kind: "err", text: `${state.code}: ${e.message}` });
    } finally {
      setBusy(null);
    }
  };

  const onReset = async () => {
    try {
      await clearState(matchId.trim());
      setLoaded(false);
      setSummary(null);
      setServed(null);
      setMessage({ kind: "ok", text: `Cleared match ${matchId}. Endpoint returns 404. Fetch again to start over.` });
    } catch (e) {
      setMessage({ kind: "err", text: e.message });
    }
  };

  const activeCode = served?.state ?? null;
  const blob = served?.blob ?? null;
  const status = blob?.status;

  return (
    <>
      <div className="panel-head">
        <p className="sub">Fetch a match from SDP, then drive its <code>status</code> / <code>periods</code> through the AFL states.</p>
        <div className="endpoint">
          <label>Endpoint (point the app-under-test here)</label>
          <div className="urlrow">
            <code className="url">{url}</code>
            <button className="ghost" onClick={() => navigator.clipboard?.writeText(url)} title="Copy">Copy</button>
          </div>
        </div>
      </div>

      <section className="fetchbar">
        <div className="field">
          <label>Match ID</label>
          <input value={matchId} onChange={(e) => setMatchId(e.target.value)} placeholder="183470114" />
        </div>
        <div className="field grow">
          <label>SDP auth token (Bearer)</label>
          <input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="paste access_token" />
        </div>
        <button className="primary" onClick={onFetch} disabled={fetching}>
          {fetching ? "Fetching…" : loaded ? "Re-fetch" : "Fetch match"}
        </button>
        {loaded && <button className="danger" onClick={onReset}>Reset</button>}
      </section>

      {summary && (
        <div className="summary">
          <b>{summary.name}</b>
          <span>ID {summary.id}</span>
          {summary.venue && <span>{summary.venue}</span>}
          {summary.status?.code && <span>SDP was: {summary.status.code}</span>}
        </div>
      )}

      {message && (
        <div className={`toast ${message.kind}`} onClick={() => setMessage(null)}>{message.text}</div>
      )}

      <div className="layout">
        <section className="controls">
          <h2>States</h2>
          <p className="note">
            Each button generates that state from the fetched base and stores it in Redis. The endpoint serves it (live quarters tick on each request).
          </p>
          <div className="statebtns">
            {STATES.map((s, i) => {
              const isActive = activeCode === s.code;
              return (
                <button
                  key={s.code}
                  className={`activate ${isActive ? "on" : ""}`}
                  onClick={() => onActivate(s)}
                  disabled={!loaded || busy === s.code}
                  title={s.hint}
                >
                  <span className="step">{i + 1}</span>
                  {busy === s.code ? "…" : s.label}
                </button>
              );
            })}
          </div>
          {!loaded && <p className="muted">Fetch a match first to enable these.</p>}
          {activeCode && <p className="hintline">{STATES.find((s) => s.code === activeCode)?.hint}</p>}
        </section>

        <section className="preview">
          <h2>Last activated state</h2>
          {!blob && <p className="muted">No state activated yet.</p>}
          {blob && (
            <>
              <div className="readout">
                <div className="statelabel"><b>{status?.code}</b> · {status?.name}</div>
                <div className="meta"><span>{status?.typeName}</span></div>
              </div>
              <p className="muted small">Snapshot at activation. The live endpoint keeps ticking on each request — no live timer shown here by design.</p>
              <pre className="json">{JSON.stringify(blob, null, 2)}</pre>
            </>
          )}
        </section>
      </div>
    </>
  );
}
