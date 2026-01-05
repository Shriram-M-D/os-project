import React, { useState, useEffect } from "react";
import "./App.css";
import Dashboard from "./components/Dashboard";
import AttackReplay from "./components/AttackReplay";
import { fetchSummary, fetchIncidents, fetchTimeline } from "./services/api";

function App() {
  const [view, setView] = useState("dashboard"); // 'dashboard' or 'replay'
  const [summary, setSummary] = useState(null);
  const [incidents, setIncidents] = useState([]);
  const [timeline, setTimeline] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState(new Date());

  const loadData = async () => {
    try {
      const [summaryData, incidentsData, timelineData] = await Promise.all([
        fetchSummary(),
        fetchIncidents(1000),
        fetchTimeline(),
      ]);

      setSummary(summaryData);
      setIncidents(incidentsData);
      setTimeline(timelineData);
      setLastUpdate(new Date());
    } catch (error) {
      console.error("Error loading data:", error);
    } finally {
      setLoading(false);
    }
  };

  const clearAllData = async () => {
    if (
      !window.confirm(
        "⚠️ Clear all incidents and events? This cannot be undone!"
      )
    ) {
      return;
    }

    try {
      const response = await fetch("http://localhost:3000/api/clear", {
        method: "POST",
      });
      const result = await response.json();

      if (result.ok) {
        alert("✅ All data cleared successfully!");
        loadData(); // Reload to show empty state
      } else {
        alert("❌ Failed to clear data: " + result.error);
      }
    } catch (error) {
      console.error("Error clearing data:", error);
      alert("❌ Error clearing data: " + error.message);
    }
  };

  useEffect(() => {
    loadData();

    // Auto-refresh every 5 seconds
    const interval = setInterval(loadData, 5000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <div className="app-loading">
        <div className="spinner"></div>
        <p>Loading Forensic Dashboard...</p>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-left">
          <h1>🔒 Memory Attack Forensic Analysis Dashboard</h1>
          <p className="subtitle">
            Real-time Security Incident Monitoring & Analysis
          </p>
        </div>
        <div className="header-right">
          <div className="view-switcher">
            <button
              className={view === "dashboard" ? "active" : ""}
              onClick={() => setView("dashboard")}
            >
              📊 Dashboard
            </button>
            <button
              className={view === "replay" ? "active" : ""}
              onClick={() => setView("replay")}
            >
              ▶️ Attack Replay
            </button>
            <button
              className="clear-button"
              onClick={clearAllData}
              title="Clear all incidents and events"
            >
              🗑️ Clear Data
            </button>
          </div>
          <div className="last-update">
            Last Update: {lastUpdate.toLocaleTimeString()}
          </div>
        </div>
      </header>

      <main className="app-main">
        {view === "dashboard" ? (
          <Dashboard
            summary={summary}
            incidents={incidents}
            timeline={timeline}
            onRefresh={loadData}
          />
        ) : (
          <AttackReplay incidents={incidents} timeline={timeline} />
        )}
      </main>
    </div>
  );
}

export default App;
