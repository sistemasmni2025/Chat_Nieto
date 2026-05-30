import requests

OLLAMA = "http://172.16.71.208:11434"

print("Probing Ollama...")
try:
    resp = requests.get(f"{OLLAMA}/api/tags", timeout=3)
    print(f"[OK] Ollama Status: {resp.status_code}, Resp: {resp.text[:200]}")
except Exception as e:
    print(f"[FAIL] Ollama failed: {e}")
