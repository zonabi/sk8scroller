# Scratch, run once (2026-12-16): replaces the stand-in RETRO caps (Bungee brought down to the grid) in logo-<n>.png with
# block capitals drawn on the grid for each size, and writes the four pictures as rows for src/game/art/logo.ts.
import sys, numpy as np
from PIL import Image
D=sys.argv[1]; OUT=sys.argv[2]
KEY={(0xf5,0xf5,0xf5):'#',(0xa8,0x3a,0xdf):'a',(0xf2,0xea,0xd8):'b',(0xff,0x3d,0x6e):'c',(0x7a,0x3c,0xf0):'d',(0xb8,0xc2,0xd8):'e',(0x1a,0x10,0x26):'f',(0xb5,0x93,0xf6):'g',(0x0a,0x06,0x14):'h',(0x4a,0x1f,0xa8):'i'}
INV={v:k for k,v in KEY.items()}
# per size: glyph width, height, stem, bar, counter height of R, middle bar, gap between letters, corner cut
SPEC={96:dict(w=12,h=15,s=4,t=3,c=3,m=3,gap=4,cut=2), 72:dict(w=9,h=11,s=3,t=2,c=3,m=2,gap=3,cut=1),
      64:dict(w=8,h=9,s=3,t=2,c=2,m=2,gap=3,cut=1), 56:dict(w=7,h=8,s=2,t=2,c=1,m=2,gap=2,cut=1)}
def glyphs(w,h,s,t,c,m,gap,cut):
    def blank(W): return [[0]*W for _ in range(h)]
    def cutc(g,W,corners):
        for (cx,cy) in corners:
            for k in range(cut):
                for j in range(cut-k):
                    x=j if cx==0 else W-1-j; y=k if cy==0 else h-1-k
                    g[y][x]=0
    # R
    R=blank(w)
    for y in range(h):
        for x in range(w):
            if y<t or t+c<=y<t+c+m: R[y][x]=1
            elif y<t+c: R[y][x]= x<s or x>=w-s
            else: R[y][x]= x<s
    L=h-(t+c+m)
    for k in range(L):
        r=w-round((L-1-k)*(w-s-s-1+1)/(max(1,L-1))*0.6) ; l=r-(s+1)
        for x in range(max(l,s-1),r): R[t+c+m+k][x]=1
    for k in range(cut):
        for j in range(cut-k): R[k][w-1-j]=0; R[t+c+m-1-k][w-1-j]=0
    # E
    We=w-1; E=blank(We); my=(h-m)//2
    for y in range(h):
        for x in range(We):
            if y<t or y>=h-t: E[y][x]=1
            elif my<=y<my+m: E[y][x]= x<We-max(1,cut)
            else: E[y][x]= x<s
    # T
    st=s if (w-s)%2==0 else s+1; T=blank(w)
    for y in range(h):
        for x in range(w): T[y][x]= y<t or (w-st)//2<=x<(w+st)//2
    # O
    O=blank(w)
    for y in range(h):
        for x in range(w): O[y][x]= y<t or y>=h-t or x<s or x>=w-s
    cutc(O,w,[(0,0),(1,0),(0,1),(1,1)])
    return [R,E,T,R,O]
def run(n):
    a=np.array(Image.open(f'{D}/logo-{n}.png').convert('RGBA')); H,W=a.shape[:2]
    g=[['.' if p[3]==0 else KEY[tuple(p[:3])] for p in r] for r in a]
    # the old caps: every shadow pixel, and the white above the mark's first ink inside the banner
    first=next(y for y in range(H) if any(g[y][x]=='f' and g[y-1][x] in 'adc' and g[y+1][x]=='f' for x in range(6,W-8)))
    old=[(x,y) for y in range(first+1) for x in range(W) if g[y][x]=='i' or (g[y][x]=='#' and y<first)]
    xs=[x for x,y in old if g[y][x]=='#']; ys=[y for x,y in old if g[y][x]=='#']
    x0,x1,base=min(xs),max(xs),max(ys)
    for x,y in old: g[y][x]='?'
    for x,y in old:
        c=[g[y][k] for k in range(W) if k%4==x%4 and g[y][k] in 'adc']
        if not c: c=[g[y][k] for k in range(W) if g[y][k] in 'adc']
        g[y][x]=max(set(c),key=c.count)
    sp=SPEC[n]; G=glyphs(**sp); tot=sum(len(q[0]) for q in G)+sp['gap']*4
    x=x0+round((x1-x0+1-tot)/2); cap=set(); import math
    def filltop(xa,xb): return max(next(y for y in range(H) if g[y][k] in 'adc') for k in range(xa,xb))
    M=None
    for q in G:
        top=filltop(x,x+len(q[0]))
        if M is None: M=base-sp['h']+1-top
        for yy,row in enumerate(q):
            for xx,v in enumerate(row):
                if v: cap.add((x+xx, top+M+yy))
        x+=len(q[0])+sp['gap']
    print(n,'margin above',M,'span',x0,x1)
    for (x,y) in cap:
        if g[y+1][x+1] in 'adc' and (x+1,y+1) not in cap: g[y+1][x+1]='i'
    for (x,y) in cap:
        assert g[y][x] in 'adci' and g[y-1][x] in 'adci#', (n,x,y,g[y][x])
        g[y][x]='#'
    return [''.join(r) for r in g]
rows={n:run(n) for n in (96,72,64,56)}
ims=[]
for n,r in rows.items():
    im=Image.new('RGBA',(len(r[0]),len(r)))
    for y,row in enumerate(r):
        for x,ch in enumerate(row):
            if ch!='.': im.putpixel((x,y),INV[ch]+(255,))
    im.save(f'{OUT}/new-{n}.png'); ims.append(im)
s=Image.new('RGBA',(sum(i.width for i in ims)*6+60,117*6),(40,20,70,255)); x=0
for i in ims:
    b=i.resize((i.width*6,i.height*6),Image.NEAREST); s.alpha_composite(b,(x,0)); x+=b.width+12
s.save(f'{OUT}/sheet.png')
import json; json.dump({str(k):v for k,v in rows.items()},open(f'{OUT}/rows.json','w'))
