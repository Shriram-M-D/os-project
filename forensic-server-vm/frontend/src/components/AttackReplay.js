import React, { useState, useEffect } from "react";
import "./AttackReplay.css";
import { Line } from "react-chartjs-2";

function AttackReplay({ incidents, timeline }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [maxTime, setMaxTime] = useState(100);

  useEffect(() => {
    if (!incidents || incidents.length === 0) return;

    // Calculate time range
    const times = incidents
      .filter((i) => i.detection_time)
      .map((i) => new Date(i.detection_time).getTime());

    if (times.length === 0) return;

    const minTime = Math.min(...times);
    const maxTimeValue = Math.max(...times);
    setMaxTime(maxTimeValue - minTime);
  }, [incidents]);

  useEffect(() => {
    if (!isPlaying) return;

    const interval = setInterval(() => {
      setCurrentTime((prev) => {
        const next = prev + 100 * playbackSpeed;
        if (next >= maxTime) {
          setIsPlaying(false);
          return maxTime;
        }
        return next;
      });
    }, 100);

    return () => clearInterval(interval);
  }, [isPlaying, playbackSpeed, maxTime]);

  if (!incidents || incidents.length === 0) {
    return (
      <div className="replay-empty">
        <h2>No Attack Data Available</h2>
        <p>Waiting for security incidents to replay...</p>
      </div>
    );
  }

  const times = incidents
    .filter((i) => i.detection_time)
    .map((i) => new Date(i.detection_time).getTime());

  if (times.length === 0) {
    return <div className="replay-empty">No timeline data for replay</div>;
  }

  const minTime = Math.min(...times);
  const currentAbsoluteTime = minTime + currentTime;

  // Filter incidents up to current time
  const visibleIncidents = incidents.filter((i) => {
    if (!i.detection_time) return false;
    return new Date(i.detection_time).getTime() <= currentAbsoluteTime;
  });

  // Prepare chart data
  const chartData = {
    labels: visibleIncidents.map((i) =>
      new Date(i.detection_time).toLocaleTimeString()
    ),
    datasets: [
      {
        label: "Attack Events",
        data: visibleIncidents.map((_, index) => index + 1),
        borderColor: "#00d4ff",
        backgroundColor: "rgba(0, 212, 255, 0.2)",
        fill: true,
        tension: 0.4,
        pointRadius: 6,
        pointBackgroundColor: visibleIncidents.map((i) => {
          if (i.severity === "critical") return "#ff6b6b";
          if (i.severity === "high") return "#ffa500";
          if (i.severity === "medium") return "#00d4ff";
          return "#43e97b";
        }),
        pointBorderColor: "#fff",
        pointBorderWidth: 2,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: "rgba(0, 0, 0, 0.8)",
        titleColor: "#00d4ff",
        bodyColor: "#e0e0e0",
        borderColor: "#00d4ff",
        borderWidth: 1,
        padding: 12,
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: { color: "#b0b0b0", font: { size: 11 } },
        grid: { color: "rgba(255, 255, 255, 0.05)" },
        title: {
          display: true,
          text: "Cumulative Attacks",
          color: "#00d4ff",
          font: { size: 12 },
        },
      },
      x: {
        ticks: { color: "#b0b0b0", font: { size: 10 }, maxRotation: 45 },
        grid: { color: "rgba(255, 255, 255, 0.05)" },
      },
    },
  };

  const progressPercent = (currentTime / maxTime) * 100;
  const currentDate = new Date(currentAbsoluteTime);

  return (
    <div className="attack-replay">
      <div className="replay-header">
        <h2>🎬 Attack Replay Mode</h2>
        <p>Visualize attack progression in real-time</p>
      </div>

      {/* Timeline Chart */}
      <div className="replay-chart">
        <Line data={chartData} options={chartOptions} />
      </div>

      {/* Controls */}
      <div className="replay-controls">
        <div className="control-buttons">
          <button
            className="control-btn play-btn"
            onClick={() => setIsPlaying(!isPlaying)}
          >
            {isPlaying ? "⏸️ Pause" : "▶️ Play"}
          </button>

          <button
            className="control-btn"
            onClick={() => {
              setCurrentTime(0);
              setIsPlaying(false);
            }}
          >
            ⏮️ Reset
          </button>

          <div className="speed-control">
            <label>Speed:</label>
            <select
              value={playbackSpeed}
              onChange={(e) => setPlaybackSpeed(Number(e.target.value))}
              className="speed-select"
            >
              <option value={0.5}>0.5x</option>
              <option value={1}>1x</option>
              <option value={2}>2x</option>
              <option value={5}>5x</option>
            </select>
          </div>
        </div>

        {/* Time Slider */}
        <div className="time-slider-container">
          <div className="time-display">{currentDate.toLocaleTimeString()}</div>

          <input
            type="range"
            min="0"
            max={maxTime}
            value={currentTime}
            onChange={(e) => {
              setCurrentTime(Number(e.target.value));
              setIsPlaying(false);
            }}
            className="time-slider"
          />

          <div className="time-progress">{Math.round(progressPercent)}%</div>
        </div>
      </div>

      {/* Event Feed */}
      <div className="replay-events">
        <h3>📡 Event Feed ({visibleIncidents.length} events)</h3>
        <div className="event-list">
          {visibleIncidents
            .slice(-10)
            .reverse()
            .map((incident, index) => (
              <div
                key={incident.id}
                className={`event-item severity-${incident.severity}`}
                style={{ animationDelay: `${index * 0.05}s` }}
              >
                <div className="event-time">
                  {new Date(incident.detection_time).toLocaleTimeString()}
                </div>
                <div className="event-details">
                  <strong>PID {incident.pid}</strong> on{" "}
                  <em>{incident.host}</em>
                  <br />
                  <span className="event-type">{incident.attack_type}</span>
                  <span
                    className={`event-severity severity-${incident.severity}`}
                  >
                    {incident.severity?.toUpperCase()}
                  </span>
                </div>
                <div className="event-score">Score: {incident.score}</div>
              </div>
            ))}
        </div>
      </div>

      {/* Statistics */}
      <div className="replay-stats">
        <div className="stat-card">
          <div className="stat-value">{visibleIncidents.length}</div>
          <div className="stat-label">Events Replayed</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">
            {visibleIncidents.filter((i) => i.severity === "critical").length}
          </div>
          <div className="stat-label">Critical Incidents</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">
            {visibleIncidents.filter((i) => i.isolation_success === 1).length}
          </div>
          <div className="stat-label">Successful Isolations</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">
            {new Set(visibleIncidents.map((i) => i.host)).size}
          </div>
          <div className="stat-label">Affected Hosts</div>
        </div>
      </div>
    </div>
  );
}

export default AttackReplay;
