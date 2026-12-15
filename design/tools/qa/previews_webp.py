# PNG от previews.js → 1280×800 webp (изрязване „cover“ по средата).  python3 -I previews_webp.py <вход> <site/img>
import sys, os
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]
W, H = 1280, 800
for f in sorted(os.listdir(src)):
    if not f.endswith(".png"): continue
    im = Image.open(os.path.join(src, f)).convert("RGB")
    w, h = im.size; k = max(W / w, H / h)
    im = im.resize((round(w * k), round(h * k)), Image.LANCZOS)
    w, h = im.size; x, y = (w - W) // 2, (h - H) // 2
    im.crop((x, y, x + W, y + H)).save(os.path.join(dst, f[:-4] + ".webp"), "WEBP", quality=78, method=6)
    print(f[:-4])
