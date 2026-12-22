# Draws the app icons (gold wheel with the mouse) into icons/
from PIL import Image, ImageDraw
import math, os
S=1024
def icon(pad):
    im=Image.new('RGB',(S,S),(7,13,36));d=ImageDraw.Draw(im)
    for r in range(int(S*0.75),0,-6):
        t=r/(S*0.75);d.ellipse([S/2-r,S*0.42-r,S/2+r,S*0.42+r],fill=(int(7+22*(1-t)),int(13+34*(1-t)),int(36+80*(1-t))))
    cx=cy=S/2;R=S*(0.5-pad)
    for i in range(44):
        k=math.sin(i/44*math.pi);d.ellipse([cx-R+i*0.7,cy-R+i*0.7,cx+R-i*0.7,cy+R-i*0.7],outline=(int(122+133*k),int(84+159*k),int(16+150*k)),width=2)
    r2=R*0.9;cols=[(31,78,156),(200,32,47),(31,122,92),(212,83,126),(224,161,0),(107,63,184)]
    for i in range(12): d.pieslice([cx-r2,cy-r2,cx+r2,cy+r2],i*30-90,i*30-60,fill=cols[i%6],outline=(246,226,179),width=6)
    for i in range(24):
        a=math.radians(i*15);x=cx+R*0.955*math.cos(a);y=cy+R*0.955*math.sin(a);b=S*0.012;d.ellipse([x-b,y-b,x+b,y+b],fill=(255,246,194))
    h=R*0.5;d.ellipse([cx-h,cy-h,cx+h,cy+h],fill=(12,22,56),outline=(226,185,59),width=20)
    g=(178,178,186);dk=(120,120,128);pink=(244,163,180);m=h
    d.ellipse([cx-m*0.55,cy-m*0.05,cx+m*0.45,cy+m*0.45],fill=g);d.ellipse([cx-m*0.78,cy-m*0.28,cx-m*0.22,cy+m*0.22],fill=g)
    for ex,ey in((-0.7,-0.36),(-0.36,-0.42)):
        d.ellipse([cx+m*(ex-0.15),cy+m*(ey-0.15),cx+m*(ex+0.15),cy+m*(ey+0.15)],fill=dk);d.ellipse([cx+m*(ex-0.09),cy+m*(ey-0.09),cx+m*(ex+0.09),cy+m*(ey+0.09)],fill=pink)
    d.ellipse([cx-m*0.62,cy-m*0.12,cx-m*0.52,cy-m*0.02],fill=(17,17,17));d.ellipse([cx-m*0.84,cy-m*0.02,cx-m*0.72,cy+m*0.1],fill=(240,98,146))
    d.arc([cx+m*0.25,cy-m*0.25,cx+m*0.75,cy+m*0.35],-80,80,fill=pink,width=12)
    for lx in(-0.35,-0.05,0.2): d.line([cx+m*lx,cy+m*0.4,cx+m*(lx-0.05),cy+m*0.55],fill=dk,width=14)
    return im
root=os.path.join(os.path.dirname(__file__),'..');full=icon(0.06);mask=icon(0.16)
for n,sz,im in [('icon-512.png',512,full),('icon-192.png',192,full),('maskable-512.png',512,mask),('apple-touch-icon.png',180,mask),('favicon-32.png',32,full),('og.png',512,full)]:
    im.resize((sz,sz),Image.LANCZOS).save(os.path.join(root,'icons',n))
full.resize((144,144),Image.LANCZOS).save('/home/claude/bulu/icon-ratrace.png')
