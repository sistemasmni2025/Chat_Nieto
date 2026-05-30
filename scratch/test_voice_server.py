import requests

CF_URL = "https://cool-behind-wolf-sim.trycloudflare.com"

print("Probing Cloudflare Tunnel URL...")
try:
    resp = requests.get(f"{CF_URL}/api/news", timeout=5)
    print(f"[OK] CF API Server Status: {resp.status_code}, Resp: {resp.text[:100]}")
except Exception as e:
    print(f"[FAIL] CF API Server failed: {e}")

try:
    # Let's try /health or /api/transcribe or whatever is available
    resp = requests.get(f"{CF_URL}/health", timeout=5)
    print(f"[OK] CF Voice Server Status: {resp.status_code}, Resp: {resp.text[:100]}")
except Exception as e:
    print(f"[FAIL] CF Voice Server failed: {e}")
