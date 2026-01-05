import React from "react";
import { Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

function AttackTimeline({ data }) {
  if (!data || data.length === 0) {
    return <div className="chart-empty">No timeline data available</div>;
  }

  const chartData = {
    labels: data.map((d) => {
      const date = new Date(d.timestamp);
      return date.toLocaleTimeString();
    }),
    datasets: [
      {
        label: "Total Attacks",
        data: data.map((d) => d.count),
        borderColor: "#00d4ff",
        backgroundColor: "rgba(0, 212, 255, 0.1)",
        fill: true,
        tension: 0.4,
        pointRadius: 6,
        pointHoverRadius: 8,
        pointBackgroundColor: "#00d4ff",
        pointBorderColor: "#fff",
        pointBorderWidth: 2,
      },
      {
        label: "Critical",
        data: data.map((d) => d.severity?.critical || 0),
        borderColor: "#ff6b6b",
        backgroundColor: "rgba(255, 107, 107, 0.1)",
        fill: true,
        tension: 0.4,
        pointRadius: 5,
        pointBackgroundColor: "#ff6b6b",
      },
      {
        label: "High",
        data: data.map((d) => d.severity?.high || 0),
        borderColor: "#ffa500",
        backgroundColor: "rgba(255, 165, 0, 0.1)",
        fill: true,
        tension: 0.4,
        pointRadius: 4,
        pointBackgroundColor: "#ffa500",
      },
    ],
  };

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
        displayColors: true,
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          color: "#b0b0b0",
          font: { size: 11 },
        },
        grid: {
          color: "rgba(255, 255, 255, 0.05)",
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
    <div style={{ height: "350px" }}>
      <Line data={chartData} options={options} />
    </div>
  );
}

export default AttackTimeline;
