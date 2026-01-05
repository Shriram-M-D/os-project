#!/bin/bash

echo "Starting Control Plane..."
echo "Press Ctrl+C to stop"
echo ""

# Run control plane
python3 control_plane.py \
  --bind 0.0.0.0 \
  --port 5000 \
  --agent http://10.248.74.229:8000/isolate
