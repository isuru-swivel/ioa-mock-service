"use client";

import { useEffect, useMemo, useState } from "react";
import { STATES } from "@/lib/states";
import { fetchMatch, advance, clearState } from "@/lib/api-client";
import { Card, EmptyState, Endpoint, Icon, JsonView, PageIntro, Spinner, usePersistentState, useToast } from "./ui";

const LIVE = new Set(["Q1", "Q2", "Q3", "Q4"]);

function StateBadge({ code }) {
  if (LIVE.has(code)) return <span className="badge badge-live"><span className="pulse" />Live</span>;
  if (code === "TEAMC") return <span className="badge">Pre-match</span>;
  if (code === "FT") return <span className="badge badge-accent">Final</span>;
  return <span className="badge badge-frozen">Break</span>;
}

export default function MatchPanel() {
  const [matchId, setMatchId] = usePersistentState("match.matchId", "183470114");
  const [token, setToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [summary, setSummary] = useState(null);
  const [served, setServed] = useState(null); // { state, blob } snapshot from the last click
  const [busy, setBusy] = useState(null); // state code being activated
  const [origin, setOrigin] = useState("");
  const toast = useToast();

  useEffect(() => setOrigin(window.location.origin), []);
  const url = `${origin || "http://localhost:4000"}/match/${matchId || "{matchId}"}`;

  const onFetch = async () => {
    if (!matchId.trim()) return toast.err("Enter a Match ID.");
    if (!token.trim()) return toast.err("Enter an SDP auth token.");
    setFetching(true);
    try {
      const res = await fetchMatch({ matchId: matchId.trim(), token: token.trim() });
      setSummary(res.summary);
      setServed(null);
      setLoaded(true);
      toast.ok(`Loaded ${res.summary?.name || res.matchId}. Start with Confirm.`);
    } catch (e) {
      setLoaded(false);
      toast.err(`SDP fetch failed: ${e.message}`);
    } finally {
      setFetching(false);
    }
  };

  const onActivate = async (state) => {
    setBusy(state.code);
    try {
      const res = await advance({ matchId: matchId.trim(), state: state.code });
      setServed({ state: state.code, blob: res.blob, at: new Date() });
      toast.ok(`Now serving ${state.code}.`);
    } catch (e) {
      toast.err(`${state.code}: ${e.message}`);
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
      toast.ok(`Cleared match ${matchId}. The endpoint now returns 404.`);
    } catch (e) {
      toast.err(e.message);
    }
  };

  const activeIdx = STATES.findIndex((s) => s.code === served?.state);
  const next = STATES[activeIdx + 1];
  const blob = served?.blob ?? null;
  const status = blob?.status;
  const json = useMemo(() => (blob ? JSON.stringify(blob, null, 2) : ""), [blob]);

  return (
    <>
      <PageIntro title="Match feed simulator" aside={<Endpoint label="Point the app under test here" url={url} />}>
        Fetch a match from SDP, then step its <code>status</code> and <code>periods</code> through each AFL state.
      </PageIntro>

      <Card step="1" title="Load match" subtitle="Pull the base match from SDP. The token is only used for this request.">
        <form className="form-row" onSubmit={(e) => { e.preventDefault(); onFetch(); }}>
          <div className="field w-sm">
            <label htmlFor="m-id">Match ID</label>
            <input id="m-id" className="mono" value={matchId} onChange={(e) => setMatchId(e.target.value)} placeholder="183470114" />
          </div>
          <div className="field grow">
            <label htmlFor="m-token">SDP auth token (Bearer)</label>
            <div className="input-wrap">
              <input
                id="m-token"
                className="mono"
                type={showToken ? "text" : "password"}
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste access_token"
                autoComplete="off"
              />
              <button type="button" className="input-icon" onClick={() => setShowToken((v) => !v)} aria-label={showToken ? "Hide token" : "Show token"}>
                <Icon name={showToken ? "eyeOff" : "eye"} />
              </button>
            </div>
          </div>
          <button type="submit" className="btn btn-primary" disabled={fetching}>
            {fetching ? <Spinner /> : <Icon name={loaded ? "refresh" : "download"} />}
            {fetching ? "Fetching…" : loaded ? "Re-fetch" : "Fetch match"}
          </button>
          {loaded && (
            <button type="button" className="btn btn-danger" onClick={onReset}>
              <Icon name="trash" />
              Reset
            </button>
          )}
        </form>

        {summary && (
          <div className="summary">
            <span className="summary-icon"><Icon name="check" /></span>
            <b>{summary.name}</b>
            <span className="pill">ID {summary.id}</span>
            {summary.venue && <span className="pill">{summary.venue}</span>}
            {summary.status?.code && <span className="pill">SDP status: {summary.status.code}</span>}
          </div>
        )}
      </Card>

      <div className="grid-2">
        <Card
          step="2"
          title="Drive match state"
          subtitle="Each state is generated from the fetched match and stored in Redis. Live quarters tick on every request."
        >
          <div className="progress-head">
            <span>{activeIdx >= 0 ? <>State <b>{activeIdx + 1}</b> of {STATES.length}</> : "No state served yet"}</span>
            {activeIdx >= 0 && <span className="muted">{STATES[activeIdx].hint.split(" — ")[0]}</span>}
          </div>
          <div className="progress" aria-hidden="true">
            <span style={{ width: `${((activeIdx + 1) / STATES.length) * 100}%` }} />
          </div>

          <div className="stepper">
            {STATES.map((s, i) => {
              const tone = i === activeIdx ? "active" : i < activeIdx ? "done" : "";
              return (
                <button
                  key={s.code}
                  type="button"
                  className={`state-btn ${tone}`}
                  onClick={() => onActivate(s)}
                  disabled={!loaded || busy !== null}
                  title={s.hint}
                  aria-pressed={i === activeIdx}
                >
                  <span className="state-num">
                    {busy === s.code ? <Spinner /> : tone === "done" ? <Icon name="check" size={12} /> : i + 1}
                  </span>
                  <span className="state-label">{s.label}</span>
                </button>
              );
            })}
          </div>

          <div className="callout">
            <Icon name="info" />
            {!loaded ? (
              <span>Load a match in step 1 to enable these states.</span>
            ) : activeIdx >= 0 ? (
              <span><b>{STATES[activeIdx].code}</b> — {STATES[activeIdx].hint}</span>
            ) : (
              <span>Start with <b>Confirm</b>, then move through the quarters in order.</span>
            )}
          </div>

          {loaded && next && (
            <div className="next-row">
              <button type="button" className="btn btn-primary" onClick={() => onActivate(next)} disabled={busy !== null}>
                Next: {next.label}
                <Icon name="chevronRight" />
              </button>
            </div>
          )}
        </Card>

        <Card
          className="sticky"
          title="Served snapshot"
          subtitle="Captured at activation — the live endpoint keeps ticking."
          actions={served && <StateBadge code={served.state} />}
        >
          {!blob ? (
            <EmptyState icon="activity" title="No state activated yet">
              Pick a state to see the JSON the endpoint serves.
            </EmptyState>
          ) : (
            <>
              <div className="readout">
                <div className="readout-code">{status?.code}</div>
                <div>
                  <div className="readout-name">{status?.name}</div>
                  <div className="muted">{status?.typeName}</div>
                </div>
                <span className="readout-time" title="Activated at">
                  <Icon name="clock" size={13} />
                  {served.at.toLocaleTimeString()}
                </span>
              </div>
              <JsonView text={json} filename={`match-${matchId.trim()}-${served.state}.json`} />
            </>
          )}
        </Card>
      </div>
    </>
  );
}
