#!/usr/bin/env python3
"""
Attack Simulator for Testing Memory Attack Detection System
Run on Victim VM to trigger detection
"""

import os
import sys
import time
import ctypes
import signal

def print_banner():
    print("""
╔═══════════════════════════════════════════════════════════╗
║     Memory Attack Simulator - Testing Tool               ║
║     Triggers process_vm_readv syscalls                    ║
╚═══════════════════════════════════════════════════════════╝
    """)

def simulate_attack(intensity='medium', duration=10):
    """
    Simulate memory read attack by repeatedly calling process_vm_readv
    
    intensity: 'low' (2 calls/sec), 'medium' (5 calls/sec), 'high' (10 calls/sec)
    duration: seconds to run attack
    """
    
    intensities = {
        'low': (2, 0.5),      # 2 calls/sec
        'medium': (5, 0.2),   # 5 calls/sec (triggers detection)
        'high': (10, 0.1)     # 10 calls/sec
    }
    
    if intensity not in intensities:
        print(f"Invalid intensity. Choose: {list(intensities.keys())}")
        return
    
    calls_per_sec, delay = intensities[intensity]
    total_calls = calls_per_sec * duration
    
    print(f"\n[*] Attack Configuration:")
    print(f"    Intensity: {intensity.upper()}")
    print(f"    Rate: {calls_per_sec} calls/second")
    print(f"    Duration: {duration} seconds")
    print(f"    Total calls: {total_calls}")
    print(f"\n[*] Starting attack simulation...")
    
    # Create target process
    target_pid = os.fork()
    
    if target_pid == 0:
        # Child process - just sleep
        signal.signal(signal.SIGTERM, lambda s, f: sys.exit(0))
        time.sleep(duration + 5)
        sys.exit(0)
    
    # Parent process - perform attack
    print(f"[+] Target PID: {target_pid}")
    print(f"[+] Triggering {intensity} intensity attack...\n")
    
    libc = ctypes.CDLL("libc.so.6")
    
    try:
        for i in range(int(total_calls)):
            try:
                # Trigger process_vm_readv syscall
                # This will fail but that's OK - we just need the syscall to fire
                iovec = (ctypes.c_void_p * 1)()
                libc.process_vm_readv(target_pid, iovec, 1, iovec, 1, 0)
            except Exception as e:
                pass  # Expected to fail
            
            if (i + 1) % calls_per_sec == 0:
                seconds_elapsed = (i + 1) // calls_per_sec
                print(f"    [{seconds_elapsed}s] {i + 1} calls executed...")
            
            time.sleep(delay)
        
        print(f"\n[✓] Attack simulation complete!")
        print(f"[*] Total calls executed: {total_calls}")
        print(f"\n[!] Check the forensic dashboard for detection:")
        print(f"    - Should trigger at threshold (≥3 events in 2s window)")
        print(f"    - Medium/High intensity WILL trigger detection")
        print(f"    - Process should be isolated if detection active")
        
    except KeyboardInterrupt:
        print(f"\n[!] Attack interrupted by user")
    
    finally:
        # Clean up target process
        try:
            os.kill(target_pid, signal.SIGTERM)
            os.waitpid(target_pid, 0)
            print(f"[*] Cleaned up target process {target_pid}")
        except:
            pass

def continuous_attack(calls_per_burst=5, burst_interval=3):
    """
    Continuous attack mode - keeps triggering detection
    calls_per_burst: number of rapid calls in each burst
    burst_interval: seconds between bursts
    """
    print(f"\n[*] Continuous Attack Mode")
    print(f"    Burst size: {calls_per_burst} calls")
    print(f"    Interval: {burst_interval} seconds")
    print(f"    Press Ctrl+C to stop\n")
    
    libc = ctypes.CDLL("libc.so.6")
    
    # Create persistent target
    target_pid = os.fork()
    
    if target_pid == 0:
        signal.signal(signal.SIGTERM, lambda s, f: sys.exit(0))
        while True:
            time.sleep(1)
    
    print(f"[+] Target PID: {target_pid}")
    print(f"[+] Starting continuous attacks...\n")
    
    try:
        burst_count = 0
        while True:
            burst_count += 1
            print(f"[→] Burst #{burst_count} - Firing {calls_per_burst} calls...")
            
            for i in range(calls_per_burst):
                try:
                    iovec = (ctypes.c_void_p * 1)()
                    libc.process_vm_readv(target_pid, iovec, 1, iovec, 1, 0)
                except:
                    pass
                time.sleep(0.1)
            
            print(f"    Waiting {burst_interval}s for next burst...")
            time.sleep(burst_interval)
            
    except KeyboardInterrupt:
        print(f"\n[!] Continuous attack stopped")
    finally:
        try:
            os.kill(target_pid, signal.SIGTERM)
            os.waitpid(target_pid, 0)
        except:
            pass

if __name__ == "__main__":
    if os.geteuid() != 0:
        print("[!] This script requires root privileges")
        print("    Run with: sudo python3 attack_simulator.py")
        sys.exit(1)
    
    print_banner()
    
    if len(sys.argv) > 1:
        mode = sys.argv[1].lower()
        
        if mode == "continuous":
            continuous_attack()
        elif mode in ['low', 'medium', 'high']:
            duration = int(sys.argv[2]) if len(sys.argv) > 2 else 10
            simulate_attack(intensity=mode, duration=duration)
        else:
            print("Usage:")
            print("  sudo python3 attack_simulator.py [mode] [duration]")
            print("\nModes:")
            print("  low         - 2 calls/sec (below threshold)")
            print("  medium      - 5 calls/sec (TRIGGERS DETECTION)")
            print("  high        - 10 calls/sec (TRIGGERS DETECTION)")
            print("  continuous  - Repeated bursts until stopped")
            print("\nExamples:")
            print("  sudo python3 attack_simulator.py medium 15")
            print("  sudo python3 attack_simulator.py high 5")
            print("  sudo python3 attack_simulator.py continuous")
            sys.exit(1)
    else:
        # Default: medium intensity for 10 seconds
        print("[*] Using default: MEDIUM intensity, 10 seconds")
        print("[*] This WILL trigger detection (≥3 events in 2s)\n")
        time.sleep(2)
        simulate_attack(intensity='medium', duration=10)
