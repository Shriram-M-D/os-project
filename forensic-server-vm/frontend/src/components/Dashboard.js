import React from "react";
import "./Dashboard.css";
import SummaryCards from "./SummaryCards";
import AttackTimeline from "./charts/AttackTimeline";
import AttackHeatmap from "./charts/AttackHeatmap";
import AttackTypeDistribution from "./charts/AttackTypeDistribution";
import FrequencySeverity from "./charts/FrequencySeverity";
import IsolationResponseChart from "./charts/IsolationResponseChart";
import IncidentTable from "./IncidentTable";

function Dashboard({ summary, incidents, timeline, onRefresh }) {
  return (
    <div className="dashboard">
      {/* Summary Cards */}
      <SummaryCards summary={summary} />

      {/* Main Charts Grid */}
      <div className="charts-grid">
        {/* Attack Timeline */}
        <div className="chart-container full-width">
          <div className="chart-header">
            <h3>📈 Attack Timeline</h3>
            <p>Real-time attack detection over time</p>
          </div>
          <AttackTimeline data={timeline} />
        </div>

        {/* Attack Type Distribution */}
        <div className="chart-container">
          <div className="chart-header">
            <h3>🥧 Attack Type Distribution</h3>
            <p>Breakdown by attack category</p>
          </div>
          <AttackTypeDistribution data={summary?.attack_types || {}} />
        </div>

        {/* Frequency vs Severity */}
        <div className="chart-container">
          <div className="chart-header">
            <h3>💥 Frequency vs Severity</h3>
            <p>Attack intensity analysis</p>
          </div>
          <FrequencySeverity incidents={incidents} />
        </div>

        {/* Attack Heatmap */}
        <div className="chart-container full-width">
          <div className="chart-header">
            <h3>🔥 Sliding Window Attack Heatmap</h3>
            <p>2-second window activity analysis</p>
          </div>
          <AttackHeatmap incidents={incidents} />
        </div>

        {/* Isolation Response Timeline */}
        <div className="chart-container full-width">
          <div className="chart-header">
            <h3>⚡ Isolation Response Latency</h3>
            <p>Time to isolate malicious processes</p>
          </div>
          <IsolationResponseChart incidents={incidents} />
        </div>
      </div>

      {/* Incident Table */}
      <div className="table-container">
        <div className="chart-header">
          <h3>📋 Incident Event Log</h3>
          <p>Detailed forensic event records</p>
        </div>
        <IncidentTable incidents={incidents} />
      </div>
    </div>
  );
}

export default Dashboard;
