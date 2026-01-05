# Forensic Server VM Setup

**IP Address:** 10.248.74.58  
**Purpose:** Post-incident forensic analysis dashboard

## Architecture

```
forensic-server-vm/
├── backend/          # Node.js + Express API server
│   ├── server.js
│   └── package.json
└── frontend/         # React dashboard
    ├── public/
    ├── src/
    └── package.json
```

## Prerequisites

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js and npm
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Verify installation
node --version  # Should be v18+
npm --version
```

## Backend Setup

```bash
cd backend

# Install dependencies
npm install

# Configure environment (optional)
export CONTROL_PLANE_URL=http://10.248.74.221:5000
export UPLOAD_DIR=/tmp/forensic_store
export PORT=3000

# Start backend
npm start

# Or use nodemon for development
npm run dev
```

## Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm start
# Opens at http://localhost:3001

# Or build for production
npm run build
```

## Running as Services

### Backend Service

Create `/etc/systemd/system/forensic-backend.service`:

```ini
[Unit]
Description=Forensic Dashboard Backend
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=/root/forensic-server-vm/backend
Environment="CONTROL_PLANE_URL=http://10.248.74.221:5000"
Environment="PORT=3000"
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

### Frontend Service (Production)

First, build the React app:

```bash
cd frontend
npm run build
```

Install `serve`:

```bash
sudo npm install -g serve
```

Create `/etc/systemd/system/forensic-frontend.service`:

```ini
[Unit]
Description=Forensic Dashboard Frontend
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=/root/forensic-server-vm/frontend
ExecStart=/usr/bin/serve -s build -l 3001
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

Enable and start both services:

```bash
sudo systemctl daemon-reload
sudo systemctl enable forensic-backend.service
sudo systemctl enable forensic-frontend.service
sudo systemctl start forensic-backend.service
sudo systemctl start forensic-frontend.service
sudo systemctl status forensic-backend.service
sudo systemctl status forensic-frontend.service
```

## API Endpoints

### GET /api/incidents

Fetch incidents from control plane

```bash
curl http://10.248.74.58:3000/api/incidents?limit=100
```

### GET /api/summary

Dashboard summary statistics

```bash
curl http://10.248.74.58:3000/api/summary
```

### GET /api/timeline

Attack timeline data

```bash
curl http://10.248.74.58:3000/api/timeline
```

### GET /api/heatmap

Sliding window heatmap data

```bash
curl http://10.248.74.58:3000/api/heatmap
```

### POST /upload

Upload core dump (called by victim VM)

```bash
curl -X POST http://10.248.74.58:3000/upload \
  -F "file=@corefile" \
  -F 'meta={"pid":1234,"host":"victim","reason":"attack"}'
```

### GET /api/snapshots

List uploaded core dumps

```bash
curl http://10.248.74.58:3000/api/snapshots
```

## Access Dashboard

Open browser and navigate to:

```
http://10.248.74.58:3001
```

## Features

### Dashboard View

- ✅ Summary cards (VMs, attacks, isolations, response time)
- ✅ Attack timeline chart
- ✅ Attack type distribution (pie chart)
- ✅ Frequency vs severity (bubble chart)
- ✅ Sliding window heatmap
- ✅ Isolation response latency chart
- ✅ Interactive incident table with filters

### Attack Replay Mode

- ✅ Time slider for event replay
- ✅ Play/pause controls
- ✅ Playback speed adjustment (0.5x, 1x, 2x, 5x)
- ✅ Real-time event feed
- ✅ Cumulative attack visualization
- ✅ Replay statistics

## Database Location

- Snapshots metadata: `/tmp/forensic_dashboard.db`
- Core dumps: `/tmp/forensic_store/`

## Testing

```bash
# Backend health
curl http://localhost:3000/health

# Backend logs
sudo journalctl -u forensic-backend.service -f

# Frontend logs
sudo journalctl -u forensic-frontend.service -f

# Test data flow
curl http://localhost:3000/api/summary | jq .
```

## Production Optimization

### Nginx Reverse Proxy (Recommended)

Install Nginx:

```bash
sudo apt install -y nginx
```

Create `/etc/nginx/sites-available/forensic`:

```nginx
server {
    listen 80;
    server_name 10.248.74.58;

    # Frontend
    location / {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    # Backend API
    location /api {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    # Upload endpoint
    location /upload {
        proxy_pass http://localhost:3000;
        client_max_body_size 500M;
    }
}
```

Enable and start:

```bash
sudo ln -s /etc/nginx/sites-available/forensic /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

Access dashboard at: `http://10.248.74.58`

## Troubleshooting

1. **Cannot fetch data**: Verify control plane URL and connectivity
2. **Upload fails**: Check `/tmp/forensic_store` permissions
3. **CORS errors**: Ensure backend CORS is configured
4. **Port conflicts**: Change PORT environment variable

## Performance Tips

- Set `NODE_ENV=production` for backend
- Use `npm run build` for React production build
- Enable Nginx caching for static assets
- Monitor database size in `/tmp`
