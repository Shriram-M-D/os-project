const express = require("express");
const cors = require("cors");
const axios = require("axios");
const multer = require("multer");
const sqlite3 = require("sqlite3").verbose();
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = process.env.PORT || 3000;

// Configuration
const CONTROL_PLANE_URL =
  process.env.CONTROL_PLANE_URL || "http://10.248.74.221:5000";
const UPLOAD_DIR = process.env.UPLOAD_DIR || "/tmp/forensic_store";
const DB_PATH = "/tmp/forensic_dashboard.db";

// Ensure upload directory exists
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// File upload configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    cb(null, `${timestamp}_${file.originalname}`);
  },
});

const upload = multer({ storage });

// Database initialization
const db = new sqlite3.Database(DB_PATH);

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    filename TEXT NOT NULL,
    filepath TEXT NOT NULL,
    pid INTEGER,
    host TEXT,
    reason TEXT,
    file_size INTEGER,
    timestamp TEXT,
    isolation_start REAL,
    uploaded_at TEXT DEFAULT CURRENT_TIMESTAMP,
    metadata TEXT
  )`);
});

// ==================== API ROUTES ====================

// Health check
app.get("/health", (req, res) => {
  res.json({
    status: "running",
    timestamp: new Date().toISOString(),
    controlPlane: CONTROL_PLANE_URL,
    uploadDir: UPLOAD_DIR,
  });
});

// Get incidents from control plane
app.get("/api/incidents", async (req, res) => {
  try {
    const { limit, severity, host } = req.query;
    const params = new URLSearchParams();
    if (limit) params.append("limit", limit);
    if (severity) params.append("severity", severity);
    if (host) params.append("host", host);

    const response = await axios.get(
      `${CONTROL_PLANE_URL}/incidents?${params}`
    );
    res.json(response.data);
  } catch (error) {
    console.error("Error fetching incidents:", error.message);
    res
      .status(500)
      .json({ error: "Failed to fetch incidents from control plane" });
  }
});

// Clear all data (for demo reset)
app.post("/api/clear", async (req, res) => {
  try {
    // Clear control plane data
    const response = await axios.post(`${CONTROL_PLANE_URL}/clear`);

    // Clear local snapshots
    db.run("DELETE FROM snapshots", (err) => {
      if (err) {
        console.error("Error clearing snapshots:", err);
        return res.status(500).json({
          ok: false,
          error: "Failed to clear local snapshots",
        });
      }

      console.log("🗑️ All data cleared - ready for new demo");
      res.json({
        ok: true,
        message: "All data cleared successfully",
        control_plane: response.data,
      });
    });
  } catch (error) {
    console.error("Error clearing data:", error.message);
    res.status(500).json({
      ok: false,
      error: "Failed to clear data from control plane",
    });
  }
});

// Get raw events from control plane
app.get("/api/events", async (req, res) => {
  try {
    const { limit, pid } = req.query;
    const params = new URLSearchParams();
    if (limit) params.append("limit", limit);
    if (pid) params.append("pid", pid);

    const response = await axios.get(
      `${CONTROL_PLANE_URL}/events/raw?${params}`
    );
    res.json(response.data);
  } catch (error) {
    console.error("Error fetching events:", error.message);
    res
      .status(500)
      .json({ error: "Failed to fetch events from control plane" });
  }
});

// Get statistics from control plane
app.get("/api/stats", async (req, res) => {
  try {
    const response = await axios.get(`${CONTROL_PLANE_URL}/stats`);
    const cpStats = response.data;

    // Enhance with local snapshot stats
    db.get("SELECT COUNT(*) as count FROM snapshots", (err, row) => {
      if (err) {
        return res.status(500).json({ error: "Database error" });
      }

      res.json({
        ...cpStats,
        total_snapshots: row.count,
      });
    });
  } catch (error) {
    console.error("Error fetching stats:", error.message);
    res.status(500).json({ error: "Failed to fetch statistics" });
  }
});

// Get dashboard summary
app.get("/api/summary", async (req, res) => {
  try {
    const [incidents, stats, snapshots] = await Promise.all([
      axios.get(`${CONTROL_PLANE_URL}/incidents?limit=1000`),
      axios.get(`${CONTROL_PLANE_URL}/stats`),
      new Promise((resolve, reject) => {
        db.get("SELECT COUNT(*) as count FROM snapshots", (err, row) => {
          if (err) reject(err);
          else resolve(row.count);
        });
      }),
    ]);

    const incidentData = incidents.data;

    // Calculate unique VMs
    const uniqueVMs = new Set(incidentData.map((i) => i.host)).size;

    // Calculate isolated VMs (successful isolations)
    const isolatedVMs = incidentData.filter(
      (i) => i.isolation_success === 1
    ).length;

    // Calculate average isolation time
    const isolationTimes = incidentData
      .filter((i) => i.isolation_latency_ms)
      .map((i) => i.isolation_latency_ms);

    const avgIsolationTime =
      isolationTimes.length > 0
        ? isolationTimes.reduce((a, b) => a + b, 0) / isolationTimes.length
        : 0;

    // Get attack type distribution
    const attackTypes = {};
    incidentData.forEach((i) => {
      const type = i.attack_type || "Unknown";
      attackTypes[type] = (attackTypes[type] || 0) + 1;
    });

    // Get severity distribution
    const severityDist = {};
    incidentData.forEach((i) => {
      const sev = i.severity || "unknown";
      severityDist[sev] = (severityDist[sev] || 0) + 1;
    });

    res.json({
      monitored_vms: uniqueVMs,
      total_attacks: incidentData.length,
      isolated_vms: isolatedVMs,
      avg_isolation_time_ms: avgIsolationTime,
      total_snapshots: snapshots,
      attack_types: attackTypes,
      severity_distribution: severityDist,
      recent_incidents: incidentData.slice(0, 10),
    });
  } catch (error) {
    console.error("Error generating summary:", error.message);
    res.status(500).json({ error: "Failed to generate summary" });
  }
});

// Get timeline data for visualization
app.get("/api/timeline", async (req, res) => {
  try {
    const response = await axios.get(
      `${CONTROL_PLANE_URL}/incidents?limit=1000`
    );
    const incidents = response.data;

    // Group by time buckets (1 minute intervals)
    const timeline = [];
    const timeMap = new Map();

    incidents.forEach((incident) => {
      if (incident.detection_time) {
        const timestamp = new Date(incident.detection_time);
        const bucket = new Date(timestamp);
        bucket.setSeconds(0, 0);
        const key = bucket.toISOString();

        if (!timeMap.has(key)) {
          timeMap.set(key, {
            timestamp: key,
            count: 0,
            incidents: [],
            severity: { low: 0, medium: 0, high: 0, critical: 0 },
          });
        }

        const entry = timeMap.get(key);
        entry.count++;
        entry.incidents.push(incident.id);
        entry.severity[incident.severity] =
          (entry.severity[incident.severity] || 0) + 1;
      }
    });

    // Convert to array and sort
    const timelineArray = Array.from(timeMap.values()).sort(
      (a, b) => new Date(a.timestamp) - new Date(b.timestamp)
    );

    res.json(timelineArray);
  } catch (error) {
    console.error("Error generating timeline:", error.message);
    res.status(500).json({ error: "Failed to generate timeline" });
  }
});

// Get heatmap data
app.get("/api/heatmap", async (req, res) => {
  try {
    const response = await axios.get(
      `${CONTROL_PLANE_URL}/events/raw?limit=5000`
    );
    const events = response.data;

    // Create 2-second window buckets
    const heatmapData = [];
    const windowSize = 2000000000; // 2 seconds in nanoseconds

    // Group by PID and time window
    const pidWindows = new Map();

    events.forEach((event) => {
      const windowStart = Math.floor(event.ts_ns / windowSize) * windowSize;
      const key = `${event.pid}_${windowStart}`;

      if (!pidWindows.has(key)) {
        pidWindows.set(key, {
          pid: event.pid,
          host: event.host,
          comm: event.comm,
          window_start: windowStart,
          window_end: windowStart + windowSize,
          event_count: 0,
          events: [],
        });
      }

      const window = pidWindows.get(key);
      window.event_count++;
      window.events.push(event.type);
    });

    // Convert to array
    const heatmapArray = Array.from(pidWindows.values()).sort(
      (a, b) => a.window_start - b.window_start
    );

    res.json(heatmapArray);
  } catch (error) {
    console.error("Error generating heatmap:", error.message);
    res.status(500).json({ error: "Failed to generate heatmap" });
  }
});

// Upload snapshot (core dump)
app.post("/upload", upload.single("file"), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const meta = req.body.meta ? JSON.parse(req.body.meta) : {};

    db.run(
      `INSERT INTO snapshots 
      (filename, filepath, pid, host, reason, file_size, timestamp, isolation_start, metadata)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.file.filename,
        req.file.path,
        meta.pid,
        meta.host,
        meta.reason,
        meta.file_size || req.file.size,
        meta.timestamp,
        meta.isolation_start,
        JSON.stringify(meta),
      ],
      function (err) {
        if (err) {
          console.error("Database error:", err);
          return res
            .status(500)
            .json({ error: "Failed to save snapshot metadata" });
        }

        console.log(
          `[upload] Snapshot saved: ${req.file.filename} (PID: ${meta.pid})`
        );

        res.json({
          ok: true,
          id: this.lastID,
          filename: req.file.filename,
          path: req.file.path,
        });
      }
    );
  } catch (error) {
    console.error("Upload error:", error);
    res.status(500).json({ error: "Upload failed" });
  }
});

// Get snapshots
app.get("/api/snapshots", (req, res) => {
  const { limit = 100, pid, host } = req.query;

  let query = "SELECT * FROM snapshots WHERE 1=1";
  const params = [];

  if (pid) {
    query += " AND pid = ?";
    params.push(pid);
  }

  if (host) {
    query += " AND host = ?";
    params.push(host);
  }

  query += " ORDER BY uploaded_at DESC LIMIT ?";
  params.push(parseInt(limit));

  db.all(query, params, (err, rows) => {
    if (err) {
      return res.status(500).json({ error: "Database error" });
    }

    const snapshots = rows.map((row) => ({
      ...row,
      metadata: row.metadata ? JSON.parse(row.metadata) : {},
    }));

    res.json(snapshots);
  });
});

// Download snapshot
app.get("/download/:filename", (req, res) => {
  const filepath = path.join(UPLOAD_DIR, req.params.filename);

  if (!fs.existsSync(filepath)) {
    return res.status(404).json({ error: "File not found" });
  }

  res.download(filepath);
});

// ==================== START SERVER ====================
app.listen(PORT, "0.0.0.0", () => {
  console.log(`[forensic-backend] Server running on port ${PORT}`);
  console.log(`[forensic-backend] Control Plane: ${CONTROL_PLANE_URL}`);
  console.log(`[forensic-backend] Upload Directory: ${UPLOAD_DIR}`);
});

// Graceful shutdown
process.on("SIGINT", () => {
  console.log("\n[forensic-backend] Shutting down...");
  db.close();
  process.exit(0);
});
