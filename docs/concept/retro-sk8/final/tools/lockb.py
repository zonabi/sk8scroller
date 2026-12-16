# Option B worked up: the die-cut sticker, with the RETRO label's place, typeface and colours as parameters.
import numpy as np, cv2, math
from PIL import Image, ImageDraw, ImageFont
from mark import pixel
from lock import Canvas, full as _full, dil, shift, mark_layers, fade, up, INK, WHITE, YEL, ORA, PINK, CYAN, MAG, STEEL, PLUM, GREEN, PAPER
full=lambda m,x,y,W=300,H=260:_full(m,x,y,W,H)
TAPE=(0xf6,0xe7,0xa1); RED=(0xd8,0x2a,0x3c); BLUE=(0x1c,0x5c,0xd8)
SS=8
def label_hi(font,s,size,spacing=0,arch=0,pad=(5,3),band=True,padb=0,bandw=None):
    """High-res layers for the label: text coverage, band coverage, v (0 top .. 1 bottom of the letters). size in logo px."""
    f=ImageFont.truetype(f'fonts/{font}.ttf',int(size*SS)); asc,desc=f.getmetrics()
    cap=f.getbbox('E'); ch=cap[3]-cap[1]
    glyphs=[]
    for c in s:
        b=f.getbbox(c); w=int(f.getlength(c)); im=Image.new('L',(w+4*SS,ch+4*SS),0); ImageDraw.Draw(im).text((2*SS,2*SS-cap[1]),c,255,font=f)
        v=Image.fromarray(np.tile(np.clip((np.arange(ch+4*SS)-2*SS)/ch,0,1)[:,None]*255,(1,w+4*SS)).astype(np.uint8))
        glyphs.append((im,v,w))
    total=int(sum(g[2] for g in glyphs)+spacing*SS*(len(s)-1))
    W=total+60*SS; H=ch+60*SS; T=Image.new('L',(W,H),0); V=Image.new('L',(W,H),0); x=30*SS
    R=total/arch if arch else 0   # arch = the arc's angle in radians
    for im,v,w in glyphs:
        cxg=x+w/2-W/2
        if arch:
            a=cxg/R; px=W/2+R*math.sin(a); py=H/2+R*(1-math.cos(a)); deg=-math.degrees(a)
            im2=im.rotate(deg,expand=True,resample=Image.BICUBIC); v2=v.rotate(deg,expand=True,resample=Image.BICUBIC)
            pos=(int(px-im2.width/2),int(py-im2.height/2)); T.paste(im2,pos,im2); V.paste(v2,pos,im2)
        else:
            pos=(int(x-2*SS),int(H/2-im.height/2)); T.paste(im,pos,im); V.paste(v,pos,im)
        x+=w+int(spacing*SS)
    Bd=Image.new('L',(W,H),0)
    if bandw: pad=((bandw*SS-total)/2/SS,pad[1])
    if band: ImageDraw.Draw(Bd).rectangle((30*SS-pad[0]*SS,H/2-ch/2-pad[1]*SS,30*SS+total+pad[0]*SS,H/2+ch/2+(pad[1]+padb)*SS),fill=255)
    return T,V,Bd
def down(im,angle,thresh=0.5):
    if angle: im=im.rotate(angle,resample=Image.BICUBIC)
    a=np.array(im).astype(np.float32)/255; return cv2.resize(a,(a.shape[1]//SS,a.shape[0]//SS),interpolation=cv2.INTER_AREA)
def star(c,x,y,col):
    pts=[(0,-3),(0,-2),(0,-1),(-3,0),(-2,0),(-1,0),(0,0),(1,0),(2,0),(3,0),(-1,-1),(1,-1),(-1,1),(0,1),(1,1),(-2,2),(2,2),(-1,2),(1,2),(-2,3),(2,3)]
    for dx,dy in pts: c.a[y+dy,x+dx]=(*col,255)
CARD=(0xd9,0x2b,0x3f)
V3=dict(
 C1=dict(name='TUCKED',note='B3 as it was, label slid behind the mark',font='bungee',size=17,sp=1,pos=(.5,0),gap=1,ang=4,band=PINK,ink=WHITE,sh=MAG,behind=True,padb=8),
 C2=dict(name='BIGGER',note='larger label and caps, red runs behind the top',font='bungee',size=22,sp=1.5,pos=(.5,0),gap=1,ang=4,band=PINK,ink=WHITE,sh=MAG,behind=True,padb=16,pad=(7,4)),
 C3=dict(name='BANNER',note='wide ribbon, sticks out both sides',font='bungee',size=22,sp=3,pos=(.5,0),gap=1,ang=3,band=PINK,ink=WHITE,sh=MAG,behind=True,padb=22,pad=(14,4)),
 C4=dict(name='PLATE',note='red down to the middle of the mark',font='bungee',size=22,sp=1.5,pos=(.5,0),gap=0,ang=3,band=PINK,ink=WHITE,sh=MAG,behind=True,padb=46,pad=(8,4)),
 C5=dict(name='INSIDE',note='red between the black oval and the letters',font='bungee',size=22,sp=1.5,pos=(.5,0),gap=1,ang=4,band=PINK,ink=WHITE,sh=MAG,behind='mid',padb=20,pad=(7,4)),
 C6=dict(name='CARD RED',note="C2 in the name tags' red, level",font='bungee',size=22,sp=1.5,pos=(.5,0),gap=1,ang=0,band=CARD,ink=WHITE,sh=(0x8e,0x16,0x2a),behind=True,padb=16,pad=(7,4)),
)
DEEP=(0x8e,0x16,0x2a)
V4=dict(
 D1=dict(name='PINK PLATE',note='C4 at the width of the mark, level',font='bungee',size=21,sp=1.5,pos=(.5,0),gap=4,ang=0,band=PINK,ink=WHITE,sh=MAG,behind=True,padb=48,pad=(7,5),fit=True),
 D2=dict(name='RED PLATE',note="the same in the name tags' red",font='bungee',size=21,sp=1.5,pos=(.5,0),gap=4,ang=0,band=CARD,ink=WHITE,sh=DEEP,behind=True,padb=48,pad=(7,5),fit=True),
 D3=dict(name='TALL HEADER',note='more red up top, RETRO lifted clear of the peaks',font='bungee',size=21,sp=1.5,pos=(.5,0),gap=9,ang=0,band=CARD,ink=WHITE,sh=DEEP,behind=True,padb=54,pad=(7,6),fit=True),
 D4=dict(name='RED INSIDE',note='tall header, red showing between the letters to half way',font='bungee',size=21,sp=1.5,pos=(.5,0),gap=7,ang=0,band=CARD,ink=WHITE,sh=DEEP,behind='mid',padb=50,pad=(7,6),fit=True),
 D5=dict(name='TILTED',note="D2 with C4's lean",font='bungee',size=21,sp=1.5,pos=(.5,0),gap=5,ang=3,band=CARD,ink=WHITE,sh=DEEP,behind=True,padb=48,pad=(7,5),fit=True),
 D6=dict(name='GOLD CAPS',note='tall header with yellow lettering',font='bungee',size=21,sp=1.5,pos=(.5,0),gap=9,ang=0,band=CARD,ink=YEL,sh=DEEP,behind=True,padb=54,pad=(7,6),fit=True),
)
V5=dict(
 E1=dict(name='WELDED',note='D5: slanted top, sides straight into the mark',font='bungee',size=21,sp=1.5,pos=(.5,0),gap=5,ang=3,band=CARD,ink=WHITE,sh=DEEP,behind=True,padb=48,pad=(7,5),fit=True,weld=True),
 E2=dict(name='MORE LEAN',note='the same at 5 degrees',font='bungee',size=21,sp=1.5,pos=(.5,0),gap=6,ang=5,band=CARD,ink=WHITE,sh=DEEP,behind=True,padb=48,pad=(7,5),fit=True,weld=True),
 E3=dict(name='TALL',note='E1 with more red above the caps and below',font='bungee',size=21,sp=1.5,pos=(.5,0),gap=8,ang=3,band=CARD,ink=WHITE,sh=DEEP,behind=True,padb=48,pad=(7,7),fit=True,weld=True),
 E4=dict(name='PINK',note="E1 in the game's pink",font='bungee',size=21,sp=1.5,pos=(.5,0),gap=5,ang=3,band=PINK,ink=WHITE,sh=MAG,behind=True,padb=48,pad=(7,5),fit=True,weld=True),
)
V6=dict(
 F1=dict(name='DOWN 2',note='caps 2 px lower, top edge 3 px lower',gap=3,pad=(7,4),font='bungee',size=21,sp=1.5,pos=(.5,0),ang=3,band=CARD,ink=WHITE,sh=DEEP,behind=True,padb=48,fit=True,weld=True),
 F2=dict(name='DOWN 3',note='caps 3 px lower, top edge 4 px lower',gap=2,pad=(7,4),font='bungee',size=21,sp=1.5,pos=(.5,0),ang=3,band=CARD,ink=WHITE,sh=DEEP,behind=True,padb=48,fit=True,weld=True),
 F3=dict(name='SHORT TOP',note='caps 2 px lower, top edge 4 px lower',gap=3,pad=(7,3),font='bungee',size=21,sp=1.5,pos=(.5,0),ang=3,band=CARD,ink=WHITE,sh=DEEP,behind=True,padb=48,fit=True,weld=True),
)
VIO=(0x7a,0x3c,0xf0); GRAPE=(0x5e,0x2a,0xa8); PLUMB=(0x54,0x20,0x6e); ORCHID=(0xa8,0x3a,0xdf); LAV=(0xb3,0x8c,0xff); NIGHT=(0x26,0x13,0x4c)
V7=dict(
 G1=dict(name='VIOLET',note='bright purple, white caps',band=VIO,ink=WHITE,sh=(0x4a,0x1f,0xa8),font='bungee',size=21,sp=1.5,pos=(.5,0),ang=3,behind=True,padb=48,fit=True,weld=True,gap=2,pad=(7,4)),
 G2=dict(name='GRAPE',note='deeper purple, white caps',band=GRAPE,ink=WHITE,sh=(0x36,0x14,0x6a),font='bungee',size=21,sp=1.5,pos=(.5,0),ang=3,behind=True,padb=48,fit=True,weld=True,gap=2,pad=(7,4)),
 G3=dict(name='GRAPE + GOLD',note='deeper purple, yellow caps',band=GRAPE,ink=YEL,sh=(0x36,0x14,0x6a),font='bungee',size=21,sp=1.5,pos=(.5,0),ang=3,behind=True,padb=48,fit=True,weld=True,gap=2,pad=(7,4)),
 G4=dict(name='ORCHID',note='pink-leaning purple, white caps',band=ORCHID,ink=WHITE,sh=(0x6e,0x1f,0x98),font='bungee',size=21,sp=1.5,pos=(.5,0),ang=3,behind=True,padb=48,fit=True,weld=True,gap=2,pad=(7,4)),
 G5=dict(name='SUNSET',note='violet fading to pink, like the sky',band=[VIO,VIO,ORCHID,PINK],ink=WHITE,sh=(0x4a,0x1f,0xa8),font='bungee',size=21,sp=1.5,pos=(.5,0),ang=3,behind=True,padb=48,fit=True,weld=True,gap=2,pad=(7,4)),
 G6=dict(name='LAVENDER',note='light purple, dark caps',band=LAV,ink=NIGHT,sh=None,font='bungee',size=21,sp=1.5,pos=(.5,0),ang=3,behind=True,padb=48,fit=True,weld=True,gap=2,pad=(7,4)),
 G7=dict(name='VIOLET + CYAN',note='bright purple, cyan caps',band=VIO,ink=CYAN,sh=(0x4a,0x1f,0xa8),font='bungee',size=21,sp=1.5,pos=(.5,0),ang=3,behind=True,padb=48,fit=True,weld=True,gap=2,pad=(7,4)),
 G8=dict(name='PLUM',note="the game's dark plum, pink caps",band=PLUMB,ink=(0xff,0x8a,0xb0),sh=(0x2e,0x10,0x40),font='bungee',size=21,sp=1.5,pos=(.5,0),ang=3,behind=True,padb=48,fit=True,weld=True,gap=2,pad=(7,4)),
)
FINAL={**V7['G5'],'name':'RETRO SK8','note':'final'}
V8=dict(
 B1=dict(name='LIFTED',note='your note: up and right, S and K clear',font='bungee',size=17,sp=1,pos=(.40,-.05),ang=8,band=PINK,ink=WHITE,sh=MAG),
 B2=dict(name='CORNER',note='top right, tilted the other way',font='bungee',size=17,sp=1,pos=(.66,-.03),ang=-8,band=PINK,ink=WHITE,sh=MAG),
 B3=dict(name='CROWN',note='centred on top, letters untouched',font='bungee',size=17,sp=1,pos=(.5,-.12),ang=4,band=PINK,ink=WHITE,sh=MAG),
 B4=dict(name='TAPE',note="masking tape + marker, like HOW TO PLAY",font='marker',size=19,sp=0,pos=(.40,-.06),ang=7,band=TAPE,ink=INK,sh=None,torn=True),
 B5=dict(name='CART',note='pixel caps on a black label',font='press',size=14,sp=0,pos=(.42,-.05),ang=7,band=INK,ink=YEL,sh=ORA,star=True,edge=PAPER),
 B6=dict(name='BOWL',note='arched slab caps, old football cart',font='slab',size=31,sp=2,pos=(.5,-.17),ang=0,band=None,ink='bowl',sh=None,arch=0.95),
 B7=dict(name='SLAB',note='slab caps on a cyan label',font='slab',size=18,sp=1,pos=(.40,-.05),ang=8,band=CYAN,ink=INK,sh=WHITE),
 B8=dict(name='GOLD',note='yellow label, mark in the title fade',font='bungee',size=17,sp=1,pos=(.62,-.04),ang=-7,band=YEL,ink=INK,sh=None,fill=(YEL,YEL,ORA,PINK),edge=PAPER),
)
def buildB(v,mw=96):
    if isinstance(v,str): v={**V8,**V3,**V4,**V5,**V6,**V7,'FINAL':FINAL}[v]
    k=mw/96; r=lambda n:max(1,round(n*k)); c=Canvas(300,260); mx=150-mw//2; my=110
    ink,_=pixel(mw); mh=ink.shape[0]
    def drawmark():
        if v.get('behind')=='mid':   # the label slips between the black oval and the letters
            ink2,fill2=pixel(mw); I=full(ink2,mx,my,300,260); Fm=full(fill2,mx,my,300,260); line=dil(Fm,max(2,r(3)))&I
            c.put(line,INK); c.put(Fm,WHITE); c.put(Fm&(shift(I,-1,0)|shift(I,0,-1))&~(shift(I,1,0)|shift(I,0,1)),STEEL)
        else: mark_layers(c,mw,mx,my,fillcols=v.get('fill',(WHITE,)),shade=None if v.get('fill') else STEEL)
    if v.get('behind')=='mid':
        ink2,_=pixel(mw); c.put(full(ink2,mx,my,300,260),INK)
    elif not v.get('behind'): drawmark()
    px_,py_=v.get('pad',(5,3.2))
    T,Vv,Bd=label_hi(v['font'],'RETRO',v['size']*k,spacing=v.get('sp',0)*k,arch=v.get('arch',0),band=v['band'] is not None,pad=(px_*k,py_*k),padb=v.get('padb',0)*k,bandw=(mw+2 if v.get('fit') else None))
    t=down(T,v['ang']); vv=down(Vv,v['ang']); b=down(Bd,v['ang'])
    tm=t>0.5; bm=b>0.5
    ys,xs=np.where(tm|bm); cy0,cx0=(ys.min()+ys.max())//2,(xs.min()+xs.max())//2
    ox=int(mx+v['pos'][0]*mw-cx0); oy=int(my+v['pos'][1]*mh-cy0)
    if 'gap' in v:   # behind the mark: the caps sit just above its top, the label runs on down behind it
        ty,tx=np.where(tm); ox=int(mx+mw/2-(tx.min()+tx.max())/2); oy=int(my-v['gap']*k-ty.max())
    def F(m):
        o=np.zeros((260,300),bool); h,w=m.shape
        y0,x0=max(0,oy),max(0,ox); o[y0:oy+h,x0:ox+w]=m[y0-oy:260-oy,x0-ox:300-ox][:o[y0:oy+h,x0:ox+w].shape[0],:o[y0:oy+h,x0:ox+w].shape[1]]; return o
    TM=F(tm)
    if v['band'] is not None:
        BM=F(bm)
        if v.get('weld'):   # one shape with the mark: slanted top, sides straight down its widest points, where they meet its curve
            ink3,fill3=pixel(mw); sol=ink3|fill3; hh=sol.shape[0]
            cols=np.where(BM.any(0))[0]; tops=np.array([np.argmax(BM[:,x]) for x in cols]); keep=(cols>cols.min()+3)&(cols<cols.max()-3)
            a_,b_=np.polyfit(cols[keep],tops[keep],1)
            yl=my+np.where(sol[:,:2].any(1))[0].min(); yr=my+np.where(sol[:,-2:].any(1))[0].min()
            BM=np.zeros_like(BM); yy,xx=np.mgrid[0:260,0:300]
            BM=(xx>=mx)&(xx<mx+mw)&(yy>=np.round(a_*xx+b_))&(yy<=np.where(xx<mx+mw//2,yl,yr)+1)
        if v.get('torn'):   # tape: nibbled short ends
            yy,xx=np.mgrid[0:260,0:300]; ends=BM&~(shift(BM,2,0)&shift(BM,-2,0)); BM&=~(ends&((yy+xx)%3==0))
        if v.get('weld'):   # the line is drawn inside the shape, so its sides sit exactly on the mark's
            c.put(BM,INK); BM=BM&shift(BM,1,0)&shift(BM,-1,0)&shift(BM,0,1)
        else:
            O=dil(BM,1); c.put(shift(O,r(2),r(2)),INK); c.put(O,INK)
        bcol=v['band']
        if isinstance(bcol,list):
            ys_=np.where(BM.any(1))[0]; c.put(BM,fade(BM,bcol,ys_.min(),my+10)); b0,b1=bcol[0],bcol[0]
        else: c.put(BM,bcol); b0=b1=bcol
        hi=tuple(min(255,int(x*1.0+ (255-x)*0.45)) for x in b0); lo=tuple(int(x*0.72) for x in b1)
        c.put(BM&~shift(BM,0,1),hi)
        if not isinstance(bcol,list): c.put(BM&~shift(BM,0,-1),lo)
        if v.get('sh'): c.put(shift(TM,1,1)&BM,v['sh'])
        c.put(TM,v['ink'])
        if v.get('star'):
            ys,xs=np.where(BM); 
    else:
        O=dil(TM,max(1,r(2))); c.put(shift(O,r(2),r(2)),INK); c.put(O,INK)
        # the football-cart fill: a starry top half over striped bottom half, in the game's own colours
        Vf=np.zeros((260,300),np.float32); h,w=vv.shape; tt=np.where(t>0.05,vv/np.maximum(t,1e-3),0); Vf[oy:oy+h,ox:ox+w]=tt[:260-oy,:300-ox]
        yy,xx=np.mgrid[0:260,0:300]
        top=TM&(Vf<0.5); bot=TM&~top
        c.put(top,BLUE); c.put(top&((xx%4==1)&(yy%4==1)),WHITE)
        stripe=(np.floor(Vf*8).astype(int)%2==0)
        c.put(bot&stripe,RED); c.put(bot&~stripe,WHITE)
    if v.get('behind'): drawmark()
    # die-cut paper edge round everything
    allm=c.a[...,3]>0; e=max(2,r(3)); D=dil(allm,e); c.put(shift(D,r(2),r(2))&~D,(10,6,20)); c.put(D&~allm,v.get('edge',PAPER))
    return c.crop()
if __name__=='__main__':
    ts=[up(buildB(n),4) for n in V5]; W=sum(t.width for t in ts[:4])+100; H=2*max(t.height for t in ts)+60
    s=Image.new('RGBA',(W,H),(38,19,76,255)); x=20
    for i,t in enumerate(ts):
        if i==4: x=20
        s.alpha_composite(t,(x,20+(i//4)*(H//2))); x+=t.width+20
    s.save('chkb.png'); print(s.size)
