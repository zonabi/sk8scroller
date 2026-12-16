import json, numpy as np
from PIL import Image
from lock import up
from lockb import buildB, V8 as _V8, V3, V4, V5, V6, V7
V8={**_V8,**V3,**V4,**V5,**V6,**V7}
from sheets import label, place, fit, B, YEL, WHITE
def tl(im,logo,x,y): im.alpha_composite(logo,(int(x),int(y)))
def screen(name,n):
    im=Image.open(B+name+'.png').convert('RGBA'); W,H=im.size
    if name.startswith('desktop-crew'):   tl(im,up(buildB(n,64),2),14,10)
    elif name.startswith('port-crew'):    tl(im,up(buildB(n,72),3),24,24)
    elif name=='land-crew':    tl(im,up(buildB(n,56),3),20,12)
    elif name=='desktop-loading': place(im,up(buildB(n,96),2),640,250)
    elif name=='port-loading': place(im,up(buildB(n,96),4),W/2,H*0.30)
    elif name=='intro@35.20':  place(im,up(buildB(n,96),2),640,125)
    return im
def rows(names,out,h=450):
    tiles=[[fit(screen(s,n),h) for s in ('desktop-crew','port-crew','port-loading','intro@35.20','land-crew','desktop-loading')] for n in names]
    W=sum(t.width for t in tiles[0])+12*6; H=(h+44)*len(names)+12
    s=Image.new('RGBA',(W,H),(16,10,24,255)); y=8
    for n,row in zip(names,tiles):
        s.alpha_composite(label(f"{n}  {V8[n]['name']}",16,YEL),(12,y+6)); s.alpha_composite(label(V8[n]['note'],8,(184,194,216)),(380,y+12)); x=12
        for t in row: s.alpha_composite(t,(x,y+32)); x+=t.width+12
        y+=h+44
    s.convert('RGB').save(out); print(out,s.size)
def options(names=None,title='STICKER, ROUND 2',out='out2/retro-sk8-sticker-options.png',cols=4):
    ts={n:up(buildB(n),4) for n in (names or _V8)}; cw=max(t.width for t in ts.values())+40; chh=max(t.height for t in ts.values())+90
    W=cw*cols+40; H=chh*2+90
    wall=Image.open(B+'desktop-loading.png').convert('RGBA').crop((0,0,1280,150)).resize((2560,300),Image.NEAREST)
    s=Image.new('RGBA',(W,H),(38,19,76,255))
    for y in range(0,H,300): s.alpha_composite(wall,(0,y))
    s.alpha_composite(label('RETRO SK8  -  '+title,24,YEL),(30,24))
    for i,(n,t) in enumerate(ts.items()):
        x=30+(i%cols)*cw; y=80+(i//cols)*chh
        s.alpha_composite(t,(x+(cw-40-t.width)//2,y+(chh-90-t.height)//2)); s.alpha_composite(label(f"{n}  {V8[n]['name']}",16),(x,y+chh-76)); s.alpha_composite(label(V8[n]['note'],8,(184,194,216)),(x,y+chh-50))
    s.convert('RGB').save(out); print(s.size)
import os, sys; os.makedirs('out2',exist_ok=True); os.makedirs('out3',exist_ok=True)
os.makedirs('out8',exist_ok=True)
from lockb import V7
# 1 the banner colours
options(list(V7),'BANNER COLOURS, ROUND 8','out8/retro-sk8-colours-logo.png',4)
# 2 each colour on the intro title and the loading screens
def strip(names,out,h=360):
    tiles=[[fit(screen(s_,n),h) for s_ in ('intro@35.20','desktop-loading','port-loading')] for n in names]
    cw=sum(t.width for t in tiles[0])+12*3; W=cw*2+24; H=(h+40)*((len(names)+1)//2)+12
    s=Image.new('RGBA',(W,H),(16,10,24,255))
    for i,(n,row) in enumerate(zip(names,tiles)):
        x=12+(i%2)*(cw+12); y=8+(i//2)*(h+40)
        s.alpha_composite(label(f"{n}  {V8[n]['name']}",16,YEL),(x,y+6))
        for t in row: s.alpha_composite(t,(x,y+32)); x+=t.width+12
    s.convert('RGB').save(out); print(out,s.size)
strip(list(V7),'out8/retro-sk8-colours-intro-loading.png')
# 3 the name tags
KN={'K1':('VIOLET','same purple as the banner'),'K2':('PLUM','dark plum, yellow style line'),'K3':('TEAL','blue-green'),'K4':('NIGHT','near-black purple, yellow names, cyan style line'),'K5':('CREW COLOURS','one colour per skater, from their outfit'),'K6':('GOLD','yellow with dark lettering')}
def cards(keys,out,h=560):
    rows_=[[fit(screen(f'desktop-crew-{k}','G1'),h),fit(screen(f'port-crew-{k}','G1'),h)] for k in keys]
    cw=sum(t.width for t in rows_[0])+24; W=cw*2+24; H=(h+40)*((len(keys)+1)//2)+12
    s=Image.new('RGBA',(W,H),(16,10,24,255))
    for i,(k,row) in enumerate(zip(keys,rows_)):
        x=12+(i%2)*(cw+12); y=8+(i//2)*(h+40)
        s.alpha_composite(label(f"{k}  {KN[k][0]}",16,YEL),(x,y+6)); s.alpha_composite(label(KN[k][1],8,(184,194,216)),(x+330,y+12))
        for t in row: s.alpha_composite(t,(x,y+32)); x+=t.width+12
    s.convert('RGB').save(out); print(out,s.size)
cards(list(KN),'out8/retro-sk8-colours-name-tags.png')
