# The mark from his file: background made transparent, then drawn on the game's pixel grid.
import numpy as np, cv2
from PIL import Image
SRC='/mnt/user-data/uploads/6da76145-image.png'
INK=(0x1a,0x10,0x26)
def load():
    im=np.array(Image.open(SRC).convert('RGBA'))
    rgb=im[...,:3].astype(np.int32); a=im[...,3]
    lum=rgb.sum(2)//3
    dark=((lum<128)&(a>128)).astype(np.uint8)       # lines and the oval
    light=1-dark
    # outside = light pixels connected to the border
    n,lab=cv2.connectedComponents(light,connectivity=4)
    edge=set(np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])))-{0}
    outside=np.isin(lab,list(edge))&(light==1)
    fill=(light==1)&~outside
    ys,xs=np.where(~outside); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
    return dark[y0:y1,x0:x1].astype(bool), fill[y0:y1,x0:x1]
def pixel(w):
    """masks (ink, fill) w art px wide"""
    dark,fill=load(); H,W=dark.shape; h=round(H*w/W)
    d=cv2.resize(dark.astype(np.float32),(w,h),interpolation=cv2.INTER_AREA)
    f=cv2.resize(fill.astype(np.float32),(w,h),interpolation=cv2.INTER_AREA)
    cover=d+f
    solid=cover>=0.5
    ink=solid&(d>=f*0.9)   # lean to ink so thin lines survive
    return ink, solid&~ink
if __name__=='__main__':
    tiles=[]
    for w in (48,72,96,128):
        ink,fill=pixel(w); h=ink.shape[0]
        im=np.zeros((h,w,4),np.uint8); im[ink]=(*INK,255); im[fill]=(245,245,245,255)
        k=768//w if w!=72 else 10
        tiles.append(Image.fromarray(im).resize((w*k,h*k),Image.NEAREST))
    W=sum(t.width for t in tiles)+50; Hh=max(t.height for t in tiles)+20
    sheet=Image.new('RGBA',(W,Hh),(84,32,110,255)); x=10
    for t in tiles: sheet.alpha_composite(t,(x,10)); x+=t.width+10
    sheet.save('grid.png')
