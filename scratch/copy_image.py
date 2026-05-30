import shutil
import os

src = r"C:\Users\SISTEMAS\.gemini\antigravity-ide\brain\785f86c4-57eb-4952-b119-da2a9ce26422\orbis_character_1779838404516.png"
dst = r"c:\Users\SISTEMAS\Documents\Antigravity Projects\Chat_Nieto\mobile\assets\orbis_character.png"

try:
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copy(src, dst)
    print("SUCCESS: Copied character image to assets")
except Exception as e:
    print("ERROR:", e)
