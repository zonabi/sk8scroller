import json, os, shutil, numpy as np
from PIL import Image
from lock import up
from lockb import buildB
from mark import pixel, SRC
from sheets import label, place, fit, B, YEL
O='final'; os.makedirs(O,exist_ok=True)
def tl(im,logo,x,y): im.alpha_composite(logo,(int(x),int(y)))
def screen(name):
    im=Image.open(B+name+'.png').convert('RGBA'); W,H=im.size; n='FINAL'
    if name=='desktop-crew':   tl(im,up(buildB(n,64),2),24,18)
    elif name=='port-crew':    tl(im,up(buildB(n,72),3),39,36)
    elif name=='land-crew':    tl(im,up(buildB(n,56),3),36,22)
    elif name=='desktop-loading': place(im,up(buildB(n,96),2),640,250)
    elif name=='port-loading': place(im,up(buildB(n,96),4),W/2,H*0.30)
    elif name=='intro@35.20':  place(im,up(buildB(n,96),2),640,125)
    return im
for n in ('desktop-crew','port-crew','land-crew','desktop-loading','port-loading','intro@35.20'):
    screen(n).convert('RGB').save(f"{O}/screen-{n.replace('@35.20','-title')}.png")
t=[fit(screen(x),720) for x in ('desktop-crew','port-crew','port-loading')]; u=[fit(screen(x),520) for x in ('intro@35.20','land-crew','desktop-loading')]
W=max(sum(i.width for i in t)+48,sum(i.width for i in u)+48); s=Image.new('RGBA',(W,44+720+520+36),(16,10,24,255))
s.alpha_composite(label('RETRO SK8  -  FINAL MOCKUPS',24,YEL),(12,10)); x=12
for i in t: s.alpha_composite(i,(x,44)); x+=i.width+12
x=12
for i in u: s.alpha_composite(i,(x,44+732)); x+=i.width+12
s.convert('RGB').save(f'{O}/retro-sk8-final-mockups.png'); print(s.size)
# the logo itself: one image pixel per logo pixel, transparent, at the sizes the mockups use
dims={}
for mw in (96,72,64,56):
    a=buildB('FINAL',mw); Image.fromarray(a).save(f'{O}/logo-{mw}.png'); dims[mw]=[a.shape[1],a.shape[0]]
a=buildB('FINAL',96); up(a,8).save(f'{O}/logo-96-x8-preview.png')
c=Image.new('RGBA',(a.shape[1]*8+160,a.shape[0]*8+160),(38,19,76,255)); c.alpha_composite(up(a,8),(80,80)); c.convert('RGB').save(f'{O}/retro-sk8-logo.png')
# the same as data: palette + rows, for drawing it in code
cols=sorted({tuple(p) for p in a.reshape(-1,4)},key=lambda p:(p[3]==0,-(p[0]+p[1]+p[2])))
key='.#abcdefghijklmnop'; pal={}; idx={}
for p in cols:
    ch='.' if p[3]==0 else key[1+len(pal)]; idx[p]=ch
    if p[3]: pal[ch]='#%02x%02x%02x'%p[:3]
rows=[''.join(idx[tuple(p)] for p in r) for r in a]
json.dump({'w':a.shape[1],'h':a.shape[0],'note':"'.' is transparent",'palette':pal,'rows':rows},open(f'{O}/logo-96.json','w'),indent=0)
# his mark alone on the grid (app icon, small spots)
for mw in (96,64,48):
    ink,fill=pixel(mw); h=ink.shape[0]; m=np.zeros((h,mw,4),np.uint8); m[ink]=(0x1a,0x10,0x26,255); m[fill]=(245,245,245,255); Image.fromarray(m).save(f'{O}/mark-{mw}.png')
shutil.copy(SRC,f'{O}/source-SK8-02c.png')
print(dims, pal)
