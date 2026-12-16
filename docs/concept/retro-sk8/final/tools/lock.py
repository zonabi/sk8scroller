# Lockups of RETRO + his SK8 mark, on a pixel grid. Returns RGBA numpy arrays, 1 px = 1 logo pixel.
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
from mark import pixel
INK=(0x1a,0x10,0x26); WHITE=(245,245,245); YEL=(0xff,0xd2,0x3f); ORA=(0xff,0x7b,0x00); PINK=(0xff,0x3d,0x6e)
CYAN=(0x00,0xd9,0xff); MAG=(0xc2,0x25,0x5c); STEEL=(0xb8,0xc2,0xd8); PLUM=(0x54,0x20,0x6e); GREEN=(0x3d,0xff,0x8f); PAPER=(0xf2,0xea,0xd8)
BAYER=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16.0
def dil(m,r=1,round_=True):
    k=cv2.getStructuringElement(cv2.MORPH_ELLIPSE if round_ and r>1 else cv2.MORPH_RECT,(2*r+1,2*r+1))
    return cv2.dilate(m.astype(np.uint8),k).astype(bool)
def shift(m,dx,dy):
    o=np.zeros_like(m); h,w=m.shape
    o[max(dy,0):h+min(dy,0),max(dx,0):w+min(dx,0)]=m[max(-dy,0):h+min(-dy,0),max(-dx,0):w+min(-dx,0)]; return o
def text(font,s,size,angle=0,ss=8,spacing=0,thresh=0.5):
    """bool mask of text `size` logo px tall-ish; drawn big, turned, then brought down to the grid"""
    if font=='press':
        f=ImageFont.truetype('fonts/press.ttf',size); im=Image.new('L',(size*len(s)+8,size+8),0); d=ImageDraw.Draw(im); d.fontmode='1'; d.text((2,2),s,255,font=f)
        m=np.array(im)>128
        if angle:
            big=cv2.resize(m.astype(np.uint8)*255,None,fx=ss,fy=ss,interpolation=cv2.INTER_NEAREST); m=None
            im=Image.fromarray(big).rotate(angle,expand=True,resample=Image.BICUBIC); a=np.array(im).astype(np.float32)/255
            m=cv2.resize(a,(a.shape[1]//ss,a.shape[0]//ss),interpolation=cv2.INTER_AREA)>thresh
    else:
        f=ImageFont.truetype(f'fonts/{font}.ttf',size*ss)
        w=int(sum(f.getlength(c)+spacing*ss for c in s))+size*ss*2
        im=Image.new('L',(w,size*ss*3),0); d=ImageDraw.Draw(im); x=size*ss
        for c in s: d.text((x,size*ss),c,255,font=f); x+=f.getlength(c)+spacing*ss
        if angle: im=im.rotate(angle,expand=True,resample=Image.BICUBIC)
        a=np.array(im).astype(np.float32)/255
        m=cv2.resize(a,(a.shape[1]//ss,a.shape[0]//ss),interpolation=cv2.INTER_AREA)>thresh
    ys,xs=np.where(m); return m[ys.min():ys.max()+1,xs.min():xs.max()+1]
def fade(mask,cols,y0=None,y1=None):
    """per-pixel colours: a vertical fade through cols, ordered-dithered"""
    h,w=mask.shape; ys,_=np.where(mask); y0=ys.min() if y0 is None else y0; y1=ys.max() if y1 is None else y1
    t=np.clip((np.arange(h)-y0)/max(1,y1-y0),0,1)[:,None]*(len(cols)-1)
    yy,xx=np.mgrid[0:h,0:w]; idx=np.clip(np.floor(t+BAYER[yy%4,xx%4]*0.999).astype(int),0,len(cols)-1)
    return np.array(cols,np.uint8)[idx]
class Canvas:
    def __init__(s,w=260,h=220): s.a=np.zeros((h,w,4),np.uint8)
    def put(s,mask,col,x=0,y=0):
        h,w=mask.shape; reg=s.a[y:y+h,x:x+w]
        if isinstance(col,tuple): reg[mask]=(*col,255)
        else: reg[mask]=np.concatenate([col[mask],np.full((mask.sum(),1),255,np.uint8)],1)
    def crop(s):
        ys,xs=np.where(s.a[...,3]>0); return s.a[ys.min():ys.max()+1,xs.min():xs.max()+1]
def full(mask,x,y,W=260,H=220):
    o=np.zeros((H,W),bool); h,w=mask.shape; o[y:y+h,x:x+w]=mask; return o
def mark_layers(c,mw,x,y,fillcols=(WHITE,),block=None,shade=STEEL,bd=None):
    ink,fill=pixel(mw); I=full(ink,x,y); F=full(fill,x,y); S=I|F
    bd=bd or max(2,mw//32)
    if block: c.put(shift(S,bd,bd),block)
    c.put(I,INK)
    c.put(F,fade(F,list(fillcols)) if len(fillcols)>1 else fillcols[0])
    if shade:  # 16-bit touch: light from upper left, so the fill darkens against the line below and to the right
        sh=F&(shift(I,-1,0)|shift(I,0,-1))&~(shift(I,1,0)|shift(I,0,1))
        c.put(sh,shade)
    return S
def word(c,m,x,y,fill,outline=INK,ow=2,block=None,bd=2,hi=None):
    M=full(m,x,y); O=dil(M,ow)
    if block: c.put(shift(O,bd,bd),block)
    c.put(O,outline); c.put(M,fade(M,list(fill)) if isinstance(fill,list) else fill)
    if hi: c.put(M&~shift(M,0,1)&shift(M,0,-1),hi)   # a one-pixel shine along the top edges
    return O
def bold(s,ps):
    if ps<16: return text('press',s,ps)
    gs=[dil(np.pad(text('press',ch,ps),((1,1),(1,1))),1,False) for ch in s]; h=max(g.shape[0] for g in gs)
    out=np.zeros((h,sum(g.shape[1] for g in gs)+2*(len(gs)-1)),bool); x=0
    for g in gs: out[h-g.shape[0]:,x:x+g.shape[1]]=g; x+=g.shape[1]+2
    return out
def build(opt,mw=96):
    k=mw/96; c=Canvas(); cx=130
    r=lambda v:max(1,round(v*k))
    if opt=='A':   # ARCADE: cartridge caps over the mark
        ps=16 if mw>=72 else 8
        t=bold('RETRO',ps)
        mx=cx-mw//2; my=40+t.shape[0]+r(1)
        mark_layers(c,mw,mx,my,block=CYAN)
        word(c,t,cx-t.shape[1]//2,40,[YEL,YEL,ORA,PINK],ow=max(1,ps//8),block=CYAN,bd=max(1,ps//8),hi=(255,246,200))
    elif opt=='B':  # RIBBON: a taped label across the corner
        mx=cx-mw//2; my=50; mark_layers(c,mw,mx,my)
        ps=8; t=text('press','RETRO',ps,angle=9) if mw<88 else text('bungee','RETRO',r(17),angle=9,spacing=1)
        pad=r(4); band=dil(np.pad(t,pad),0); 
        # the band: the text's box, turned with it
        th,tw=(8,8*5) if mw<88 else None or (r(15),t.shape[1]-r(3))
        bw,bh=tw+pad*3,th+pad*2; ss=8
        im=Image.new('L',(bw*ss,bh*ss),255); im=im.rotate(9,expand=True,resample=Image.BICUBIC)
        a=np.array(im).astype(np.float32)/255; b=cv2.resize(a,(a.shape[1]//ss,a.shape[0]//ss),interpolation=cv2.INTER_AREA)>0.5
        bx=mx-r(10); by=my-r(8)
        B=full(b,bx,by); c.put(shift(dil(B,1),r(2),r(2)),INK); c.put(dil(B,1),INK); c.put(B,PINK)
        c.put(B&shift(~B,0,-1)&shift(B,0,-2)&shift(B,0,1), MAG) if False else None
        tx=bx+(b.shape[1]-t.shape[1])//2; ty=by+(b.shape[0]-t.shape[0])//2
        c.put(full(t,tx+1,ty+1),MAG); c.put(full(t,tx,ty),WHITE)
        # die-cut: a paper edge round the whole sticker
        allm=c.a[...,3]>0; edge=dil(allm,max(2,r(3)))&~allm; under=shift(dil(allm,max(2,r(3))),r(2),r(2))&~dil(allm,max(2,r(3)))
        c.put(under,(10,6,20)); c.put(edge,PAPER)
    elif opt=='C':  # SCRIPT: 80s cursive slung over the top
        mx=cx-mw//2; my=58; mark_layers(c,mw,mx,my,block=PLUM)
        t=text('yellowtail','Retro',r(46),angle=7,thresh=0.42)
        word(c,t,cx-t.shape[1]//2-r(4),my-r(24),[PINK,PINK,MAG],ow=max(1,r(2)),block=CYAN,bd=max(1,r(2)),hi=(255,170,190))
    elif opt=='D':  # PIECE: the menu's own paint, his letters filled with the fade
        mx=cx-mw//2; my=56; mark_layers(c,mw,mx,my,fillcols=(YEL,YEL,ORA,PINK),block=CYAN,shade=None)
        t=text('sedgwick','RETRO',r(30),angle=5,spacing=1)
        word(c,t,cx-t.shape[1]//2-r(2),my-r(20),WHITE,ow=max(1,r(2)),block=PINK,bd=max(1,r(2)))
    elif opt=='E':  # WIDE: one line, for a strip
        ps=16 if mw>=72 else 8
        t=bold('RETRO',ps); ink,_=pixel(mw); mh=ink.shape[0]
        mx=40+t.shape[1]+r(8); my=40
        mark_layers(c,mw,mx,my,block=CYAN)
        word(c,t,40,my+mh//2-ps//2,[YEL,YEL,ORA,PINK],ow=max(1,ps//8),block=CYAN,bd=max(1,ps//8),hi=(255,246,200))
    return c.crop()
def up(a,k): return Image.fromarray(a).resize((a.shape[1]*k,a.shape[0]*k),Image.NEAREST)
if __name__=='__main__':
    tiles=[up(build(o,96),4) for o in 'ABCDE']+[up(build(o,56),4) for o in 'ABCDE']
    W=sum(t.width for t in tiles[:5])+120; H=tiles[0].height+tiles[5].height+160
    s=Image.new('RGBA',(W,H),(38,19,76,255)); x=20
    for i,t in enumerate(tiles[:5]): s.alpha_composite(t,(x,20)); s.alpha_composite(tiles[5+i],(x,560)); x+=t.width+20
    s.save('chk.png'); print(s.size)
