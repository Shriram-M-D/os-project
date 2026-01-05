import React from "react";
import "./AttackHeatmap.css";

function AttackHeatmap({ incidents }) {
  if (!incidents || incidents.length === 0) {
    return <div className="chart-empty">No heatmap data available</div>;
  }

  // Group incidents by PID and 2-second time windows
  const windowSize = 2000; // 2 seconds in ms
  const heatmapData = new Map();
  const pids = new Set();
  const timeWindows = new Set();

  incidents.forEach((incident) => {
    if (!incident.detection_time) return;

    const timestamp = new Date(incident.detection_time).getTime();
    const windowStart = Math.floor(timestamp / windowSize) * windowSize;
    const key = `${incident.pid}_${windowStart}`;

    pids.add(incident.pid);
    timeWindows.add(windowStart);

    if (!heatmapData.has(key)) {
      heatmapData.set(key, {
        pid: incident.pid,
        window: windowStart,
        count: 0,
        severity: incident.severity,
        host: incident.host,
      });
    }

    heatmapData.get(key).count += incident.event_count || 1;
  });

  const sortedPids = Array.from(pids)
    .sort((a, b) => a - b)
    .slice(0, 20); // Limit to 20 PIDs
  const sortedWindows = Array.from(timeWindows)
    .sort((a, b) => a - b)
    .slice(-30); // Last 30 windows

  // Get intensity color
  const getColor = (count, maxCount) => {
    const intensity = Math.min(count / maxCount, 1);
    if (intensity === 0) return "#1a1a2e";
    if (intensity < 0.2) return "rgba(67, 233, 123, 0.3)";
    if (intensity < 0.4) return "rgba(0, 212, 255, 0.5)";
    if (intensity < 0.6) return "rgba(255, 165, 0, 0.7)";
    if (intensity < 0.8) return "rgba(255, 107, 107, 0.8)";
    return "rgba(255, 0, 0, 1)";
  };

  const maxCount = Math.max(
    ...Array.from(heatmapData.values()).map((d) => d.count),
    1
  );

  return (
    <div className="heatmap-container">
      <div className="heatmap-wrapper">
        <div className="heatmap-y-axis">
          {sortedPids.map((pid) => (
            <div key={pid} className="heatmap-y-label">
              PID {pid}
            </div>
          ))}
        </div>

        <div className="heatmap-grid">
          {sortedPids.map((pid) => (
            <div key={pid} className="heatmap-row">
              {sortedWindows.map((window) => {
                const key = `${pid}_${window}`;
                const cell = heatmapData.get(key);
                const count = cell ? cell.count : 0;
                const color = getColor(count, maxCount);

                return (
                  <div
                    key={window}
                    className="heatmap-cell"
                    style={{ backgroundColor: color }}
                    title={`PID ${pid}\nTime: ${new Date(
                      window
                    ).toLocaleTimeString()}\nEvents: ${count}`}
                  >
                    {count > 0 && <span className="cell-count">{count}</span>}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="heatmap-x-axis">
        {sortedWindows
          .filter((_, i) => i % 5 === 0)
          .map((window) => (
            <div key={window} className="heatmap-x-label">
              {new Date(window).toLocaleTimeString()}
            </div>
          ))}
      </div>

      <div className="heatmap-legend">
        <span>Low</span>
        <div className="legend-gradient"></div>
        <span>High</span>
      </div>
    </div>
  );
}

export default AttackHeatmap;
