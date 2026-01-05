import React from "react";
import { Bar } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
);

function IsolationResponseChart({ incidents }) {
  if (!incidents || incidents.length === 0) {
    return <div className="chart-empty">No isolation data available</div>;
  }

  // Filter incidents with isolation latency data
  const isolatedIncidents = incidents
    .filter(
      (i) =>
        i.isolation_latency_ms !== null && i.isolation_latency_ms !== undefined
    )
    .slice(0, 20) // Show last 20
    .reverse();

  if (isolatedIncidents.length === 0) {
    return (
      <div className="chart-empty">No isolation latency data available</div>
    );
  }

  const chartData = {
    labels: isolatedIncidents.map((i) => `PID ${i.pid}`),
    datasets: [
      {
        label: "Isolation Latency (ms)",
        data: isolatedIncidents.map((i) => i.isolation_latency_ms),
        backgroundColor: isolatedIncidents.map((i) => {
          const latency = i.isolation_latency_ms;
          if (latency < 100) return "rgba(67, 233, 123, 0.7)";
          if (latency < 500) return "rgba(0, 212, 255, 0.7)";
          if (latency < 1000) return "rgba(255, 165, 0, 0.7)";
          return "rgba(255, 107, 107, 0.7)";
        }),
        borderColor: isolatedIncidents.map((i) => {
          const latency = i.isolation_latency_ms;
          if (latency < 100) return "#43e97b";
          if (latency < 500) return "#00d4ff";
          if (latency < 1000) return "#ffa500";
          return "#ff6b6b";
        }),
        borderWidth: 2,
      },
    ],
  };

  const avgLatency = (
    isolatedIncidents.reduce((sum, i) => sum + i.isolation_latency_ms, 0) /
    isolatedIncidents.length
  ).toFixed(2);

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        backgroundColor: "rgba(0, 0, 0, 0.8)",
        titleColor: "#00d4ff",
        bodyColor: "#e0e0e0",
        borderColor: "#00d4ff",
        borderWidth: 1,
        padding: 12,
        callbacks: {
          label: function (context) {
            const incident = isolatedIncidents[context.dataIndex];
            return [
              `Latency: ${context.parsed.y.toFixed(2)} ms`,
              `Host: ${incident.host}`,
              `Severity: ${incident.severity}`,
              `Success: ${incident.isolation_success ? "Yes" : "No"}`,
            ];
          },
        },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          color: "#b0b0b0",
          font: { size: 11 },
          callback: function (value) {
            return value + " ms";
          },
        },
        grid: {
          color: "rgba(255, 255, 255, 0.05)",
        },
        title: {
          display: true,
          text: "Response Time (milliseconds)",
          color: "#00d4ff",
          font: { size: 12 },
        },
      },
      x: {
        ticks: {
          color: "#b0b0b0",
          font: { size: 10 },
          maxRotation: 45,
          minRotation: 45,
        },
        grid: {
          color: "rgba(255, 255, 255, 0.05)",
        },
      },
    },
  };

  return (
    <div>
      <div style={{ marginBottom: "1rem", textAlign: "center" }}>
        <span
          style={{ color: "#00d4ff", fontSize: "1.1rem", fontWeight: "bold" }}
        >
          Average: {avgLatency} ms
        </span>
        <span
          style={{ color: "#808080", marginLeft: "1.5rem", fontSize: "0.9rem" }}
        >
          ({isolatedIncidents.length} isolations)
        </span>
      </div>
      <div style={{ height: "300px" }}>
        <Bar data={chartData} options={options} />
      </div>
    </div>
  );
}

export default IsolationResponseChart;
