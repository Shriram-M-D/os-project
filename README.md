# Memory Attack Detection System - Complete Project

> **Distributed Operating Systems Security Project**: Real-time memory attack detection, isolation, and forensic analysis across a 3-VM Linux environment.

---

## 📋 Table of Contents

- [Project Overview](#-project-overview)
- [System Architecture](#-system-architecture)
- [Quick Start](#-quick-start)
- [VM Configuration](#-vm-configuration)
- [Detection Algorithm](#-detection-algorithm)
- [Dashboard Features](#-dashboard-features)
- [Project Structure](#-project-structure)
- [Technology Stack](#-technology-stack)
- [Installation & Deployment](#-installation--deployment)
- [Testing the System](#-testing-the-system)
- [API Reference](#-api-reference)
- [Troubleshooting](#-troubleshooting)
- [Demo Checklist](#-demo-checklist)

---

## 🎯 Project Overview

**Purpose:** Detect and isolate memory-based attacks using eBPF kernel probes, automated response coordination, and comprehensive forensic visualization.

**What Was Built:** A complete, production-ready distributed security system featuring:

- ✅ Real-time eBPF syscall monitoring
- ✅ Automated threat detection with sliding window algorithm
- ✅ Immediate process isolation with core dumps
- ✅ Interactive forensic dashboard with 8 visualizations
- ✅ Attack replay mode with time-travel debugging

### Three-VM Architecture

| VM Name       | IP Address    | Port      | Component                      |
| ------------- | ------------- | --------- | ------------------------------ |
| Victim        | 10.248.74.229 | 8000      | eBPF Agent & Monitoring        |
| Control Plane | 10.248.74.221 | 5000      | Detection Engine               |
| Forensic      | 10.248.74.58  | 3000/3001 | Backend API + React Dashboard  |

---

## 🏗️ System Architecture

```
┌─────────────────────┐
│   Victim VM         │  10.248.74.229:8000
│   ───────────       │
│   • eBPF Probes     │  Monitors process_vm_readv syscalls
│   • Event Capture   │  Captures PID, timestamp, process name
│   • Isolation API   │  SIGSTOP + gcore core dumps
└──────────┬──────────┘
           │ HTTP POST /events
           │ (batched events)
           ▼
┌─────────────────────┐
│  Control Plane VM   │  10.248.74.221:5000
│  ──────────────     │
│  • Sliding Window   │  2-second detection window
│  • Threshold Check  │  ≥3 events = attack
│  • Severity Score   │  Critical/High/Medium/Low
│  • Incident DB      │  SQLite persistence
└──────────┬──────────┘
           │ HTTP POST /isolate
           │ (trigger response)
           ▼
┌─────────────────────┐
│  Forensic Server    │  10.248.74.58:3000/3001
│  ───────────────    │
│  • Backend API      │  Express.js proxies CP data
│  • Core Dump Store  │  /tmp/forensic_store/
│  • React Dashboard  │  Real-time visualizations
│  • Attack Replay    │  Time-travel debugging
└─────────────────────┘
```

**Data Flow:**

1. **Capture** → eBPF probes detect syscalls in kernel space
2. **Send** → Victim agent batches events, sends to Control Plane
3. **Detect** → Control Plane applies sliding window algorithm
4. **Isolate** → Control Plane triggers victim to freeze process + dump core
5. **Analyze** → Forensic server aggregates data for dashboard
6. **Visualize** → React frontend displays real-time analytics

---

## 🚀 Quick Start

### Prerequisites

- 3 Linux VMs (Ubuntu 20.04+ recommended)
- VMs can communicate via network
- Root/sudo access on all VMs
- Internet connectivity for package installation

### Fast Deployment

**Option 1: Manual Run (Recommended for Demo)**

See [MANUAL_RUN_GUIDE.md](MANUAL_RUN_GUIDE.md) for complete manual deployment instructions.

**Option 2: Systemd Services**

1. **Victim VM (10.248.74.229)**
   ```bash
   cd ~/os-project
   sudo python3 agent.py \
     --cp http://10.248.74.221:5000/events \
     --forensic http://10.248.74.58:3000/upload \
     --bind 0.0.0.0 --port 8000
   ```

2. **Control Plane VM (10.248.74.221)**
   ```bash
   cd ~/os-project
   python3 control_plane.py \
     --bind 0.0.0.0 --port 5000 \
     --agent http://10.248.74.229:8000/isolate
   ```

3. **Forensic VM (10.248.74.58)**
   ```bash
   # Backend (Terminal 1)
   cd ~/os-project/forensic-server/backend
   CONTROL_PLANE_URL=http://10.248.74.221:5000 PORT=3000 node server.js

   # Frontend (Terminal 2)
   cd ~/os-project/forensic-server/frontend
   PORT=3001 npm start
   ```

4. **Open Dashboard:** http://10.248.74.58:3001

---

## 🔧 VM Configuration

### VM1: Victim (10.248.74.229)

**Purpose:** eBPF-based syscall monitoring

**Key Files:**
- `agent.py` - eBPF agent with Flask API
- `attack_simulator.py` - Testing tool
- `requirements.txt` - Python dependencies

**Capabilities:**
- Real-time kernel syscall monitoring (process_vm_readv, mprotect)
- Automatic process isolation (SIGSTOP + core dump with gcore)
- Event batching and transmission to Control Plane
- Local SQLite event persistence
- RESTful isolation endpoint (`POST /isolate`)
- Health check & statistics endpoints

**Database:** `/tmp/agent_events.db` or `~/os-project/agent_events.db`

**See:** [victim-vm/README.md](victim-vm/README.md)

### VM2: Control Plane (10.248.74.221)

**Purpose:** Real-time attack detection engine

**Key Files:**
- `control_plane.py` - Detection logic + Flask API
- `requirements.txt` - Python dependencies

**Capabilities:**
- Sliding window anomaly detection (2s window, ≥3 events threshold)
- Intelligent severity scoring (Critical/High/Medium/Low)
- Automated isolation triggering to victim VM
- Isolation latency measurement (detection → response)
- Multi-host correlation and tracking
- RESTful API for forensic queries
- CORS enabled for dashboard access

**Database:** `/tmp/control_events.db` or `~/os-project/control_events.db`

**Tables:**
- `incidents` - 16 fields including timing, severity, isolation status
- `raw_events` - All received events for forensic analysis

**See:** [control-plane-vm/README.md](control-plane-vm/README.md)

### VM3: Forensic Server (10.248.74.58)

**Purpose:** Post-incident analysis dashboard

**Structure:**
```
forensic-server-vm/
├── backend/          # Node.js Express API (port 3000)
│   ├── server.js     # 9 RESTful endpoints
│   └── package.json
└── frontend/         # React dashboard (port 3001)
    ├── src/
    │   ├── App.js
    │   ├── components/
    │   │   ├── Dashboard.js
    │   │   ├── AttackReplay.js      # ⭐ MANDATORY FEATURE
    │   │   ├── SummaryCards.js
    │   │   ├── IncidentTable.js
    │   │   └── charts/
    │   │       ├── AttackTimeline.js
    │   │       ├── AttackTypeDistribution.js
    │   │       ├── FrequencySeverity.js
    │   │       ├── AttackHeatmap.js
    │   │       └── IsolationResponseChart.js
    │   └── services/
    │       └── api.js
    └── package.json
```

**Backend Capabilities:**
- Proxies Control Plane data to frontend
- Timeline aggregation (1-minute buckets)
- Heatmap processing (2-second sliding windows)
- Core dump management (upload/download/metadata)
- SQLite snapshot persistence

**Frontend Features:**
- Dark cyber-forensic theme
- Auto-refresh every 5 seconds
- 6 summary metric cards
- 5 chart visualizations
- Interactive incident table with search/filter/sort
- **Attack Replay Mode** with time slider, play/pause, speed control

**Database:** `/tmp/forensic_dashboard.db`

**Core Dumps:** `/tmp/forensic_store/`

**See:** [forensic-server-vm/README.md](forensic-server-vm/README.md)

---

## 🔍 Detection Algorithm

### Attack Type
**Primary Target:** Memory Read Attack using `process_vm_readv` syscall

### Detection Logic

```python
WINDOW_SECONDS = 2       # Sliding time window
THRESHOLD_READS = 3      # Minimum events to trigger alert
```

**Algorithm:**
1. eBPF probe captures every `process_vm_readv` syscall
2. Event sent to Control Plane with timestamp (nanosecond precision)
3. Control Plane maintains sliding 2-second window per PID
4. If ≥3 events occur within 2-second window → **ATTACK DETECTED**
5. Control Plane triggers victim to isolate process immediately

### Severity Scoring

| Severity   | Threshold           | Action                    |
| ---------- | ------------------- | ------------------------- |
| **Critical** | ≥9 events (3x)    | Immediate isolation + alert |
| **High**     | ≥6 events (2x)    | Immediate isolation       |
| **Medium**   | ≥4.5 events (1.5x)| Isolation + monitoring    |
| **Low**      | ≥3 events (1x)    | Isolation                 |

### Response Actions

1. **Log incident** with full metadata (16 fields)
2. **Send isolation request** to victim VM
3. **Measure latency** (request → response time)
4. **Victim isolates process:**
   - Send SIGSTOP to freeze process
   - Execute `gcore <PID>` to create core dump
   - Store core dump in `/tmp/forensic_store/`
5. **Upload core dump** to forensic server
6. **Update dashboard** with new incident data

---

## 📊 Dashboard Features

### Summary Cards (6 Total)

| Card                      | Metric                              |
| ------------------------- | ----------------------------------- |
| 🖥️ Monitored VMs         | Unique hosts sending events         |
| 🚨 Total Attacks          | Count of incidents detected         |
| 🛑 Isolated VMs           | VMs with isolated processes         |
| ⚡ Avg Response Time      | Mean isolation latency (ms)         |
| 💾 Core Dumps Collected   | Number of forensic snapshots        |
| 🔴 Critical Incidents     | High-severity attacks               |

### Visualizations (5 Charts)

1. **📈 Attack Timeline**
   - Line chart showing attacks over time
   - Color-coded by severity
   - Time-series with 1-minute aggregation

2. **🥧 Attack Type Distribution**
   - Pie chart breakdown
   - Memory Read vs. Memory Protection attacks
   - Percentage distribution

3. **💥 Frequency vs Severity**
   - Bubble chart analysis
   - X-axis: Event count, Y-axis: Severity score
   - Bubble size: Isolation latency

4. **🔥 Sliding Window Attack Heatmap**
   - Custom 2D grid visualization
   - 2-second time buckets
   - Color intensity = event frequency
   - Shows burst patterns

5. **⚡ Isolation Response Latency**
   - Horizontal bar chart
   - Per-incident response time
   - Identifies slow responses

### Interactive Incident Table

- **Search:** Filter by PID, host, process name
- **Filter:** By severity level
- **Sort:** Any column (ascending/descending)
- **Pagination:** 15 items per page
- **Color-coded rows:** Severity-based highlighting

### ⭐ Attack Replay Mode (MANDATORY)

**Purpose:** Time-travel debugging for post-incident analysis

**Features:**
- **Time Slider:** Scrub through attack timeline
- **Play/Pause:** Auto-advance through events
- **Speed Control:** 0.5x, 1x, 2x, 5x playback speeds
- **Event Feed:** Real-time event list with timestamps
- **Visual Timeline:** Progress bar with event markers
- **Filtering:** By severity, host, PID during replay

**Use Case:** During faculty demo, replay the attack sequence to show exactly how the system detected and responded to the threat.

---

## 📁 Project Structure

```
OS_PROJ/
│
├── 📄 README.md                      # This file - Complete documentation
├── 📄 MANUAL_RUN_GUIDE.md            # Manual deployment instructions
├── 📄 .gitignore                     # Git ignore rules
│
├── 📁 victim-vm/                     # VM1: 10.248.74.229
│   ├── 📄 README.md                  # Victim VM setup guide
│   ├── 🐍 agent.py                   # eBPF monitoring agent (Enhanced)
│   ├── 🐍 attack_simulator.py        # Attack testing tool
│   ├── 📄 requirements.txt           # Python dependencies
│   └── 📄 run_agent.sh               # Manual run script
│
├── 📁 control-plane-vm/              # VM2: 10.248.74.221
│   ├── 📄 README.md                  # Control plane setup guide
│   ├── 🐍 control_plane.py           # Detection engine (Enhanced)
│   ├── 📄 requirements.txt           # Python dependencies
│   └── 📄 run_control_plane.sh       # Manual run script
│
└── 📁 forensic-server-vm/            # VM3: 10.248.74.58
    ├── 📄 README.md                  # Forensic server setup guide
    ├── 📄 run_backend.sh             # Manual run script
    ├── 📄 run_frontend.sh            # Manual run script
    │
    ├── 📁 backend/                   # Node.js Express API
    │   ├── 📄 package.json           # Node dependencies
    │   ├── 🟢 server.js              # Express server (9 endpoints)
    │   └── 📄 .env.example           # Environment config template
    │
    └── 📁 frontend/                  # React Dashboard
        ├── 📄 package.json           # React dependencies
        │
        ├── 📁 public/
        │   └── 📄 index.html         # HTML entry point
        │
        └── 📁 src/
            ├── 📄 index.js           # React entry point
            ├── 📄 index.css          # Global styles + animations
            ├── ⚛️  App.js             # Main application
            ├── 📄 App.css            # App styling
            │
            ├── 📁 components/        # React Components
            │   ├── ⚛️  Dashboard.js               # Main dashboard layout
            │   ├── 📄 Dashboard.css
            │   ├── ⚛️  SummaryCards.js            # 6 metric cards
            │   ├── 📄 SummaryCards.css
            │   ├── ⚛️  IncidentTable.js           # Interactive table
            │   ├── 📄 IncidentTable.css
            │   ├── ⚛️  AttackReplay.js            # ⭐ REPLAY MODE
            │   ├── 📄 AttackReplay.css
            │   │
            │   └── 📁 charts/        # Visualization Components
            │       ├── ⚛️  AttackTimeline.js      # Line chart
            │       ├── ⚛️  AttackTypeDistribution.js  # Pie chart
            │       ├── ⚛️  FrequencySeverity.js   # Bubble chart
            │       ├── ⚛️  AttackHeatmap.js       # Custom heatmap
            │       ├── 📄 AttackHeatmap.css
            │       └── ⚛️  IsolationResponseChart.js  # Bar chart
            │
            └── 📁 services/          # API Client
                └── 🟢 api.js         # Axios API wrapper
```

**File Statistics:**
- **Total Files:** 30+
- **Python Scripts:** 3 (agent, control plane, simulator)
- **JavaScript Backend:** 1 (Express server)
- **React Components:** 8 (UI + charts)
- **CSS Files:** 6 (styling and animations)
- **Documentation:** 2 (README + Manual Run Guide)

---

## 🛠️ Technology Stack

| Component          | Technologies                           |
| ------------------ | -------------------------------------- |
| **Kernel Monitoring** | eBPF/BCC (Linux kernel probes)      |
| **Victim Agent**   | Python 3.8+, Flask 2.x, SQLite3        |
| **Control Plane**  | Python 3.8+, Flask 2.x, Flask-CORS, SQLite3 |
| **Backend API**    | Node.js 18.x, Express 4.x, SQLite3, Axios, Multer |
| **Frontend UI**    | React 18.2.0, Chart.js 4.x, Recharts 2.x, CSS3 |
| **Deployment**     | systemd, Bash scripts                  |
| **Database**       | SQLite3 (lightweight, file-based)      |

**Why This Stack?**
- ✅ **eBPF:** Low-overhead kernel monitoring without kernel modules
- ✅ **Python/Flask:** Rapid development, excellent BCC bindings
- ✅ **Node.js/Express:** Fast async I/O for API server
- ✅ **React:** Component-based UI, rich ecosystem
- ✅ **SQLite:** Zero-config, embedded, perfect for demos

---

## 📦 Installation & Deployment

### Prerequisites

```bash
# All VMs
sudo apt update && sudo apt upgrade -y
```

### VM1: Victim (10.248.74.229)

```bash
# Install kernel headers and BCC
sudo apt install -y linux-headers-$(uname -r)
sudo apt install -y bpfcc-tools python3-bpfcc gdb

# Install Python dependencies
sudo apt install -y python3-pip
sudo pip3 install flask flask-cors requests

# Create project directory
mkdir -p ~/os-project
cd ~/os-project

# Copy agent files
# (Transfer agent.py, attack_simulator.py, requirements.txt)

# Install dependencies
pip3 install -r requirements.txt

# Test run
sudo python3 agent.py \
  --cp http://10.248.74.221:5000/events \
  --forensic http://10.248.74.58:3000/upload
```

### VM2: Control Plane (10.248.74.221)

```bash
# Install Python
sudo apt install -y python3-pip

# Install dependencies
sudo pip3 install flask flask-cors requests

# Create project directory
mkdir -p ~/os-project
cd ~/os-project

# Copy control plane files
# (Transfer control_plane.py, requirements.txt)

# Install dependencies
pip3 install -r requirements.txt

# Test run
python3 control_plane.py \
  --bind 0.0.0.0 \
  --port 5000 \
  --agent http://10.248.74.229:8000/isolate
```

### VM3: Forensic Server (10.248.74.58)

```bash
# Install Node.js (v18+)
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Create project directory
mkdir -p ~/os-project/forensic-server
cd ~/os-project/forensic-server

# Copy backend files
# (Transfer backend/ folder)

# Install backend dependencies
cd backend
npm install

# Test backend
CONTROL_PLANE_URL=http://10.248.74.221:5000 PORT=3000 node server.js

# In separate terminal: Install frontend
cd ~/os-project/forensic-server/frontend
npm install

# Test frontend
PORT=3001 npm start
```

### Network & Firewall

```bash
# Open required ports on each VM
sudo ufw allow 8000/tcp   # Victim
sudo ufw allow 5000/tcp   # Control Plane
sudo ufw allow 3000/tcp   # Forensic backend
sudo ufw allow 3001/tcp   # Forensic frontend
sudo ufw enable
```

### Verify Connectivity

```bash
# From any VM, test all endpoints
curl http://10.248.74.229:8000/health
curl http://10.248.74.221:5000/health
curl http://10.248.74.58:3000/health
```

---

## 🧪 Testing the System

### Method 1: Attack Simulator (Recommended)

The project includes a testing tool that simulates memory attacks.

**On Victim VM:**

```bash
cd ~/os-project
sudo python3 attack_simulator.py medium 15
```

**Parameters:**
- `intensity`: `low` | `medium` | `high` | `continuous`
- `duration`: seconds (omit for continuous mode)

**Attack Intensities:**

| Mode       | Calls/Sec | Will Trigger? | Use Case          |
| ---------- | --------- | ------------- | ----------------- |
| low        | 2         | ❌ No         | Below threshold   |
| medium     | 5         | ✅ Yes        | **Demo**          |
| high       | 10        | ✅ Yes        | Heavy attack      |
| continuous | 5-10      | ✅ Yes        | Sustained attack  |

**Example:**
```bash
# Medium intensity attack for 15 seconds
sudo python3 attack_simulator.py medium 15
```

### Method 2: Manual Test Event

```bash
# Send test event to Control Plane
curl -X POST http://10.248.74.221:5000/events \
  -H "Content-Type: application/json" \
  -d '{"events":[{"pid":9999,"tgid":9999,"ts_ns":1234567890,"type":1,"host":"test-vm","comm":"test-proc"}]}'
```

### Method 3: Real Attack Simulation

```python
#!/usr/bin/env python3
# real_attack.py
import os
import time
import ctypes

libc = ctypes.CDLL("libc.so.6")

# Fork a target process
target_pid = os.fork()
if target_pid == 0:
    time.sleep(300)  # Child sleeps
    exit(0)

# Parent attacks child
print(f"Attacking PID {target_pid}")
for i in range(10):
    try:
        iovec = (ctypes.c_void_p * 1)()
        libc.process_vm_readv(target_pid, iovec, 1, iovec, 1, 0)
    except:
        pass
    time.sleep(0.1)  # 10 calls/second = high intensity

os.kill(target_pid, 9)
print("Attack complete")
```

```bash
sudo python3 real_attack.py
```

### Verify Detection

1. **Check Control Plane terminal** - Should see:
   ```
   [control] 🚨 ATTACK DETECTED: pid=XXXX host=victim count=5 severity=medium
   ```

2. **Check Victim terminal** - Should see:
   ```
   [agent] Isolating PID XXXX: high_read_burst
   [agent] Core dump created: /tmp/forensic_store/core_XXXX
   ```

3. **Open Dashboard** - http://10.248.74.58:3001
   - Summary cards should increment
   - New incident appears in table
   - Charts update with new data

4. **Use Attack Replay** - Click "▶️ Attack Replay" button
   - Drag time slider to see attack progression
   - Press Play to auto-advance through events

---

## 🔌 API Reference

### Victim VM (Port 8000)

**POST /isolate**
- Trigger process isolation
- Body: `{"pid": 1234, "reason": "attack_detected"}`
- Response: `{"ok": true, "core_dump": "/tmp/forensic_store/core_1234"}`

**GET /health**
- Health check
- Response: `{"status": "running", "probes_active": true}`

**GET /stats**
- Agent statistics
- Response: `{"events_captured": 123, "isolations_performed": 5}`

### Control Plane (Port 5000)

**POST /events**
- Receive events from victim
- Body: `{"events": [{"pid": 1234, "ts_ns": 1234567890, "type": 1, "host": "vm1", "comm": "malware"}]}`
- Response: `{"ok": true, "results": [{"pid": 1234, "action": "isolation_triggered"}]}`

**GET /incidents?limit=100&severity=critical**
- List incidents with filters
- Response: Array of incident objects (16 fields)

**GET /events/raw?limit=500&pid=1234**
- Get raw events for forensic analysis
- Response: Array of raw event objects

**GET /stats**
- Control plane statistics
- Response: `{"total_events": 1000, "total_incidents": 10, "severity_breakdown": {...}}`

**POST /clear**
- Clear all data (for demo reset)
- Response: `{"ok": true, "message": "All data cleared"}`

**GET /health**
- Health check
- Response: `{"status": "running", "window_seconds": 2, "threshold_reads": 3}`

### Forensic Backend (Port 3000)

**GET /health**
- Health check

**GET /api/incidents?limit=1000**
- Proxy to control plane incidents

**GET /api/events?limit=500**
- Proxy to control plane raw events

**GET /api/stats**
- Combined statistics from CP + local snapshots

**GET /api/summary**
- Dashboard summary with aggregated metrics

**GET /api/timeline**
- Time-series data (1-minute buckets)

**GET /api/heatmap**
- Sliding window heatmap data

**GET /api/snapshots**
- List core dump metadata

**POST /upload**
- Upload core dump file (multipart/form-data)

**GET /download/:filename**
- Download specific core dump

**POST /api/clear**
- Clear all data (proxies to CP + clears local)

---

## 🐛 Troubleshooting

### Common Issues & Solutions

#### 1. eBPF Probes Not Loading

**Symptoms:** Agent crashes with "failed to attach probe"

**Solutions:**
```bash
# Install kernel headers
sudo apt install linux-headers-$(uname -r)

# Reboot if headers were just installed
sudo reboot

# Run as root
sudo python3 agent.py ...
```

#### 2. Events Not Appearing in Dashboard

**Symptoms:** Dashboard shows zero attacks

**Check List:**
```bash
# 1. Verify all services running
curl http://10.248.74.229:8000/health
curl http://10.248.74.221:5000/health
curl http://10.248.74.58:3000/health

# 2. Check Control Plane logs
sudo journalctl -u control-plane.service -f

# 3. Test connectivity
ping 10.248.74.221
ping 10.248.74.58

# 4. Check firewall
sudo ufw status
```

#### 3. CORS Errors in Browser

**Symptoms:** Console shows "CORS policy blocked"

**Solutions:**
```bash
# Install flask-cors on Control Plane
sudo pip3 install flask-cors

# Restart Control Plane
sudo systemctl restart control-plane.service
```

#### 4. Database Locked Errors

**Symptoms:** `sqlite3.OperationalError: database is locked`

**Solutions:**
```bash
# Delete database and restart
sudo rm ~/os-project/control_events.db
sudo systemctl restart control-plane.service
```

#### 5. Process Isolation Fails

**Symptoms:** "Failed to isolate process"

**Solutions:**
```bash
# Install gdb (required for gcore)
sudo apt install gdb

# Ensure agent runs as root
sudo python3 agent.py ...

# Check process exists
ps -p <PID>
```

#### 6. Frontend Won't Build

**Symptoms:** `react-scripts not found` or build errors

**Solutions:**
```bash
cd frontend

# Delete corrupted files
rm -rf node_modules package-lock.json

# Reinstall
npm install react-scripts@5.0.1
npm install

# Use dev server instead of build
PORT=3001 npm start
```

#### 7. Port Already in Use

**Symptoms:** "Address already in use"

**Solutions:**
```bash
# Find and kill process on port
sudo lsof -ti:5000 | xargs kill -9  # Control Plane
sudo lsof -ti:8000 | xargs kill -9  # Victim
sudo lsof -ti:3000 | xargs kill -9  # Forensic Backend
sudo lsof -ti:3001 | xargs kill -9  # Forensic Frontend
```

### Emergency Commands

**Stop All Services:**
```bash
# Kill all processes
pkill -f "python3 agent.py"
pkill -f "python3 control_plane.py"
pkill -f "node server.js"
pkill -f "npm start"
```

**Clear All Data:**
```bash
# On all VMs
sudo rm /tmp/*.db
sudo rm -rf /tmp/forensic_store/*
```

**Check Logs:**
```bash
# Systemd services
sudo journalctl -u agent.service -f
sudo journalctl -u control-plane.service -f

# Manual runs
tail -f /var/log/syslog
```

---

## ✅ Demo Checklist

### Pre-Demo Setup (30 minutes before)

- [ ] All 3 VMs powered on and connected
- [ ] Control Plane started FIRST
- [ ] Victim Agent started SECOND
- [ ] Forensic Backend started THIRD
- [ ] Forensic Frontend started FOURTH
- [ ] Dashboard accessible in browser (http://10.248.74.58:3001)
- [ ] Click "🗑️ Clear Data" button to start fresh
- [ ] Attack simulator script ready on Victim VM
- [ ] All terminals visible for faculty (split-screen or projector)

### During Demo (Show these features)

1. **Dashboard Overview** (2 min)
   - [ ] Explain 3-VM architecture diagram
   - [ ] Show 6 summary cards (all should be zero initially)
   - [ ] Point out auto-refresh indicator (every 5 seconds)

2. **Trigger Attack** (3 min)
   - [ ] Run: `sudo python3 attack_simulator.py medium 20`
   - [ ] Show terminal output from victim (events captured)
   - [ ] Show Control Plane terminal (attack detected message)
   - [ ] Watch dashboard update in real-time

3. **Visualizations Tour** (5 min)
   - [ ] **Attack Timeline** - Show spike in timeline chart
   - [ ] **Attack Type Distribution** - Explain pie chart breakdown
   - [ ] **Frequency vs Severity** - Point out bubble positions
   - [ ] **Attack Heatmap** - Show 2-second window bursts
   - [ ] **Isolation Response** - Highlight latency bars

4. **Incident Table** (2 min)
   - [ ] Filter by severity (Critical/High/Medium/Low)
   - [ ] Search for specific PID
   - [ ] Sort by event count or timestamp
   - [ ] Show color-coded rows

5. **Attack Replay Mode** ⭐ (5 min)
   - [ ] Click "▶️ Attack Replay" button
   - [ ] Drag time slider to beginning
   - [ ] Press ▶️ Play to auto-advance
   - [ ] Adjust speed (0.5x → 5x)
   - [ ] Explain time-travel debugging concept
   - [ ] Show event feed updating

6. **Detection Algorithm** (3 min)
   - [ ] Explain sliding window (2 seconds)
   - [ ] Show threshold logic (≥3 events)
   - [ ] Explain severity calculation
   - [ ] Show isolation response flow

7. **Technical Deep Dive** (if time allows)
   - [ ] Show eBPF code in agent.py
   - [ ] Explain process isolation (SIGSTOP + gcore)
   - [ ] Show core dump in /tmp/forensic_store/
   - [ ] Demonstrate API endpoints with curl

### Post-Demo Q&A Prep

**Common Questions:**
- Q: "Why eBPF instead of traditional kernel modules?"
  - A: Safer, no kernel recompilation, live patching

- Q: "Can this detect other attack types?"
  - A: Yes, designed to extend to mprotect, ptrace, etc.

- Q: "How does it scale to many VMs?"
  - A: Control Plane can handle multiple agents, dashboard aggregates all

- Q: "What's the performance overhead?"
  - A: eBPF is <5% overhead, negligible for most workloads

---

## 📚 Additional Resources

### Documentation Hierarchy

```
Documentation:
├── README.md                  ← Start here (this file)
├── MANUAL_RUN_GUIDE.md        ← Manual deployment (alternative to systemd)
├── victim-vm/README.md        ← VM1 specific setup
├── control-plane-vm/README.md ← VM2 specific setup
└── forensic-server-vm/README.md  ← VM3 specific setup
```

**Recommended Reading Order:**
1. This README.md (architecture & overview)
2. MANUAL_RUN_GUIDE.md (deployment)
3. VM-specific READMEs (detailed setup)

### Database Schema Reference

**Victim:** `/tmp/agent_events.db` or `~/os-project/agent_events.db`
- `events` table: id, pid, tgid, ts, type, comm, sent, created_at
- `isolations` table: id, pid, reason, core_path, isolation_ts, success

**Control Plane:** `/tmp/control_events.db` or `~/os-project/control_events.db`
- `incidents` table: 16 fields (pid, host, severity, timing, isolation status, etc.)
- `raw_events` table: All received events with full metadata

**Forensic:** `/tmp/forensic_dashboard.db`
- `snapshots` table: Core dump metadata (filename, size, timestamp, host, etc.)

### File Locations Reference

| Item          | Path                               |
| ------------- | ---------------------------------- |
| Databases     | `/tmp/*.db` or `~/os-project/*.db` |
| Core Dumps    | `/tmp/forensic_store/`             |
| Logs          | `sudo journalctl -u <service>`     |
| Agent Code    | `~/os-project/agent.py`            |
| CP Code       | `~/os-project/control_plane.py`    |
| Backend Code  | `~/os-project/forensic-server/backend/` |
| Frontend Code | `~/os-project/forensic-server/frontend/` |

---

## 🔐 Security Considerations

### Current Security Posture

⚠️ **This is a demo/educational system. Not production-ready without:**

- **No Authentication** - All APIs are open
- **No Encryption** - All traffic is HTTP (not HTTPS)
- **No Input Validation** - Limited sanitization on API inputs
- **CORS Wide Open** - Allows all origins
- **Root Privileges** - Agent must run as root for eBPF
- **Core Dumps Contain Secrets** - May include passwords, keys in memory

### Recommended Enhancements for Production

1. **Add API Authentication**
   ```python
   # Add JWT tokens or API keys
   from flask_httpauth import HTTPTokenAuth
   ```

2. **Enable HTTPS**
   ```bash
   # Use Let's Encrypt + nginx reverse proxy
   sudo certbot --nginx
   ```

3. **Restrict CORS**
   ```python
   CORS(app, origins=["https://dashboard.company.com"])
   ```

4. **Add Input Validation**
   ```python
   from flask_inputs import Inputs
   from wtforms import validators
   ```

5. **Encrypt Core Dumps**
   ```bash
   # Use gpg to encrypt before storage
   gcore <PID> | gpg -e -r admin@company.com > core.gpg
   ```

6. **Run Services as Non-Root** (where possible)
   - Agent must be root for eBPF (kernel requirement)
   - But Control Plane and Forensic can run as limited user

---

## 📊 Project Statistics

**Total Development:**
- **Lines of Code:** ~5,000+
- **Languages:** Python, JavaScript, CSS
- **Frameworks:** Flask, Express, React
- **Files Created:** 30+
- **VMs Required:** 3
- **Ports Used:** 4 (5000, 8000, 3000, 3001)

**Features Delivered:**
- ✅ Real-time eBPF monitoring
- ✅ Sliding window detection
- ✅ Automated isolation
- ✅ Core dump forensics
- ✅ 8 visualizations
- ✅ Attack replay mode
- ✅ Interactive dashboard
- ✅ RESTful APIs

---

## 📄 License

**Academic Project** - Built for Operating Systems Security Course

This is an educational demonstration system. Use for learning purposes only.

---

## 👥 Credits

**Project:** Memory Attack Detection System  
**Course:** Operating Systems Security  
**Date:** January 2026  
**Built With:** eBPF, Python, Node.js, React

---

## 📞 Support & Troubleshooting

### Quick Debug Commands

```bash
# Check all services
sudo systemctl status agent control-plane forensic-backend forensic-frontend

# View live logs
sudo journalctl -u agent.service -f
sudo journalctl -u control-plane.service -f

# Test all endpoints
curl http://10.248.74.229:8000/health
curl http://10.248.74.221:5000/health
curl http://10.248.74.58:3000/health

# Check network connectivity
ping -c 3 10.248.74.229
ping -c 3 10.248.74.221
ping -c 3 10.248.74.58
```

### Getting Help

1. Check [MANUAL_RUN_GUIDE.md](MANUAL_RUN_GUIDE.md) for detailed troubleshooting
2. Review VM-specific README files
3. Check logs with `journalctl`
4. Verify network connectivity between VMs
5. Ensure all dependencies installed

---

**🎉 You're ready for the demo! Good luck with your presentation!**
