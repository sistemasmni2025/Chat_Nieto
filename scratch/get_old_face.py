import subprocess

try:
    content = subprocess.check_output(
        ["git", "show", "HEAD:mobile/src/components/OrbisFace.js"],
        stderr=subprocess.STDOUT
    ).decode("utf-8")
    with open("mobile/src/components/OrbisFace.js.backup", "w", encoding="utf-8") as f:
        f.write(content)
    print("SUCCESS: Wrote old OrbisFace.js to backup")
except Exception as e:
    print("ERROR:", e)
