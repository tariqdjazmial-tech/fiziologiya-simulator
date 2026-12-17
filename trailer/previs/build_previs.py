"""Build a self-contained previs page: inlines three.js r128 and the app screenshot.
Usage: python3 build_previs.py <three.min.js> [src.html] [out.html]"""
import base64, pathlib, sys
here = pathlib.Path(__file__).parent
three = pathlib.Path(sys.argv[1]).read_text()
src_name = sys.argv[2] if len(sys.argv) > 2 else 'previs.src.html'
out_name = sys.argv[3] if len(sys.argv) > 3 else 'PhysioNova-previs-v3.html'
img = base64.b64encode((here.parent / 'refs' / '26_app_screen.jpg').read_bytes()).decode()
src = (here / src_name).read_text()
out = src.replace('/*__THREE__*/', three).replace('/*__IMG__*/', 'data:image/jpeg;base64,' + img)
(here / out_name).write_text(out)
print('ok', out_name, len(out))
