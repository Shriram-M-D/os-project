#!/bin/bash

echo "Starting Victim Agent..."
echo "Press Ctrl+C to stop"
echo ""

# Run agent with full path
sudo python3 agent.py \
  --cp http://10.248.74.221:5000/events \
  --forensic http://10.248.74.58:3000/upload \
  --bind 0.0.0.0 \
  --port 8000
