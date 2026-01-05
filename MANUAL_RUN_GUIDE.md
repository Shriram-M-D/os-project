# 🚀 Manual Run Guide (Without Systemd)

Use this guide to run all services manually for your demo.

## 📋 Quick Start Order

**1. Control Plane VM (10.248.74.221)** - START FIRST  
**2. Victim VM (10.248.74.229)** - START SECOND  
**3. Forensic VM Backend (10.248.74.58)** - START THIRD  
**4. Forensic VM Frontend (10.248.74.58)** - START FOURTH

---

## 🖥️ VM1: Victim VM (10.248.74.229)

### Terminal 1 - Run Agent

```bash
cd ~/os-project

# Make script executable
chmod +x run_agent.sh

# Run the agent
./run_agent.sh
```

**OR manually:**

```bash
cd ~/os-project

sudo python3 agent.py \
  --cp http://10.248.74.221:5000/events \
  --forensic http://10.248.74.58:3000/upload \
  --bind 0.0.0.0 \
  --port 8000
```

**Expected output:**

```
[agent] Starting on VM-Victim
[agent] Control Plane: http://10.248.74.221:5000/events
[agent] Forensic Server: http://10.248.74.58:3000/upload
[agent] eBPF probes attached - monitoring syscalls
[agent] Flask API running on 0.0.0.0:8000
```

✅ **Keep this terminal open!**

---

## 🖥️ VM2: Control Plane VM (10.248.74.221)

### Terminal 1 - Run Control Plane

```bash
cd ~/os-project

# Make script executable
chmod +x run_control_plane.sh

# Run control plane
./run_control_plane.sh
```

**OR manually:**

```bash
cd ~/os-project

python3 control_plane.py \
  --bind 0.0.0.0 \
  --port 5000 \
  --agent http://10.248.74.229:8000/isolate
```

**Expected output:**

```
[control] Initializing Control Plane
[control] Agent endpoint: http://10.248.74.229:8000/isolate
[control] Detection window: 2s
[control] Threshold: 3 events
[control] Starting on 0.0.0.0:5000
```

✅ **Keep this terminal open!**

---

## 🖥️ VM3: Forensic Server VM (10.248.74.58)

### Terminal 1 - Run Backend

```bash
cd ~/os-project/forensic-server

# Make script executable
chmod +x run_backend.sh

# Run backend
./run_backend.sh
```

**OR manually:**

```bash
cd ~/os-project/forensic-server/backend

CONTROL_PLANE_URL=http://10.248.74.221:5000 PORT=3000 node server.js
```

**Expected output:**

```
[forensic-backend] Server running on port 3000
[forensic-backend] Control Plane: http://10.248.74.221:5000
```

✅ **Keep this terminal open!**

### Terminal 2 - Run Frontend

**Open a NEW terminal window** (Ctrl+Alt+T):

```bash
cd ~/os-project/forensic-server

# Make script executable
chmod +x run_frontend.sh

# Run frontend
./run_frontend.sh
```

**OR manually:**

```bash
cd ~/os-project/forensic-server/frontend

PORT=3001 npm start
```

**Expected output:**

```
Compiled successfully!

You can now view forensic-dashboard in the browser.

  Local:            http://localhost:3001
  On Your Network:  http://10.248.74.58:3001
```

✅ **Keep this terminal open!**

**🌐 Open browser to:** `http://10.248.74.58:3001`

---

## 🧪 Testing the System

### Test 1: Send Manual Event

From **any VM**:

```bash
curl -X POST http://10.248.74.221:5000/events \
  -H "Content-Type: application/json" \
  -d '{"events":[{"pid":9999,"tgid":9999,"ts_ns":1234567890,"type":1,"host":"test","comm":"test"}]}'
```

**Should see in Control Plane terminal:**

```
10.248.74.xxx - - [date] "POST /events HTTP/1.1" 200 -
```

### Test 2: Check Incidents

```bash
curl http://10.248.74.221:5000/incidents
```

### Test 3: Trigger Real Attack

On **Victim VM** (in a new terminal):

```bash
cd ~/os-project

sudo python3 attack_simulator.py medium 15
```

Watch the dashboard update in real-time!

---

## 🎬 Demo Workflow

### Before Demo:

1. **Start all services in order** (Control Plane → Victim → Forensic Backend → Forensic Frontend)
2. **Verify all running:** Check each terminal for success messages
3. **Open dashboard:** `http://10.248.74.58:3001`
4. **Clear old data** (optional):
   ```bash
   sudo rm /tmp/control_events.db
   sudo rm /tmp/agent_events.db
   sudo rm -rf /tmp/forensic_store/*
   ```
   Then restart Control Plane and Victim

### During Demo:

1. **Show clean dashboard** - No attacks yet
2. **Run attack:** `sudo python3 attack_simulator.py high 20`
3. **Watch real-time:**
   - Dashboard updates every 5 seconds
   - Control Plane terminal shows event processing
   - Victim terminal shows isolation actions
4. **Show Attack Replay** - Click "Attack Replay" button
5. **Explain detection:** 2-second window, threshold of 3 events

---

## ⚠️ Troubleshooting

### Problem: Port already in use

**Solution:**

```bash
# Find and kill process on port
sudo lsof -ti:5000 | xargs kill -9  # Control Plane
sudo lsof -ti:8000 | xargs kill -9  # Victim Agent
sudo lsof -ti:3000 | xargs kill -9  # Forensic Backend
sudo lsof -ti:3001 | xargs kill -9  # Forensic Frontend
```

### Problem: Permission denied

**Solution:**

```bash
chmod +x run_*.sh
```

### Problem: Module not found (Python)

**Solution:**

```bash
pip3 install flask flask-cors requests
```

### Problem: Module not found (Node.js)

**Solution:**

```bash
cd ~/os-project/forensic-server/backend
npm install

cd ~/os-project/forensic-server/frontend
npm install
```

### Problem: react-scripts not found

**Solution:**

```bash
cd ~/os-project/forensic-server/frontend
npm install react-scripts@5.0.1
```

---

## 🛑 Stopping Services

**Press Ctrl+C in each terminal** to stop gracefully.

Or forcefully:

```bash
# Kill all project processes
pkill -f "python3 agent.py"
pkill -f "python3 control_plane.py"
pkill -f "node server.js"
pkill -f "npm start"
```

---

## 📝 Terminal Layout Recommendation

For easy demo management:

**Screen 1 (Control Plane VM):**

- Terminal 1: Control Plane running

**Screen 2 (Victim VM):**

- Terminal 1: Agent running
- Terminal 2: Attack simulator commands

**Screen 3 (Forensic VM):**

- Terminal 1: Backend running
- Terminal 2: Frontend running
- Browser: Dashboard at http://10.248.74.58:3001

---

## ✅ Quick Checklist

Before demo:

- [ ] Control Plane started (port 5000)
- [ ] Victim Agent started (port 8000)
- [ ] Forensic Backend started (port 3000)
- [ ] Forensic Frontend started (port 3001)
- [ ] Dashboard accessible in browser
- [ ] Attack simulator script ready
- [ ] All terminals visible for faculty

**You're ready for the demo!** 🎓
