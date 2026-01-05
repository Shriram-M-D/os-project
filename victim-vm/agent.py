#!/usr/bin/env python3
# filename: agent.py
# VM1: Victim Agent (10.248.74.229)
# Run as root: sudo python3 agent.py --cp http://10.248.74.221:5000/events --forensic http://10.248.74.58:3000/upload

from bcc import BPF
from flask import Flask, request, jsonify
import ctypes as ct
import time
import requests
import threading
import argparse
import os
import subprocess
import json
import sqlite3
from datetime import datetime
import socket

# ===================== eBPF PROGRAM =====================
bpf_text = r"""
#include <uapi/linux/ptrace.h>

struct mem_event {
    u32 pid;
    u32 tgid;
    u64 ts;
    u32 type;   // 1 = process_vm_readv, 2 = mprotect
    char comm[16];
};

BPF_PERF_OUTPUT(events);

TRACEPOINT_PROBE(syscalls, sys_enter_process_vm_readv) {
    struct mem_event ev = {};
    u64 id = bpf_get_current_pid_tgid();
    ev.pid = id >> 32;
    ev.tgid = (u32)id;
    ev.ts = bpf_ktime_get_ns();
    ev.type = 1;
    bpf_get_current_comm(&ev.comm, sizeof(ev.comm));
    events.perf_submit(args, &ev, sizeof(ev));
    return 0;
}

TRACEPOINT_PROBE(syscalls, sys_enter_mprotect) {
    struct mem_event ev = {};
    u64 id = bpf_get_current_pid_tgid();
    ev.pid = id >> 32;
    ev.tgid = (u32)id;
    ev.ts = bpf_ktime_get_ns();
    ev.type = 2;
    bpf_get_current_comm(&ev.comm, sizeof(ev.comm));
    events.perf_submit(args, &ev, sizeof(ev));
    return 0;
}
"""

# ===================== PYTHON STRUCT (MATCHES C EXACTLY) =====================
class MemEvent(ct.Structure):
    _fields_ = [
        ("pid", ct.c_uint),
        ("tgid", ct.c_uint),
        ("ts", ct.c_ulonglong),
        ("type", ct.c_uint),
        ("comm", ct.c_char * 16),
    ]

# ===================== FLASK + GLOBALS =====================
app = Flask(__name__)
CP_URL = None
FOR_URL = None
DBPATH = "/tmp/agent_events.db"
HOSTNAME = socket.gethostname()

# Stats
stats = {
    "events_captured": 0,
    "events_sent": 0,
    "isolations_performed": 0,
    "start_time": datetime.utcnow().isoformat()
}

# ===================== DATABASE =====================
def init_db():
    conn = sqlite3.connect(DBPATH)
    c = conn.cursor()
    c.execute("""
        CREATE TABLE IF NOT EXISTS events(
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            pid INTEGER,
            tgid INTEGER,
            ts INTEGER,
            type INTEGER,
            comm TEXT,
            sent INTEGER DEFAULT 0,
            created_at TEXT
        )
    """)
    c.execute("""
        CREATE TABLE IF NOT EXISTS isolations(
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            pid INTEGER,
            reason TEXT,
            core_path TEXT,
            isolation_ts TEXT,
            success INTEGER
        )
    """)
    conn.commit()
    conn.close()

def save_event(ev):
    conn = sqlite3.connect(DBPATH)
    c = conn.cursor()
    c.execute(
        "INSERT INTO events(pid,tgid,ts,type,comm,created_at) VALUES(?,?,?,?,?,?)",
        (ev.pid, ev.tgid, ev.ts, ev.type, ev.comm.decode('utf-8', 'ignore'), datetime.utcnow().isoformat())
    )
    conn.commit()
    conn.close()
    stats["events_captured"] += 1

# ===================== PERF CALLBACK =====================
def handle_event(cpu, data, size):
    ev = ct.cast(data, ct.POINTER(MemEvent)).contents
    save_event(ev)
    print(f"[eBPF] pid={ev.pid} comm={ev.comm.decode('utf-8', 'ignore')} type={ev.type}")

# ===================== EVENT SENDER =====================
def sender_loop():
    while True:
        try:
            conn = sqlite3.connect(DBPATH)
            c = conn.cursor()
            c.execute("SELECT id,pid,tgid,ts,type,comm FROM events WHERE sent=0 LIMIT 100")
            rows = c.fetchall()

            if rows:
                payload = []
                ids = []
                for r in rows:
                    eid, pid, tgid, ts, typ, comm = r
                    payload.append({
                        "pid": pid,
                        "tgid": tgid,
                        "ts_ns": ts,
                        "type": typ,
                        "comm": comm,
                        "host": HOSTNAME
                    })
                    ids.append(eid)

                try:
                    r = requests.post(CP_URL, json={"events": payload}, timeout=5)
                    if r.status_code == 200:
                        c.executemany(
                            "UPDATE events SET sent=1 WHERE id=?",
                            [(i,) for i in ids]
                        )
                        conn.commit()
                        stats["events_sent"] += len(ids)
                        print(f"[sender] sent {len(ids)} events to control plane")
                except Exception as e:
                    print("[sender] error:", e)

            conn.close()
        except Exception as e:
            print("[sender] db error:", e)

        time.sleep(1)

# ===================== ISOLATION =====================
def isolate_process(pid, reason="suspicious"):
    isolation_start = time.time()
    pid = int(pid)
    
    if pid <= 1:
        return {"ok": False, "error": "invalid pid"}

    ts = datetime.utcnow().strftime("%Y%m%dT%H%M%SZ")
    core_prefix = f"/tmp/snapshot_pid{pid}_{ts}"
    success = False
    core_file = None

    try:
        # Stop process
        os.kill(pid, 19)  # SIGSTOP
        print(f"[isolation] Stopped PID {pid}")
        time.sleep(0.1)

        # Create core dump
        try:
            subprocess.check_output(
                ["gcore", "-o", core_prefix, str(pid)],
                stderr=subprocess.STDOUT,
                timeout=30
            )
        except:
            try:
                subprocess.check_output(
                    ["gdb", "--batch", "--pid", str(pid), "-ex", f"gcore {core_prefix}"],
                    stderr=subprocess.STDOUT,
                    timeout=60
                )
            except Exception as e:
                print(f"[isolation] Core dump failed: {e}")
                raise

        # Find created core file
        corefiles = [f for f in os.listdir("/tmp") if f.startswith(os.path.basename(core_prefix))]
        if not corefiles:
            raise Exception("Core dump not created")
        
        corefiles.sort(key=lambda f: os.path.getmtime("/tmp/"+f), reverse=True)
        core_file = "/tmp/" + corefiles[0]

        # Upload to forensic server
        upload_snapshot(core_file, pid, reason, isolation_start)
        
        success = True
        stats["isolations_performed"] += 1
        
        # Record isolation
        conn = sqlite3.connect(DBPATH)
        c = conn.cursor()
        c.execute(
            "INSERT INTO isolations(pid,reason,core_path,isolation_ts,success) VALUES(?,?,?,?,?)",
            (pid, reason, core_file, datetime.utcnow().isoformat(), 1)
        )
        conn.commit()
        conn.close()
        
        isolation_time = time.time() - isolation_start
        print(f"[isolation] Successfully isolated PID {pid} in {isolation_time:.2f}s")
        
        return {
            "ok": True,
            "pid": pid,
            "core_file": core_file,
            "isolation_time_ms": isolation_time * 1000
        }

    except Exception as e:
        # Try to resume process
        try:
            os.kill(pid, 18)  # SIGCONT
        except:
            pass
        
        # Record failed isolation
        conn = sqlite3.connect(DBPATH)
        c = conn.cursor()
        c.execute(
            "INSERT INTO isolations(pid,reason,core_path,isolation_ts,success) VALUES(?,?,?,?,?)",
            (pid, reason, None, datetime.utcnow().isoformat(), 0)
        )
        conn.commit()
        conn.close()
        
        return {"ok": False, "error": str(e), "pid": pid}

def upload_snapshot(path, pid, reason, isolation_start_time):
    try:
        files = {"file": open(path, "rb")}
        meta = json.dumps({
            "pid": pid,
            "host": HOSTNAME,
            "reason": reason,
            "timestamp": datetime.utcnow().isoformat(),
            "file_size": os.path.getsize(path),
            "isolation_start": isolation_start_time
        })
        resp = requests.post(FOR_URL, files=files, data={"meta": meta}, timeout=120)
        print(f"[upload] Snapshot uploaded: {resp.status_code}")
    except Exception as e:
        print(f"[upload] Failed to upload snapshot: {e}")

# ===================== FLASK ENDPOINTS =====================
@app.route("/isolate", methods=["POST"])
def isolate():
    data = request.json
    return jsonify(isolate_process(data["pid"], data.get("reason", "suspicious")))

@app.route("/health", methods=["GET"])
def health():
    conn = sqlite3.connect(DBPATH)
    c = conn.cursor()
    c.execute("SELECT COUNT(*) FROM events")
    total_events = c.fetchone()[0]
    c.execute("SELECT COUNT(*) FROM events WHERE sent=1")
    sent_events = c.fetchone()[0]
    conn.close()
    
    return jsonify({
        "status": "running",
        "hostname": HOSTNAME,
        "stats": {
            **stats,
            "total_events_db": total_events,
            "sent_events_db": sent_events,
            "pending_events": total_events - sent_events
        }
    })

@app.route("/stats", methods=["GET"])
def get_stats():
    return jsonify(stats)

# ===================== MAIN =====================
def main():
    global CP_URL, FOR_URL

    parser = argparse.ArgumentParser()
    parser.add_argument("--cp", required=True, help="Control plane events endpoint")
    parser.add_argument("--forensic", required=True, help="Forensic server upload endpoint")
    parser.add_argument("--bind", default="0.0.0.0")
    parser.add_argument("--port", default=8000, type=int)
    args = parser.parse_args()

    CP_URL = args.cp
    FOR_URL = args.forensic

    print(f"[agent] Starting on {HOSTNAME}")
    print(f"[agent] Control Plane: {CP_URL}")
    print(f"[agent] Forensic Server: {FOR_URL}")

    init_db()

    # Load eBPF
    b = BPF(text=bpf_text)
    b["events"].open_perf_buffer(handle_event)

    # Start background threads
    threading.Thread(target=sender_loop, daemon=True).start()
    threading.Thread(target=lambda: app.run(host=args.bind, port=args.port), daemon=True).start()

    print("[agent] eBPF probes attached - monitoring syscalls")
    print(f"[agent] Flask API running on {args.bind}:{args.port}")
    
    # Main loop
    while True:
        try:
            b.perf_buffer_poll(timeout=1000)
        except KeyboardInterrupt:
            print("[agent] Shutting down...")
            break

if __name__ == "__main__":
    main()
