"""Build the self-contained 3D previs: inlines three.js r128 and the app screenshot."""
import base64, pathlib, sys
here = pathlib.Path(__file__).parent
three = pathlib.Path(sys.argv[1]).read_text()
img = base64.b64encode((here.parent / 'refs' / '26_app_screen.jpg').read_bytes()).decode()
src = (here / 'previs.src.html').read_text()
out = src.replace('/*__THREE__*/', three).replace('/*__IMG__*/', 'data:image/jpeg;base64,' + img)
(here / 'PhysioNova-previs-v3.html').write_text(out)
print('ok', len(out))
