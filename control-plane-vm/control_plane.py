#!/usr/bin/env python3
# filename: control_plane.py
# VM2: Control Plane (10.248.74.221)
# Run: python3 control_plane.py --bind 0.0.0.0 --port 5000 --agent http://10.248.74.229:8000/isolate

from flask import Flask, request, jsonify
from flask_cors import CORS
from collections import defaultdict, deque
import argparse
import time
import threading
import requests
import sqlite3
import os
from datetime import datetime

app = Flask(__name__)
CORS(app)  # Enable CORS for forensic dashboard

# Use home directory instead of /tmp to avoid disk I/O errors
DBPATH = os.path.expanduser("~/os-project/control_events.db")
AGENT_ISOLATE_ENDPOINT = None

# Detection parameters
WINDOW_SECONDS = 2
THRESHOLD_READS = 3
THRESHOLD_MPROTECT = 6

# In-memory structure: pid -> deque(timestamps)
events_window = defaultdict(lambda: deque())

# Track isolation requests
isolation_tracker = {}  # pid -> {"request_time": ts, "response_time": ts}

# Stats
stats = {
    "total_events_received": 0,
    "total_incidents": 0,
    "total_isolations_triggered": 0,
    "start_time": datetime.utcnow().isoformat()
}

def init_db():
    # Ensure directory exists
    db_dir = os.path.dirname(DBPATH)
    if not os.path.exists(db_dir):
        os.makedirs(db_dir, mode=0o755)
        print(f"[control] Created directory: {db_dir}")
    
    # If database exists with wrong permissions, remove it
    if os.path.exists(DBPATH):
        try:
            # Test if we can write to it
            test_conn = sqlite3.connect(DBPATH)
            test_conn.execute("SELECT 1")
            test_conn.close()
        except sqlite3.OperationalError as e:
            print(f"[control] ⚠️  Database has issues ({e}), removing: {DBPATH}")
            os.remove(DBPATH)
    
    conn = sqlite3.connect(DBPATH)
    c = conn.cursor()
    
    # Enhanced incidents table with timing data
    c.execute("""CREATE TABLE IF NOT EXISTS incidents(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pid INTEGER,
        host TEXT,
        comm TEXT,
        first_ts INTEGER,
        last_ts INTEGER,
        event_count INTEGER,
        score INTEGER,
        severity TEXT,
        action TEXT,
        attack_type TEXT,
        detection_time TEXT,
        isolation_request_time TEXT,
        isolation_response_time TEXT,
        isolation_latency_ms REAL,
        isolation_success INTEGER,
        created_at TEXT
    )""")
    
    # Raw events table for forensic analysis
    c.execute("""CREATE TABLE IF NOT EXISTS raw_events(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pid INTEGER,
        tgid INTEGER,
        host TEXT,
        comm TEXT,
        ts_ns INTEGER,
        type INTEGER,
        received_at TEXT
    )""")
    
    conn.commit()
    conn.close()
    
    # Set proper permissions (readable and writable by all users)
    if os.path.exists(DBPATH):
        os.chmod(DBPATH, 0o666)
        print(f"[control] ✅ Database initialized with proper permissions: {DBPATH}")

def calculate_severity(count, threshold):
    """Calculate severity based on how much threshold was exceeded"""
    if count >= threshold * 3:
        return "critical"
    elif count >= threshold * 2:
        return "high"
    elif count >= threshold * 1.5:
        return "medium"
    else:
        return "low"

def get_attack_type(event_type):
    """Map event type to attack name"""
    attack_types = {
        1: "Memory Read Attack (process_vm_readv)",
        2: "Memory Protection Attack (mprotect)"
    }
    return attack_types.get(event_type, "Unknown")

@app.route("/events", methods=["POST"])
def events_ingest():
    data = request.get_json(force=True)
    evs = data.get("events", [])
    results = []
    
    stats["total_events_received"] += len(evs)
    
    # Store raw events for forensic analysis
    conn = sqlite3.connect(DBPATH, timeout=10.0)
    c = conn.cursor()
    
    for e in evs:
        pid = int(e.get("pid"))
        tgid = int(e.get("tgid", pid))
        ts_ns = int(e.get("ts_ns"))
        typ = int(e.get("type"))
        host = e.get("host", "unknown")
        comm = e.get("comm", "unknown")
        
        # Store raw event
        c.execute(
            "INSERT INTO raw_events(pid,tgid,host,comm,ts_ns,type,received_at) VALUES(?,?,?,?,?,?,?)",
            (pid, tgid, host, comm, ts_ns, typ, datetime.utcnow().isoformat())
        )
        
        # Process based on type
        if typ == 1:  # process_vm_readv
            now_s = ts_ns / 1e9
            dq = events_window[pid]
            dq.append(now_s)
            
            # Drop old events outside window
            cutoff = now_s - WINDOW_SECONDS
            while dq and dq[0] < cutoff:
                dq.popleft()
            
            count = len(dq)
            
            if count >= THRESHOLD_READS:
                # Attack detected!
                severity = calculate_severity(count, THRESHOLD_READS)
                attack_type = get_attack_type(typ)
                
                print(f"[control] 🚨 ATTACK DETECTED: pid={pid} host={host} count={count} severity={severity}")
                
                # IMPORTANT: Commit and close connection BEFORE nested DB calls
                conn.commit()
                conn.close()
                
                # Record incident (opens new connection)
                detection_time = datetime.utcnow()
                incident_id = record_incident(
                    pid, host, comm, count, severity, attack_type, detection_time
                )
                
                # Trigger isolation (opens new connection)
                isolation_result = trigger_isolation(pid, host, comm, incident_id)
                
                results.append({
                    "pid": pid,
                    "count": count,
                    "severity": severity,
                    "action": "isolation_triggered" if isolation_result["ok"] else "isolation_failed",
                    "incident_id": incident_id
                })
                
                # Return immediately to avoid double-close
                return jsonify({"ok": True, "results": results})
            else:
                results.append({
                    "pid": pid,
                    "count": count,
                    "action": "monitoring"
                })
        
        elif typ == 2:  # mprotect (future enhancement)
            # Could implement similar logic for mprotect attacks
            results.append({
                "pid": pid,
                "type": "mprotect",
                "action": "logged"
            })
    
    conn.commit()
    conn.close()
    
    return jsonify({"ok": True, "results": results})

def record_incident(pid, host, comm, event_count, severity, attack_type, detection_time):
    """Record incident to database"""
    conn = sqlite3.connect(DBPATH, timeout=10.0)
    c = conn.cursor()
    
    now = datetime.utcnow().isoformat()
    first_ts = int(time.time())
    score = event_count  # Simple scoring: count of events
    
    c.execute("""
        INSERT INTO incidents(
            pid, host, comm, first_ts, last_ts, event_count, score, severity, 
            action, attack_type, detection_time, created_at
        ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)
    """, (
        pid, host, comm, first_ts, first_ts, event_count, score, severity,
        "triggered", attack_type, detection_time.isoformat(), now
    ))
    
    incident_id = c.lastrowid
    conn.commit()
    conn.close()
    
    stats["total_incidents"] += 1
    return incident_id

def trigger_isolation(pid, host, comm, incident_id):
    """Call agent to isolate the malicious process"""
    if not AGENT_ISOLATE_ENDPOINT:
        return {"ok": False, "error": "No agent endpoint configured"}
    
    request_time = time.time()
    isolation_tracker[pid] = {"request_time": request_time}
    
    try:
        resp = requests.post(
            AGENT_ISOLATE_ENDPOINT,
            json={"pid": pid, "reason": f"high_read_burst (count threshold exceeded)"},
            timeout=30
        )
        
        response_time = time.time()
        latency_ms = (response_time - request_time) * 1000
        
        isolation_tracker[pid]["response_time"] = response_time
        isolation_tracker[pid]["latency_ms"] = latency_ms
        
        success = resp.status_code == 200
        
        # Update incident with isolation timing
        conn = sqlite3.connect(DBPATH, timeout=10.0)
        c = conn.cursor()
        c.execute("""
            UPDATE incidents 
            SET isolation_request_time=?, isolation_response_time=?, 
                isolation_latency_ms=?, isolation_success=?
            WHERE id=?
        """, (
            datetime.fromtimestamp(request_time).isoformat(),
            datetime.fromtimestamp(response_time).isoformat(),
            latency_ms,
            1 if success else 0,
            incident_id
        ))
        conn.commit()
        conn.close()
        
        stats["total_isolations_triggered"] += 1
        
        print(f"[control] Isolation response: {resp.status_code} (latency: {latency_ms:.2f}ms)")
        
        return {"ok": success, "latency_ms": latency_ms, "status": resp.status_code}
        
    except Exception as ex:
        print(f"[control] Isolation call failed: {ex}")
        
        # Update incident with failure
        conn = sqlite3.connect(DBPATH, timeout=10.0)
        c = conn.cursor()
        c.execute("""
            UPDATE incidents 
            SET isolation_request_time=?, isolation_success=0
            WHERE id=?
        """, (datetime.fromtimestamp(request_time).isoformat(), incident_id))
        conn.commit()
        conn.close()
        
        return {"ok": False, "error": str(ex)}

@app.route("/incidents", methods=["GET"])
def list_incidents():
    """List all incidents with full details"""
    limit = request.args.get("limit", 100, type=int)
    severity = request.args.get("severity", None)
    host = request.args.get("host", None)
    
    conn = sqlite3.connect(DBPATH, timeout=10.0)
    c = conn.cursor()
    
    query = """
        SELECT id, pid, host, comm, first_ts, last_ts, event_count, score, severity,
               action, attack_type, detection_time, isolation_request_time,
               isolation_response_time, isolation_latency_ms, isolation_success, created_at
        FROM incidents
        WHERE 1=1
    """
    params = []
    
    if severity:
        query += " AND severity=?"
        params.append(severity)
    
    if host:
        query += " AND host=?"
        params.append(host)
    
    query += " ORDER BY id DESC LIMIT ?"
    params.append(limit)
    
    c.execute(query, params)
    rows = c.fetchall()
    conn.close()
    
    out = []
    for r in rows:
        out.append({
            "id": r[0],
            "pid": r[1],
            "host": r[2],
            "comm": r[3],
            "first_ts": r[4],
            "last_ts": r[5],
            "event_count": r[6],
            "score": r[7],
            "severity": r[8],
            "action": r[9],
            "attack_type": r[10],
            "detection_time": r[11],
            "isolation_request_time": r[12],
            "isolation_response_time": r[13],
            "isolation_latency_ms": r[14],
            "isolation_success": r[15],
            "created_at": r[16]
        })
    
    return jsonify(out)

@app.route("/stats", methods=["GET"])
def get_stats():
    """Get control plane statistics"""
    conn = sqlite3.connect(DBPATH, timeout=10.0)
    c = conn.cursor()
    
    # Get incident breakdown by severity
    c.execute("SELECT severity, COUNT(*) FROM incidents GROUP BY severity")
    severity_counts = dict(c.fetchall())
    
    # Get unique hosts
    c.execute("SELECT COUNT(DISTINCT host) FROM incidents")
    unique_hosts = c.fetchone()[0]
    
    # Get average isolation latency
    c.execute("SELECT AVG(isolation_latency_ms) FROM incidents WHERE isolation_latency_ms IS NOT NULL")
    avg_latency = c.fetchone()[0] or 0
    
    # Get successful isolations
    c.execute("SELECT COUNT(*) FROM incidents WHERE isolation_success=1")
    successful_isolations = c.fetchone()[0]
    
    conn.close()
    
    return jsonify({
        **stats,
        "severity_breakdown": severity_counts,
        "unique_hosts": unique_hosts,
        "avg_isolation_latency_ms": avg_latency,
        "successful_isolations": successful_isolations
    })

@app.route("/events/raw", methods=["GET"])
def get_raw_events():
    """Get raw events for forensic analysis"""
    limit = request.args.get("limit", 500, type=int)
    pid = request.args.get("pid", None, type=int)
    
    conn = sqlite3.connect(DBPATH, timeout=10.0)
    c = conn.cursor()
    
    query = "SELECT id, pid, tgid, host, comm, ts_ns, type, received_at FROM raw_events WHERE 1=1"
    params = []
    
    if pid:
        query += " AND pid=?"
        params.append(pid)
    
    query += " ORDER BY ts_ns DESC LIMIT ?"
    params.append(limit)
    
    c.execute(query, params)
    rows = c.fetchall()
    conn.close()
    
    events = []
    for r in rows:
        events.append({
            "id": r[0],
            "pid": r[1],
            "tgid": r[2],
            "host": r[3],
            "comm": r[4],
            "ts_ns": r[5],
            "type": r[6],
            "received_at": r[7]
        })
    
    return jsonify(events)

@app.route("/health", methods=["GET"])
def health():
    """Health check endpoint"""
    return jsonify({
        "status": "running",
        "stats": stats,
        "window_seconds": WINDOW_SECONDS,
        "threshold_reads": THRESHOLD_READS
    })

@app.route("/clear", methods=["POST"])
def clear_data():
    """Clear all incidents and raw events - use before demo"""
    try:
        conn = sqlite3.connect(DBPATH, timeout=10.0)
        c = conn.cursor()
        
        # Delete all data
        c.execute("DELETE FROM incidents")
        c.execute("DELETE FROM raw_events")
        
        incidents_deleted = c.rowcount
        
        conn.commit()
        conn.close()
        
        # Reset in-memory structures
        events_window.clear()
        isolation_tracker.clear()
        stats["total_events_received"] = 0
        stats["total_incidents"] = 0
        stats["total_isolations_triggered"] = 0
        stats["start_time"] = datetime.utcnow().isoformat()
        
        print("[control] 🗑️  All data cleared - ready for new demo")
        
        return jsonify({
            "ok": True,
            "message": "All data cleared successfully",
            "incidents_deleted": incidents_deleted
        })
    except Exception as e:
        return jsonify({
            "ok": False,
            "error": str(e)
        }), 500

def main():
    global AGENT_ISOLATE_ENDPOINT
    
    parser = argparse.ArgumentParser()
    parser.add_argument("--bind", default="0.0.0.0")
    parser.add_argument("--port", default=5000, type=int)
    parser.add_argument("--agent", required=True, help="Agent isolate endpoint (e.g. http://10.248.74.229:8000/isolate)")
    args = parser.parse_args()
    
    AGENT_ISOLATE_ENDPOINT = args.agent
    
    print("[control] Initializing Control Plane")
    print(f"[control] Agent endpoint: {AGENT_ISOLATE_ENDPOINT}")
    print(f"[control] Detection window: {WINDOW_SECONDS}s")
    print(f"[control] Threshold: {THRESHOLD_READS} events")
    
    init_db()
    
    print(f"[control] Starting on {args.bind}:{args.port}")
    app.run(host=args.bind, port=args.port)

if __name__ == "__main__":
    main()
