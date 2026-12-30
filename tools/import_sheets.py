from pathlib import Path
from PIL import Image,ImageFilter
root=Path(__file__).resolve().parents[1]
out=root/'public/muses'
import sys
folder=Path(sys.argv[1])
def build(k,file):
 src=Image.open(file)
 print(k,file.name,src.size,src.mode,flush=True)
 if src.mode=="RGB":
  import numpy as np
  from scipy.ndimage import binary_propagation
  rgb=np.asarray(src)
  bg=rgb.min(2)>208
  seeds=np.zeros_like(bg)
  seeds[::512,:]=True
  seeds[:,::512]=True
  mask=binary_propagation(bg&seeds,mask=bg)
  src.putalpha(Image.fromarray(np.where(mask,0,255).astype('uint8')))
 assert src.mode=='RGBA'  and src.size==(3072,3072)
 def cell(n):
  x=n%6*512;y=n//6*512
  f=src.crop((x,y,x+512,y+512))
  alpha=f.getchannel('A').point(lambda v:0 if v<25 else min(255,int(v*1.1)))
  if k==10 and n<26:alpha=alpha.filter(ImageFilter.MinFilter(5))
  f=f.convert('RGB').filter(ImageFilter.UnsharpMask(1,95,4))
  f.putalpha(alpha)
  if n>=26:return f
  mask=alpha.point(lambda v:255 if v>220 else 0)
  bottom=(mask.getbbox() or (0,0,512,490))[3]
  canvas=Image.new('RGBA',(544,544))
  canvas.alpha_composite(f,(16,508-bottom))
  if '--partners-only' in sys.argv:return canvas
  if n==0:
   f.save(out/f'{k}-full.png')
   canvas.crop((102,0,465,363)).save(out/f'{k}-avatar.png')
  return canvas.resize((192,192),Image.Resampling.LANCZOS)
 # Keep native resolution for the collection and plaza.
 if '--partners-only' in sys.argv:
  sheet=Image.new('RGBA',(544*4,544*4))
  poses=[0,1,2,3,4,5,9,10,11,12,13,14,3 if k in (1,2) else 24,25]
  for j,n in enumerate(poses):
   sheet.paste(cell(n),(544*(j%4),544*(j//4)))
  sheet.save(out/f'{k}-partner.webp',quality=95,method=4)
  return
 cell(0)
 if '--portraits-only' in sys.argv:return
 frames=list(map(cell,range(36)))
 tracks=[[0]*7+[1]*3+[2,3,2,4,5,5],[6]*3+[7]*3+[8]*3+[7]*3,
  [12]*4+[13]*4+[14]*4]+[[i]*5+[i+1]*6+[i+2]*5 for i in (15,18,21)]+[[24]*16,[25]*16, [9,10,11]]
 atlas=Image.new('RGBA',(2304,2304))
 for n,i in enumerate(sum(tracks,[])):
  atlas.paste(frames[i],(192*(n%12),192*(n//12)))
 for i in range(10):
  atlas.paste(frames[i+26].resize((192,192),Image.Resampling.LANCZOS),(192*i,2112))
 if k in (1,2):
  win=frames[3]
  for n in range(94,104):atlas.paste(win,(192*(n%12),192*(n//12)))
 else:win=frames[24]
 win.save(out/f'{k}-win.png')
 frames[25].save(out/f'{k}-loss.png')
 atlas.save(out/f'{k}-atlas.png')

for k,name in enumerate('DeepSeek GPT Claude Gemini Grok Kimi Qwen GLM MiniMax 豆包 DoubaoFrog'.split()):
 if "--frog-only" in sys.argv and k!=10:continue
 if k==1 and list(folder.glob("GPTRegal-imgtask*.png")):name="GPTRegal"
 if "--gpt-only" in sys.argv and k!=1:continue
 if k==2 and list(folder.glob("ClaudeRegal-imgtask*.png")):name="ClaudeRegal"
 if "--claude-only" in sys.argv and k!=2:continue
 files=list(folder.glob(name+'-imgtask*.png'))
 if len(files)==1:build(k,files[0])
