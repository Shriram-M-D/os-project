import React from "react";
import "./SummaryCards.css";

function SummaryCards({ summary }) {
  if (!summary) {
    return <div className="summary-loading">Loading statistics...</div>;
  }

  const cards = [
    {
      title: "Monitored VMs",
      value: summary.monitored_vms || 0,
      icon: "🖥️",
      color: "#667eea",
      subtitle: "Active virtual machines",
    },
    {
      title: "Total Attacks",
      value: summary.total_attacks || 0,
      icon: "⚠️",
      color: "#f093fb",
      subtitle: "Incidents detected",
      pulse: summary.total_attacks > 0,
    },
    {
      title: "Isolated VMs",
      value: summary.isolated_vms || 0,
      icon: "🛡️",
      color: "#4facfe",
      subtitle: "Processes quarantined",
    },
    {
      title: "Avg Response Time",
      value: summary.avg_isolation_time_ms
        ? `${summary.avg_isolation_time_ms.toFixed(2)} ms`
        : "N/A",
      icon: "⚡",
      color: "#43e97b",
      subtitle: "Detection → isolation",
    },
    {
      title: "Core Dumps",
      value: summary.total_snapshots || 0,
      icon: "💾",
      color: "#fa709a",
      subtitle: "Forensic snapshots",
    },
    {
      title: "Critical Incidents",
      value: summary.severity_distribution?.critical || 0,
      icon: "🔴",
      color: "#ff6b6b",
      subtitle: "High severity events",
      pulse: (summary.severity_distribution?.critical || 0) > 0,
    },
  ];

  return (
    <div className="summary-cards">
      {cards.map((card, index) => (
        <div
          key={index}
          className={`summary-card ${card.pulse ? "pulse" : ""}`}
          style={{ "--card-color": card.color }}
        >
          <div className="card-icon">{card.icon}</div>
          <div className="card-content">
            <h4>{card.title}</h4>
            <div className="card-value">{card.value}</div>
            <p>{card.subtitle}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export default SummaryCards;
