# Victim VM Setup

**IP Address:** 10.248.74.229  
**Purpose:** eBPF-based syscall monitoring and process isolation

## Prerequisites

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install BCC (BPF Compiler Collection)
sudo apt install -y bpfcc-tools linux-headers-$(uname -r) python3-bpfcc

# Install Python dependencies
sudo apt install -y python3 python3-pip gdb gcore

# Install Flask
sudo pip3 install flask requests
```

## Installation

1. Copy `agent.py` to the victim VM
2. Make it executable: `chmod +x agent.py`

## Configuration

Edit the startup command with your IPs:

```bash
sudo python3 agent.py \
  --cp http://10.248.74.221:5000/events \
  --forensic http://10.248.74.58:3000/upload \
  --bind 0.0.0.0 \
  --port 8000
```

## Running as a Service

Create `/etc/systemd/system/agent.service`:

```ini
[Unit]
Description=Memory Attack Detection Agent
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=/root
ExecStart=/usr/bin/python3 /root/agent.py --cp http://10.248.74.221:5000/events --forensic http://10.248.74.58:3000/upload
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

Enable and start:

```bash
sudo systemctl daemon-reload
sudo systemctl enable agent.service
sudo systemctl start agent.service
sudo systemctl status agent.service
```

## Testing

```bash
# Check health
curl http://localhost:8000/health

# Check logs
sudo journalctl -u agent.service -f

# Test isolation (replace PID)
curl -X POST http://localhost:8000/isolate \
  -H "Content-Type: application/json" \
  -d '{"pid": 1234, "reason": "test"}'
```

## Monitored System Calls

- `process_vm_readv` (Type 1) - Memory read attacks
- `mprotect` (Type 2) - Memory protection changes

## Database Location

- Events: `/tmp/agent_events.db`
- Isolations: `/tmp/agent_events.db` (isolations table)

## Troubleshooting

1. **eBPF not loading**: Ensure kernel headers are installed
2. **Permission denied**: Run as root
3. **Core dump fails**: Install `gdb` and `gcore`
4. **Network timeout**: Check control plane and forensic server connectivity
