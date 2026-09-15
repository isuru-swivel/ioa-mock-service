"use client";

import { useState } from "react";
import MatchPanel from "./match-panel";
import TxnPanel from "./txn-panel";
import SwapPanel from "./swap-panel";

export default function Page() {
  const [tab, setTab] = useState("match");

  return (
    <div className="page">
      <header className="topbar">
        <div>
          <h1>AFL Match Day Toolkit</h1>
          <p className="sub">Match feed simulator, transaction test harness &amp; squad JSON editor</p>
        </div>
        <nav className="tabs">
          <button className={`tab ${tab === "match" ? "active" : ""}`} onClick={() => setTab("match")}>Match</button>
          <button className={`tab ${tab === "txn" ? "active" : ""}`} onClick={() => setTab("txn")}>Transactions</button>
          <button className={`tab ${tab === "swap" ? "active" : ""}`} onClick={() => setTab("swap")}>Squad Swap</button>
        </nav>
      </header>

      {/* Both stay mounted so each tab keeps its own state when you switch. */}
      <div style={{ display: tab === "match" ? "block" : "none" }}>
        <MatchPanel />
      </div>
      <div style={{ display: tab === "txn" ? "block" : "none" }}>
        <TxnPanel />
      </div>
      <div style={{ display: tab === "swap" ? "block" : "none" }}>
        <SwapPanel />
      </div>
    </div>
  );
}
