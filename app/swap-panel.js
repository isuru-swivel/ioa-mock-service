"use client";

import { useMemo } from "react";
import { parseJumperList, swapInterchange } from "@/lib/squad-swap";
import { Card, CopyButton, EmptyState, Icon, JsonView, PageIntro, StatusLine, usePersistentState, useToast } from "./ui";

export default function SwapPanel() {
  const [text, setText] = usePersistentState("swap.squad", "");
  const [jumpers, setJumpers] = usePersistentState("swap.jumpers", "");
  const toast = useToast();

  const squad = useMemo(() => {
    if (!text.trim()) return null;
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      return { error: `Invalid JSON — ${e.message}` };
    }
    const s = data?.squad ?? data;
    if (!Array.isArray(s?.positions) || !Array.isArray(s?.interchange?.values)) {
      return { data, error: "JSON must contain squad.positions and squad.interchange.values." };
    }
    return {
      data,
      bench: s.interchange.values.map((p) => p?.jumperNumber),
      onField: s.positions.filter((p) => p?.value?.jumperNumber != null).length,
    };
  }, [text]);

  const target = useMemo(() => {
    if (!jumpers.trim()) return null;
    try {
      return { nums: parseJumperList(jumpers) };
    } catch (e) {
      return { error: e.message };
    }
  }, [jumpers]);

  const result = useMemo(() => {
    if (!squad?.bench || !target?.nums) return null;
    try {
      const res = swapInterchange(squad.data, target.nums);
      return { ...res, json: JSON.stringify(res.data, null, 2) };
    } catch (e) {
      return { error: e.message };
    }
  }, [squad, target]);

  const onFormat = () => {
    if (squad?.data) setText(JSON.stringify(squad.data, null, 2));
    else if (squad?.error) toast.err(squad.error);
  };

  const onPaste = async () => {
    try {
      setText(await navigator.clipboard.readText());
    } catch {
      toast.err("Clipboard access was blocked — paste into the editor with Ctrl+V instead.");
    }
  };

  const bench = squad?.bench;
  const wanted = target?.nums;

  return (
    <>
      <PageIntro title="Squad interchange swap">
        Paste a squad, type the jumper numbers the interchange should hold, and get the updated JSON instantly.
      </PageIntro>

      <div className="grid-2">
        <Card
          step="1"
          title="Squad JSON"
          subtitle="The full squad payload, as served by the app."
          actions={
            <>
              <button type="button" className="btn btn-sm btn-ghost" onClick={onPaste}><Icon name="clipboard" size={14} />Paste</button>
              <button type="button" className="btn btn-sm btn-ghost" onClick={onFormat} disabled={!squad?.data}><Icon name="braces" size={14} />Format</button>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setText("")} disabled={!text}><Icon name="trash" size={14} />Clear</button>
            </>
          }
        >
          <textarea
            className="code-input tall"
            spellCheck={false}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={'{\n  "squad": {\n    "positions": [ … ],\n    "interchange": { "values": [ … ] }\n  }\n}'}
            aria-label="Squad JSON"
          />
          <div className="editor-foot">
            {!squad ? (
              <StatusLine tone="muted">Paste a squad JSON to begin.</StatusLine>
            ) : squad.error ? (
              <StatusLine tone="err">{squad.error}</StatusLine>
            ) : (
              <StatusLine tone="ok">Valid squad · {squad.onField} on field · {bench.length} on interchange</StatusLine>
            )}
          </div>
        </Card>

        <div className="stack">
          <Card step="2" title="Target interchange" subtitle="Which jumper numbers should be on the bench?">
            <div className="field">
              <label htmlFor="s-jumpers">Expected jumper numbers</label>
              <input
                id="s-jumpers"
                className="input-lg"
                value={jumpers}
                onChange={(e) => setJumpers(e.target.value)}
                placeholder={bench ? bench.join("-") : "3-10-11-12-34"}
                autoComplete="off"
              />
              <span className="hint">Separate numbers with dashes, commas or spaces.</span>
            </div>

            {target?.error && (
              <div className="callout callout-err"><Icon name="alert" /><span>{target.error}</span></div>
            )}

            {(bench || wanted) && (
              <div className="chip-rows">
                {bench && (
                  <div className="chip-row">
                    <span className="chip-label">Current</span>
                    <div className="chips">
                      {bench.map((n, i) => (
                        <span key={i} className={`chip ${wanted && !wanted.includes(n) ? "chip-out" : ""}`}>{n}</span>
                      ))}
                    </div>
                  </div>
                )}
                {wanted && (
                  <div className="chip-row">
                    <span className="chip-label">Target</span>
                    <div className="chips">
                      {wanted.map((n) => (
                        <span key={n} className={`chip ${bench && !bench.includes(n) ? "chip-in" : ""}`}>{n}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
            {bench && wanted && (
              <div className="legend">
                <span><i className="l-out" />Leaving the bench</span>
                <span><i className="l-in" />Coming off the field</span>
              </div>
            )}

            <details className="details">
              <summary><Icon name="chevronRight" size={14} />How swaps are decided</summary>
              <ul>
                <li>Numbers already on the bench stay in their slots.</li>
                <li>Incoming field players fill the vacated bench slots, in position order.</li>
                <li>Outgoing bench players fill the vacated positions, lowest jumper number first.</li>
              </ul>
            </details>
          </Card>

          <Card
            step="3"
            title="Updated JSON"
            subtitle="Recalculated as you type."
            actions={
              result?.json && (
                <>
                  {result.swaps.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      onClick={() => { setText(result.json); toast.ok("Updated JSON moved into the editor — ready for the next swap."); }}
                      title="Replace the input with this result to chain another swap"
                    >
                      <Icon name="repeat" size={14} />
                      Apply to input
                    </button>
                  )}
                  <CopyButton text={result.json} label="Copy JSON" className="btn btn-sm btn-primary" />
                </>
              )
            }
          >
            {!result ? (
              <EmptyState icon="swap" title="Waiting for input">
                Add a squad JSON and the target jumper numbers to generate the result.
              </EmptyState>
            ) : result.error ? (
              <div className="callout callout-err" style={{ marginTop: 0 }}><Icon name="alert" /><span>{result.error}</span></div>
            ) : (
              <>
                {result.swaps.length === 0 ? (
                  <div className="callout callout-ok" style={{ marginTop: 0, marginBottom: 14 }}>
                    <Icon name="check" /><span>Interchange already matches — nothing to swap.</span>
                  </div>
                ) : (
                  <ul className="moves">
                    {result.swaps.map((s) => (
                      <li key={s.position} className="move">
                        <span className="pos-tag">{s.position}</span>
                        <span className="move-player on" title="Moves onto the field">
                          <Icon name="arrowUp" size={14} />
                          <span><b>#{s.toField.jumperNumber}</b> {s.toField.name}</span>
                        </span>
                        <span className="move-player off" title="Moves to the bench">
                          <Icon name="arrowDown" size={14} />
                          <span><b>#{s.toBench.jumperNumber}</b> {s.toBench.name}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                <JsonView text={result.json} filename="squad-updated.json" />
              </>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
