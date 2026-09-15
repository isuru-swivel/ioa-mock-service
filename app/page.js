"use client";

import { useEffect, useState } from "react";
import MatchPanel from "./match-panel";
import TxnPanel from "./txn-panel";
import SwapPanel from "./swap-panel";
import { Icon, ToastProvider } from "./ui";

const TABS = [
  { id: "match", label: "Match feed", icon: "activity" },
  { id: "txn", label: "Transactions", icon: "list" },
  { id: "swap", label: "Squad swap", icon: "swap" },
];

export default function Page() {
  const [tab, setTab] = useState("match");
  useEffect(() => {
    let saved = window.location.hash.slice(1);
    try {
      if (!TABS.some((t) => t.id === saved)) saved = localStorage.getItem("tab");
    } catch {}
    if (TABS.some((t) => t.id === saved)) setTab(saved);
  }, []);

  const selectTab = (id) => {
    setTab(id);
    history.replaceState(null, "", `#${id}`);
    try { localStorage.setItem("tab", id); } catch {}
  };

  return (
    <ToastProvider>
      <header className="app-header">
        <div className="header-inner">
          <div className="brand">
            <span className="brand-mark"><Icon name="activity" size={20} /></span>
            <div className="brand-text">
              <h1>AFL Match Day Toolkit</h1>
              <p>Feed simulator · transaction harness · squad editor</p>
            </div>
          </div>

          <nav className="tabs" role="tablist" aria-label="Tools">
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                className={`tab ${tab === t.id ? "active" : ""}`}
                onClick={() => selectTab(t.id)}
              >
                <Icon name={t.icon} size={15} />
                {t.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      {/* All panels stay mounted so each tab keeps its own state when you switch. */}
      <main className="main">
        <div hidden={tab !== "match"}><MatchPanel /></div>
        <div hidden={tab !== "txn"}><TxnPanel /></div>
        <div hidden={tab !== "swap"}><SwapPanel /></div>
      </main>
    </ToastProvider>
  );
}
