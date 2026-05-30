import psycopg2

print("Connecting to DB on 172.16.71.208...")
try:
    conn = psycopg2.connect(
        user="ia_user",
        password="Mni#IA921016",
        host="172.16.71.208",
        port="5432",
        dbname="ia_nieto",
        connect_timeout=3
    )
    print("[OK] DB connected successfully!")
    conn.close()
except Exception as e:
    print(f"[FAIL] DB connection failed: {e}")
