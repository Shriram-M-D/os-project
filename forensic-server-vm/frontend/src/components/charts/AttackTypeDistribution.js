import React from "react";
import { Doughnut } from "react-chartjs-2";
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from "chart.js";

ChartJS.register(ArcElement, Tooltip, Legend);

function AttackTypeDistribution({ data }) {
  if (!data || Object.keys(data).length === 0) {
    return <div className="chart-empty">No attack type data available</div>;
  }

  const chartData = {
    labels: Object.keys(data),
    datasets: [
      {
        data: Object.values(data),
        backgroundColor: [
          "rgba(255, 107, 107, 0.8)",
          "rgba(0, 212, 255, 0.8)",
          "rgba(102, 126, 234, 0.8)",
          "rgba(250, 112, 154, 0.8)",
          "rgba(67, 233, 123, 0.8)",
        ],
        borderColor: ["#ff6b6b", "#00d4ff", "#667eea", "#fa709a", "#43e97b"],
        borderWidth: 2,
        hoverOffset: 10,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: "right",
        labels: {
          color: "#e0e0e0",
          font: { size: 11 },
          padding: 15,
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
            const label = context.label || "";
            const value = context.parsed || 0;
            const total = context.dataset.data.reduce((a, b) => a + b, 0);
            const percentage = ((value / total) * 100).toFixed(1);
            return `${label}: ${value} (${percentage}%)`;
          },
        },
      },
    },
  };

  return (
    <div style={{ height: "300px" }}>
      <Doughnut data={chartData} options={options} />
    </div>
  );
}

export default AttackTypeDistribution;
