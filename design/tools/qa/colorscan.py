import re,sys,glob
files=[f for f in glob.glob('js/**/*.js',recursive=True) if not f.endswith(('en.js','palette.js','palette-metal.js'))]+['index.html']
pat=re.compile(r'(?:#|0x)([0-9a-fA-F]{6})\b')
for f in files:
  s=open(f,encoding='utf-8',errors='ignore').read()
  hits={}
  for m in pat.finditer(s):
    h=m.group(1);r,g,b=int(h[0:2],16),int(h[2:4],16),int(h[4:6],16)
    green= g>r+25 and g>b+15
    yellow= r>150 and g>120 and b<0.6*g and abs(r-g)<70 and r+g>300
    if green or yellow: hits.setdefault(h.lower(),0);hits[h.lower()]+=1
  if hits: print(f, sorted(hits.items(),key=lambda x:-x[1])[:12])
