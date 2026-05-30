import socket

print("Checking port 22 (SSH) on 172.16.71.208...")
s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
s.settimeout(3)
try:
    s.connect(("172.16.71.208", 22))
    print("[OK] SSH port 22 is OPEN!")
except Exception as e:
    print(f"[FAIL] SSH port 22 is CLOSED: {e}")
finally:
    s.close()
