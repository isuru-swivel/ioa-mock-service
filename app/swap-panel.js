"use client";

import { useState } from "react";
import { swapInterchange } from "@/lib/squad-swap";

export default function SwapPanel() {
  const [text, setText] = useState("");
  const [jumpers, setJumpers] = useState("");
  const [result, setResult] = useState(null); // { json, swaps, before, after }
  const [message, setMessage] = useState(null);

  let currentBench = null;
  try {
    currentBench = JSON.parse(text)?.squad?.interchange?.values?.map((p) => p?.jumperNumber).join("-") ?? null;
  } catch {}

  const onSwap = () => {
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      return setMessage({ kind: "err", text: `Invalid JSON — ${e.message}` });
    }
    try {
      const res = swapInterchange(data, jumpers);
      setResult({ json: JSON.stringify(res.data, null, 2), swaps: res.swaps, before: res.before, after: res.after });
      setMessage({
        kind: "ok",
        text: res.swaps.length ? `Swapped ${res.swaps.length} player(s).` : "Interchange already matches — nothing to swap.",
      });
    } catch (e) {
      setResult(null);
      setMessage({ kind: "err", text: e.message });
    }
  };

  const onFormat = () => {
    try {
      setText(JSON.stringify(JSON.parse(text), null, 2));
    } catch (e) {
      setMessage({ kind: "err", text: `Invalid JSON — ${e.message}` });
    }
  };

  return (
    <>
      <div className="panel-head">
        <p className="sub">
          Paste a squad JSON and enter the jumper numbers the interchange should hold. Incoming field players fill the vacated bench slots (in position order); outgoing bench players fill the vacated positions (lowest jumper number first).
        </p>
      </div>

      <section className="fetchbar">
        <div className="field grow">
          <label>Expected interchange jumpers</label>
          <div className="urlrow">
            <input value={jumpers} onChange={(e) => setJumpers(e.target.value)} placeholder="3-10-11-12-34" onKeyDown={(e) => e.key === "Enter" && onSwap()} />
            <button className="primary" onClick={onSwap}>Swap</button>
            <button className="nowrap" onClick={onFormat}>Format input</button>
          </div>
          {currentBench && <span className="muted current-bench">Current: <code>{currentBench}</code></span>}
        </div>
      </section>

      {message && (
        <div className={`toast ${message.kind}`} onClick={() => setMessage(null)}>{message.text}</div>
      )}

      <div className="layout">
        <section className="controls">
          <h2>Squad JSON</h2>
          <textarea className="txn-input tall" spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} placeholder='{"squad":{"positions":[...],"interchange":{"values":[...]}}}' />
        </section>

        <section className="preview">
          <div className="urlrow">
            <h2 style={{ flex: 1 }}>Updated JSON</h2>
            {result && <button className="ghost" onClick={() => navigator.clipboard?.writeText(result.json)}>Copy</button>}
          </div>
          {!result && <p className="muted">Click <b>Swap</b> to generate.</p>}
          {result && (
            <>
              <p className="muted small">
                Interchange <code>{result.before.join("-")}</code> → <code>{result.after.join("-")}</code>
              </p>
              {result.swaps.length > 0 && (
                <ul className="swaps">
                  {result.swaps.map((s) => (
                    <li key={s.position}>
                      <b>{s.position}</b>: #{s.toBench.jumperNumber} {s.toBench.name} → bench · #{s.toField.jumperNumber} {s.toField.name} → field
                    </li>
                  ))}
                </ul>
              )}
              <pre className="json">{result.json}</pre>
            </>
          )}
        </section>
      </div>
    </>
  );
}
