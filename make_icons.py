from PIL import Image
import os

src = r"C:\Users\Rudra\.gemini\antigravity-ide\brain\64fabe0e-0b6f-49a8-bd6d-96d16ce4ff41\tracker_icon_1792140027970.jpg"
out_dir = r"C:\Users\Rudra\Documents\Projects\Tracker\frontend\public\icons"
os.makedirs(out_dir, exist_ok=True)

img = Image.open(src).convert("RGBA")
img.resize((512, 512), Image.LANCZOS).save(os.path.join(out_dir, "icon-512.png"))
img.resize((192, 192), Image.LANCZOS).save(os.path.join(out_dir, "icon-192.png"))
print("Icons saved to", out_dir)
