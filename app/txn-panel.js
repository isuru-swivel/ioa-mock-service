"use client";

import { useEffect, useMemo, useState } from "react";
import { getTxns, seedTxns, clearTxns } from "@/lib/api-client";
import { Card, EmptyState, Endpoint, Icon, JsonView, PageIntro, Spinner, StatusLine, usePersistentState, useToast } from "./ui";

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

const fmtClock = (s) => (typeof s === "number" ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "—");

const FLAGS = [
  ["isStartingBench", "Starting bench", ""],
  ["isInjury", "Injury", "flag-warn"],
  ["isRevoke", "Revoked", "flag-warn"],
  ["isBreach", "Breach", "flag-bad"],
  ["isReturned", "Returned", ""],
];

function TxnTable({ rows }) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr><th>Txn</th><th>Player</th><th>Period</th><th>Time</th><th>Move</th><th>Flags</th></tr>
        </thead>
        <tbody>
          {rows.map((t, i) => (
            <tr key={t.transactionId ?? i}>
              <td className="num">{t.transactionId ?? "—"}</td>
              <td className="num">{t.playerId ?? "—"}</td>
              <td>{t.period != null ? `Q${t.period}` : "—"}</td>
              <td className="num">{fmtClock(t.periodSeconds)}</td>
              <td>{t.moveType ?? "—"}</td>
              <td>
                <div className="flags">
                  {FLAGS.filter(([k]) => t[k]).map(([k, label, cls]) => <span key={k} className={`flag ${cls}`}>{label}</span>)}
                  {t.doesCount === false && <span className="flag">Not counted</span>}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function TxnPanel() {
  const [matchId, setMatchId] = usePersistentState("txn.matchId", "183470114");
  const [squadId, setSquadId] = usePersistentState("txn.squadId", "40");
  const [text, setText] = usePersistentState("txn.seed", TEMPLATE);
  const [view, setView] = useState("table"); // "table" | "json"
  const [stored, setStored] = useState(null); // { count, transactions }
  const [loading, setLoading] = useState(null); // "load" | "seed" | "clear"
  const [origin, setOrigin] = useState("");
  const toast = useToast();

  useEffect(() => setOrigin(window.location.origin), []);
  const iccBase = `${origin || "http://localhost:4000"}/api/icc`;
  const m = matchId.trim();
  const s = squadId.trim();

  const parsed = useMemo(() => {
    if (!text.trim()) return { error: "Paste a JSON array to seed." };
    try {
      const value = JSON.parse(text);
      return Array.isArray(value) ? { value } : { error: "Body must be a JSON array." };
    } catch (e) {
      return { error: `Invalid JSON — ${e.message}` };
    }
  }, [text]);

  const run = async (kind, fn) => {
    if (!m || !s) return toast.err("Enter both a Match ID and a Squad ID.");
    setLoading(kind);
    try {
      await fn();
    } catch (e) {
      toast.err(e.message);
    } finally {
      setLoading(null);
    }
  };

  const refresh = async () => {
    const res = await getTxns(m, s);
    setStored({ count: res.count, transactions: res.transactions });
    return res;
  };

  const onLoad = () =>
    run("load", async () => {
      const res = await refresh();
      toast.ok(`Loaded ${res.count} transaction(s) for match ${m} / squad ${s}.`);
    });

  const onSeed = () =>
    run("seed", async () => {
      const res = await seedTxns(m, s, parsed.value);
      await refresh();
      toast.ok(`Seeded ${res.count} transaction(s) — replaced the stored set.`);
    });

  const onClear = () => {
    if (!window.confirm(`Delete all stored transactions for match ${m} / squad ${s}?`)) return;
    run("clear", async () => {
      await clearTxns(m, s);
      setStored({ count: 0, transactions: [] });
      toast.ok(`Cleared transactions for match ${m} / squad ${s}.`);
    });
  };

  const onFormat = () => {
    if (parsed.value) setText(JSON.stringify(parsed.value, null, 2));
    else toast.err(parsed.error);
  };

  const storedJson = useMemo(() => (stored?.count ? JSON.stringify(stored.transactions, null, 2) : ""), [stored]);

  return (
    <>
      <PageIntro title="Transaction test harness" aside={<Endpoint label="Set the app's TRANSACTION_API_URL to" url={iccBase} />}>
        A stand-in for the ICC transaction API. The app posts interchange transactions here and reads them back on reload — seed a scenario or inspect what it wrote.
      </PageIntro>

      <Card step="1" title="Target" subtitle="Choose which match and squad to work with.">
        <form className="form-row" onSubmit={(e) => { e.preventDefault(); onLoad(); }}>
          <div className="field w-sm">
            <label htmlFor="t-match">Match ID</label>
            <input id="t-match" className="mono" value={matchId} onChange={(e) => setMatchId(e.target.value)} placeholder="183470114" />
          </div>
          <div className="field w-sm">
            <label htmlFor="t-squad">Squad ID</label>
            <input id="t-squad" className="mono" value={squadId} onChange={(e) => setSquadId(e.target.value)} placeholder="40" />
          </div>
          <button type="submit" className="btn btn-primary" disabled={loading !== null}>
            {loading === "load" ? <Spinner /> : <Icon name="download" />}
            Load stored
          </button>
          <button type="button" className="btn btn-danger" onClick={onClear} disabled={loading !== null}>
            {loading === "clear" ? <Spinner /> : <Icon name="trash" />}
            Clear
          </button>
        </form>
      </Card>

      <div className="grid-2">
        <Card
          step="2"
          title="Seed transactions"
          subtitle="Paste a SquadTransaction[]. Seeding replaces the stored set; the app-facing route upserts by transactionId."
          actions={
            <>
              <button type="button" className="btn btn-sm btn-ghost" onClick={onFormat}><Icon name="braces" size={14} />Format</button>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setText(TEMPLATE)}><Icon name="refresh" size={14} />Template</button>
            </>
          }
        >
          <textarea
            className="code-input"
            spellCheck={false}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !parsed.error && loading === null) {
                e.preventDefault();
                onSeed();
              }
            }}
            aria-label="Transactions JSON"
          />
          <div className="editor-foot">
            {parsed.error ? (
              <StatusLine tone="err">{parsed.error}</StatusLine>
            ) : (
              <StatusLine tone="ok">{parsed.value.length} transaction(s) ready</StatusLine>
            )}
            <div className="foot-actions">
              <span className="kbd-hint"><kbd>Ctrl</kbd>+<kbd>Enter</kbd></span>
              <button type="button" className="btn btn-primary" onClick={onSeed} disabled={!!parsed.error || loading !== null}>
                {loading === "seed" ? <Spinner /> : <Icon name="upload" />}
                Seed (replace)
              </button>
            </div>
          </div>
          <p className="footnote">
            Served paths: <code>/api/icc/getSquadTransactions/{m || "{matchId}"}/{s || "{squadId}"}</code> · <code>/api/icc/setSquadTransactions/{m || "{matchId}"}/{s || "{squadId}"}</code>
          </p>
        </Card>

        <Card
          className="sticky"
          title="Stored transactions"
          subtitle={stored ? `Match ${m} · Squad ${s}` : "What the app will read back."}
          actions={
            stored && (
              <>
                {stored.count > 0 && (
                  <div className="seg" role="group" aria-label="View">
                    <button type="button" className={view === "table" ? "on" : ""} onClick={() => setView("table")}><Icon name="table" size={13} />Table</button>
                    <button type="button" className={view === "json" ? "on" : ""} onClick={() => setView("json")}><Icon name="braces" size={13} />JSON</button>
                  </div>
                )}
                <span className="badge badge-accent">{stored.count}</span>
                <button type="button" className="btn btn-sm btn-ghost" onClick={onLoad} disabled={loading !== null} aria-label="Refresh">
                  <Icon name="refresh" size={14} />
                </button>
              </>
            )
          }
        >
          {!stored ? (
            <EmptyState icon="download" title="Nothing loaded yet">
              Click <b>Load stored</b> to see what&apos;s saved for this match and squad.
            </EmptyState>
          ) : stored.count === 0 ? (
            <EmptyState icon="inbox" title="No transactions stored">
              Seed a scenario, or let the app post some.
            </EmptyState>
          ) : (
            view === "table" ? (
              <TxnTable rows={stored.transactions} />
            ) : (
              <JsonView text={storedJson} filename={`transactions-${m}-${s}.json`} />
            )
          )}
        </Card>
      </div>
    </>
  );
}
