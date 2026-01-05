import React, { useState } from "react";
import "./IncidentTable.css";

function IncidentTable({ incidents }) {
  const [filter, setFilter] = useState({ severity: "", host: "", search: "" });
  const [sortField, setSortField] = useState("id");
  const [sortDirection, setSortDirection] = useState("desc");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;

  if (!incidents || incidents.length === 0) {
    return <div className="table-empty">No incidents recorded</div>;
  }

  // Filter incidents
  const filteredIncidents = incidents.filter((incident) => {
    if (filter.severity && incident.severity !== filter.severity) return false;
    if (filter.host && !incident.host.includes(filter.host)) return false;
    if (filter.search) {
      const searchLower = filter.search.toLowerCase();
      return (
        String(incident.pid).includes(searchLower) ||
        incident.host?.toLowerCase().includes(searchLower) ||
        incident.comm?.toLowerCase().includes(searchLower) ||
        incident.attack_type?.toLowerCase().includes(searchLower)
      );
    }
    return true;
  });

  // Sort incidents
  const sortedIncidents = [...filteredIncidents].sort((a, b) => {
    let aVal = a[sortField];
    let bVal = b[sortField];

    if (sortField === "id" || sortField === "pid" || sortField === "score") {
      aVal = Number(aVal) || 0;
      bVal = Number(bVal) || 0;
    }

    if (aVal < bVal) return sortDirection === "asc" ? -1 : 1;
    if (aVal > bVal) return sortDirection === "asc" ? 1 : -1;
    return 0;
  });

  // Pagination
  const totalPages = Math.ceil(sortedIncidents.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedIncidents = sortedIncidents.slice(
    startIndex,
    startIndex + itemsPerPage
  );

  const handleSort = (field) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("desc");
    }
  };

  const getSeverityClass = (severity) => {
    switch (severity) {
      case "critical":
        return "severity-critical";
      case "high":
        return "severity-high";
      case "medium":
        return "severity-medium";
      case "low":
        return "severity-low";
      default:
        return "";
    }
  };

  return (
    <div className="incident-table-container">
      {/* Filters */}
      <div className="table-filters">
        <input
          type="text"
          placeholder="🔍 Search PID, host, process..."
          value={filter.search}
          onChange={(e) => setFilter({ ...filter, search: e.target.value })}
          className="filter-search"
        />

        <select
          value={filter.severity}
          onChange={(e) => setFilter({ ...filter, severity: e.target.value })}
          className="filter-select"
        >
          <option value="">All Severities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>

        <input
          type="text"
          placeholder="Filter by host"
          value={filter.host}
          onChange={(e) => setFilter({ ...filter, host: e.target.value })}
          className="filter-input"
        />

        <div className="filter-stats">
          Showing {paginatedIncidents.length} of {filteredIncidents.length}{" "}
          incidents
        </div>
      </div>

      {/* Table */}
      <div className="table-wrapper">
        <table className="incident-table">
          <thead>
            <tr>
              <th onClick={() => handleSort("id")}>
                ID {sortField === "id" && (sortDirection === "asc" ? "↑" : "↓")}
              </th>
              <th onClick={() => handleSort("pid")}>
                PID{" "}
                {sortField === "pid" && (sortDirection === "asc" ? "↑" : "↓")}
              </th>
              <th>Host</th>
              <th>Process</th>
              <th onClick={() => handleSort("severity")}>
                Severity{" "}
                {sortField === "severity" &&
                  (sortDirection === "asc" ? "↑" : "↓")}
              </th>
              <th>Attack Type</th>
              <th onClick={() => handleSort("score")}>
                Score{" "}
                {sortField === "score" && (sortDirection === "asc" ? "↑" : "↓")}
              </th>
              <th>Detection Time</th>
              <th>Isolation</th>
              <th>Latency</th>
            </tr>
          </thead>
          <tbody>
            {paginatedIncidents.map((incident) => (
              <tr key={incident.id}>
                <td>#{incident.id}</td>
                <td className="mono">{incident.pid}</td>
                <td>{incident.host}</td>
                <td className="mono">{incident.comm || "N/A"}</td>
                <td>
                  <span
                    className={`severity-badge ${getSeverityClass(
                      incident.severity
                    )}`}
                  >
                    {incident.severity?.toUpperCase() || "UNKNOWN"}
                  </span>
                </td>
                <td className="attack-type">
                  {incident.attack_type || "Unknown"}
                </td>
                <td className="score">{incident.score || 0}</td>
                <td className="timestamp">
                  {incident.detection_time
                    ? new Date(incident.detection_time).toLocaleString()
                    : "N/A"}
                </td>
                <td>
                  {incident.isolation_success === 1 ? (
                    <span className="status-success">✓ Success</span>
                  ) : incident.isolation_success === 0 ? (
                    <span className="status-failed">✗ Failed</span>
                  ) : (
                    <span className="status-pending">⏳ Pending</span>
                  )}
                </td>
                <td className="latency">
                  {incident.isolation_latency_ms
                    ? `${incident.isolation_latency_ms.toFixed(2)} ms`
                    : "N/A"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="pagination">
          <button
            onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
            disabled={currentPage === 1}
            className="page-btn"
          >
            ← Previous
          </button>

          <span className="page-info">
            Page {currentPage} of {totalPages}
          </span>

          <button
            onClick={() =>
              setCurrentPage(Math.min(totalPages, currentPage + 1))
            }
            disabled={currentPage === totalPages}
            className="page-btn"
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}

export default IncidentTable;
