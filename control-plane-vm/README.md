# Control Plane VM Setup

**IP Address:** 10.248.74.221  
**Purpose:** Real-time threat detection and response coordination

## Prerequisites

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Python and dependencies
sudo apt install -y python3 python3-pip

# Install Python packages
sudo pip3 install flask flask-cors requests
```

## Installation

1. Copy `control_plane.py` to the control plane VM
2. Make it executable: `chmod +x control_plane.py`

## Configuration

Edit the startup command with your victim VM IP:

```bash
python3 control_plane.py \
  --bind 0.0.0.0 \
  --port 5000 \
  --agent http://10.248.74.229:8000/isolate
```

## Running as a Service

Create `/etc/systemd/system/control-plane.service`:

```ini
[Unit]
Description=Control Plane - Attack Detection System
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=/root
ExecStart=/usr/bin/python3 /root/control_plane.py --bind 0.0.0.0 --port 5000 --agent http://10.248.74.229:8000/isolate
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

Enable and start:

```bash
sudo systemctl daemon-reload
sudo systemctl enable control-plane.service
sudo systemctl start control-plane.service
sudo systemctl status control-plane.service
```

## API Endpoints

### POST /events
Receives events from victim VM

```bash
curl -X POST http://10.248.74.221:5000/events \
  -H "Content-Type: application/json" \
  -d '{"events": [{"pid": 1234, "ts_ns": 1234567890, "type": 1, "host": "victim"}]}'
```

### GET /incidents
Lists all detected incidents

```bash
curl http://10.248.74.221:5000/incidents?limit=100
```

### GET /stats
Get system statistics

```bash
curl http://10.248.74.221:5000/stats
```

### GET /events/raw
Get raw event data

```bash
curl http://10.248.74.221:5000/events/raw?limit=500
```

## Detection Algorithm

- **Window Size:** 2 seconds
- **Threshold:** ≥3 `process_vm_readv` events = Attack
- **Severity Calculation:**
  - Critical: ≥9 events (3x threshold)
  - High: ≥6 events (2x threshold)
  - Medium: ≥4.5 events (1.5x threshold)
  - Low: ≥3 events (threshold)

## Database Location

- Incidents & Events: `/tmp/control_events.db`

## Testing

```bash
# Health check
curl http://localhost:5000/health

# View logs
sudo journalctl -u control-plane.service -f

# Query incidents
curl http://localhost:5000/incidents | jq .

# Get statistics
curl http://localhost:5000/stats | jq .
```

## CORS Configuration

CORS is enabled for forensic dashboard access. If you need to restrict origins:

Edit `control_plane.py`:
```python
CORS(app, origins=["http://10.248.74.58:3001"])
```

## Troubleshooting

1. **Events not received**: Check victim VM connectivity
2. **Isolation fails**: Verify agent endpoint URL
3. **Database errors**: Check `/tmp` directory permissions
