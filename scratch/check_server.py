import urllib.request
import json

try:
    with urllib.request.urlopen("http://172.16.71.208:8005/health", timeout=5) as response:
        html = response.read().decode('utf-8')
        print("SERVER STATUS:", html)
except Exception as e:
    print("SERVER STATUS ERROR:", e)
