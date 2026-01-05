import React from "react";
import { Bubble } from "react-chartjs-2";
import {
  Chart as ChartJS,
  LinearScale,
  PointElement,
  Tooltip,
  Legend,
} from "chart.js";

ChartJS.register(LinearScale, PointElement, Tooltip, Legend);

function FrequencySeverity({ incidents }) {
  if (!incidents || incidents.length === 0) {
    return <div className="chart-empty">No incident data available</div>;
  }

  // Group incidents by PID to calculate frequency
  const pidGroups = {};
  incidents.forEach((incident) => {
    const pid = incident.pid;
    if (!pidGroups[pid]) {
      pidGroups[pid] = {
        count: 0,
        severity: incident.severity,
        score: incident.score || 0,
        host: incident.host,
        comm: incident.comm,
      };
    }
    pidGroups[pid].count++;
    pidGroups[pid].score = Math.max(pidGroups[pid].score, incident.score || 0);
  });

  const severityToNumber = {
    low: 1,
    medium: 2,
    high: 3,
    critical: 4,
  };

  const severityColors = {
    low: "rgba(67, 233, 123, 0.6)",
    medium: "rgba(0, 212, 255, 0.6)",
    high: "rgba(255, 165, 0, 0.6)",
    critical: "rgba(255, 107, 107, 0.6)",
  };

  // Create dataset by severity
  const datasetMap = {};

  Object.values(pidGroups).forEach((group) => {
    const severity = group.severity || "low";
    if (!datasetMap[severity]) {
      datasetMap[severity] = [];
    }

    datasetMap[severity].push({
      x: group.count,
      y: severityToNumber[severity],
      r: Math.min(group.score * 2, 30),
    });
  });

  const datasets = Object.keys(datasetMap).map((severity) => ({
    label: severity.toUpperCase(),
    data: datasetMap[severity],
    backgroundColor: severityColors[severity],
    borderColor: severityColors[severity].replace("0.6", "1"),
    borderWidth: 2,
  }));

  const chartData = { datasets };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: "top",
        labels: {
          color: "#e0e0e0",
          font: { size: 12 },
          usePointStyle: true,
        },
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
            return [
              `Frequency: ${context.parsed.x} incidents`,
              `Severity: ${context.dataset.label}`,
              `Score: ${Math.round(context.raw.r / 2)}`,
            ];
          },
        },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        max: 5,
        ticks: {
          color: "#b0b0b0",
          font: { size: 11 },
          callback: function (value) {
            const labels = ["", "Low", "Medium", "High", "Critical"];
            return labels[value] || "";
          },
        },
        grid: {
          color: "rgba(255, 255, 255, 0.05)",
        },
        title: {
          display: true,
          text: "Severity Level",
          color: "#00d4ff",
          font: { size: 12 },
        },
      },
      x: {
        beginAtZero: true,
        ticks: {
          color: "#b0b0b0",
          font: { size: 11 },
        },
        grid: {
          color: "rgba(255, 255, 255, 0.05)",
        },
        title: {
          display: true,
          text: "Attack Frequency (incidents)",
          color: "#00d4ff",
          font: { size: 12 },
        },
      },
    },
  };

  return (
    <div style={{ height: "300px" }}>
      <Bubble data={chartData} options={options} />
    </div>
  );
}

export default FrequencySeverity;
