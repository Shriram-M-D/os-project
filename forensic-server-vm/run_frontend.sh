#!/bin/bash

echo "Starting Forensic Frontend..."
echo "Press Ctrl+C to stop"
echo ""
echo "Once compiled, open browser to: http://10.248.74.58:3001"
echo ""

# Navigate to frontend directory
cd frontend

# Start React dev server on port 3001
PORT=3001 npm start
