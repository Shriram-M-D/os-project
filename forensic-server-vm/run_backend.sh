#!/bin/bash

echo "Starting Forensic Backend..."
echo "Press Ctrl+C to stop"
echo ""

# Navigate to backend directory
cd backend

# Set environment variables and run
CONTROL_PLANE_URL=http://10.248.74.221:5000 PORT=3000 node server.js
