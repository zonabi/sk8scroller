import json, numpy as np
from PIL import Image, ImageDraw, ImageFont
from lock import build, up, text, INK, YEL, WHITE, PAPER, PINK, CYAN
from mark import pixel, SRC
B='base/'; info=json.load(open(B+'info.json'))
NAMES={'A':'A  ARCADE','B':'B  STICKER','C':'C  SCRIPT','D':'D  PIECE','E':'E  WIDE'}
NOTE={'A':'cartridge caps over the mark','B':'taped label, die-cut paper edge','C':'80s cursive slung across the top','D':"the menu's own paint: fade fill, graffiti caps",'E':'one line, for narrow strips'}
def label(s,size=16,col=WHITE):
    f=ImageFont.truetype('fonts/press.ttf',size); w=int(f.getlength(s))+4; im=Image.new('RGBA',(w,size+4),(0,0,0,0)); d=ImageDraw.Draw(im); d.fontmode='1'; d.text((2,2),s,col+(255,),font=f); return im
def place(img,logo,cx,cy,anchor='c'):
    x=int(cx-logo.width/2); y=int(cy-logo.height/2) if anchor=='c' else int(cy); img.alpha_composite(logo,(x,y))
def screen(name,opt):
    im=Image.open(B+name+'.png').convert('RGBA'); W,H=im.size
    E=opt=='E'
    if name=='desktop-crew':   place(im,up(build(opt,88),2),640,8,'t') if not E else place(im,up(build('E',96),2),640,20,'t')
    elif name=='port-crew':    place(im,up(build(opt,96),3),W/2,365) if not E else place(im,up(build('E',96),3),W/2,365)
    elif name=='land-crew':    place(im,up(build(opt,80),3),W/2,10,'t') if not E else place(im,up(build('E',80),3),W/2,24,'t')
    elif name=='desktop-loading': place(im,up(build(opt,96),3),640,215) if not E else place(im,up(build('E',96),3),640,260)
    elif name=='port-loading': place(im,up(build(opt,96),6),W/2,H*0.30) if not E else place(im,up(build('E',96),3),W/2,H*0.33)
    elif name=='intro@35.20':  place(im,up(build(opt,80),3),640,8,'t') if not E else place(im,up(build('E',96),3),640,150)
    return im
def fit(im,h): return im.resize((round(im.width*h/im.height),h),Image.LANCZOS)
def sheet(opt):
    a=screen('desktop-crew',opt); p=fit(screen('port-crew',opt),720); pl=fit(screen('port-loading',opt),720)
    row2=[fit(screen(n,opt),405) for n in ('desktop-loading','intro@35.20','land-crew')]
    W=1280+p.width+pl.width+16*4; 
    row2w=sum(t.width for t in row2)+16*4
    W=max(W,row2w); H=70+720+16+405+16
    s=Image.new('RGBA',(W,H),(16,10,24,255))
    s.alpha_composite(label('RETRO SK8  -  '+NAMES[opt],24,YEL),(16,14)); s.alpha_composite(label(NOTE[opt],12,(184,194,216)),(18,46))
    x=16
    for t in (a,p,pl): s.alpha_composite(t,(x,70)); x+=t.width+16
    x=16
    for t in row2: s.alpha_composite(t,(x,70+720+16)); x+=t.width+16
    if row2w<W:
        # spare corner: the lockup alone, big
        l=up(build(opt,96),2); s.alpha_composite(l,(x+(W-x-l.width)//2, 70+736+(405-l.height)//2))
    s.convert('RGB').save(f'out/retro-sk8-{opt}-{NAMES[opt].split()[1].lower()}.png')
def overview():
    tiles=[up(build(o,96),4) for o in 'ABCDE']
    wall=Image.open(B+'desktop-loading.png').convert('RGBA').crop((0,0,1280,150)).resize((2560,300),Image.NEAREST)
    W=sum(t.width for t in tiles)+40*6; H=1180
    s=Image.new('RGBA',(W,H),(38,19,76,255))
    for x in range(0,W,2560):
        for y in range(0,H,300): s.alpha_composite(wall,(x,y))
    s.alpha_composite(label('RETRO SK8  -  LOGO OPTIONS',28,YEL),(40,30))
    x=40
    for o,t in zip('ABCDE',tiles):
        s.alpha_composite(t,(x,110+(440-t.height)//2)); s.alpha_composite(label(NAMES[o],16),(x,570)); s.alpha_composite(label(NOTE[o],8,(184,194,216)),(x,596)); x+=t.width+40
    # the grid question
    s.alpha_composite(label('HOW PIXELATED?  (your file, then 128 / 96 / 64 / 48 px wide)',16),(40,660))
    src=Image.open(SRC).convert('RGBA'); src=src.resize((round(src.width*380/src.height),380),Image.LANCZOS)
    card=Image.new('RGBA',(src.width,380),(245,245,245,255)); card.alpha_composite(src); s.alpha_composite(card,(40,700)); x=40+src.width+40
    for w in (128,96,64,48):
        ink,fill=pixel(w); h=ink.shape[0]; a=np.zeros((h,w,4),np.uint8); a[ink]=(*INK,255); a[fill]=(245,245,245,255)
        k=384//w; t=Image.fromarray(a).resize((w*k,h*k),Image.NEAREST); s.alpha_composite(t,(x,700+(380-t.height)//2)); s.alpha_composite(label(f'{w} px',12,(184,194,216)),(x,1100)); x+=t.width+40
    # app icon
    s.alpha_composite(label('APP ICON',16),(x+20,660))
    for i,(bg,o) in enumerate((((0x54,0x20,0x6e),None),((0xff,0xd2,0x3f),None))):
        ic=Image.new('RGBA',(180,180),bg+(255,)); 
        ink,fill=pixel(72); h=ink.shape[0]; a=np.zeros((h,72,4),np.uint8); a[ink]=(*INK,255); a[fill]=(245,245,245,255)
        t=Image.fromarray(a).resize((144,h*2),Image.NEAREST); ic.alpha_composite(t,(18,(180-h*2)//2))
        m=Image.new('L',(180,180),0); ImageDraw.Draw(m).rounded_rectangle((0,0,179,179),40,fill=255); ic.putalpha(m)
        if x+20+180<=W: s.alpha_composite(ic,(x+20,700+i*200))
    s.convert('RGB').save('out/retro-sk8-options.png'); print(s.size)
if __name__=="__main__":
  import os; os.makedirs("out",exist_ok=True)
  overview()
  [sheet(o) for o in "ABCDE"]
