# Genera las portadas por deporte de frontend/public/canchas (se usan cuando el partido no tiene foto).
# Uso: python3 scripts/portadas_canchas.py frontend/public/canchas
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import sys
W,H=900,1200
rng=np.random.default_rng(7)

def coeffs(src, dst):
    # perspective coefficients mapping dst->src for PIL
    A=[];B=[]
    for (x,y),(u,v) in zip(dst,src):
        A.append([x,y,1,0,0,0,-u*x,-u*y]); B.append(u)
        A.append([0,0,0,x,y,1,-v*x,-v*y]); B.append(v)
    return np.linalg.solve(np.array(A,float),np.array(B,float)).tolist()

def superficie(base, var, rayas=None, tw=1000, th=1800):
    a=np.zeros((th,tw,3),np.float32)+np.array(base,np.float32)
    n=rng.normal(0,1,(th//4,tw//4)).astype(np.float32)
    n=np.array(Image.fromarray(((n*20)+128).clip(0,255).astype(np.uint8)).resize((tw,th),Image.BILINEAR),np.float32)-128
    a+=n[...,None]*var/20
    fine=rng.normal(0,var*0.6,(th,tw,1)).astype(np.float32)
    a+=fine
    if rayas:
        for i in range(0,th,rayas*2): a[i:i+rayas]*=1.08
    return a

def court(spec):
    tw,th=1000,1800
    a=superficie(spec['base'],spec['var'],spec.get('rayas'))
    if spec.get('borde'):  # surround color
        m=60
        a[:m]=a[:m]*0+np.array(spec['borde']); a[-m:]=np.array(spec['borde']); a[:,:m]=np.array(spec['borde']); a[:,-m:]=np.array(spec['borde'])
        a+=rng.normal(0,spec['var']*0.5,a.shape).astype(np.float32)
    img=Image.fromarray(a.clip(0,255).astype(np.uint8))
    d=ImageDraw.Draw(img)
    L=spec['linea']; w=9
    m=80; x0,y0,x1,y1=m,m,tw-m,th-m; cx,cy=tw//2,th//2
    d.rectangle([x0,y0,x1,y1],outline=L,width=w)
    k=spec['tipo']
    if k=='futbol':
        d.line([x0,cy,x1,cy],fill=L,width=w); d.ellipse([cx-150,cy-150,cx+150,cy+150],outline=L,width=w)
        for yy,s in ((y0,1),(y1,-1)):
            d.rectangle([cx-260,min(yy,yy+s*260),cx+260,max(yy,yy+s*260)],outline=L,width=w)
            d.rectangle([cx-120,min(yy,yy+s*100),cx+120,max(yy,yy+s*100)],outline=L,width=w)
    if k=='padel':
        d.line([x0,cy,x1,cy],fill=(235,235,235),width=14)
        for s in (1,-1): d.line([x0,cy+s*500,x1,cy+s*500],fill=L,width=w)
        d.line([cx,cy-500,cx,cy+500],fill=L,width=w)
    if k=='tenis':
        d.line([x0+110,y0,x0+110,y1],fill=L,width=w); d.line([x1-110,y0,x1-110,y1],fill=L,width=w)
        for s in (1,-1): d.line([x0+110,cy+s*460,x1-110,cy+s*460],fill=L,width=w)
        d.line([cx,cy-460,cx,cy+460],fill=L,width=w)
        d.line([x0,cy,x1,cy],fill=(240,240,240),width=14)
    if k=='basquetbol':
        d.line([x0,cy,x1,cy],fill=L,width=w); d.ellipse([cx-150,cy-150,cx+150,cy+150],outline=L,width=w)
        for yy,s in ((y0,1),(y1,-1)):
            d.rectangle([cx-180,min(yy,yy+s*480),cx+180,max(yy,yy+s*480)],outline=L,width=w,fill=spec.get('pintura'))
            r=620; d.arc([cx-r,yy-r if s==1 else yy-r,cx+r,yy+r],0 if s==1 else 180,180 if s==1 else 360,fill=L,width=w)
    if k=='voleibol':
        d.line([x0,cy,x1,cy],fill=(245,245,245),width=14)
        for s in (1,-1): d.line([x0,cy+s*300,x1,cy+s*300],fill=L,width=w)
    img=img.filter(ImageFilter.GaussianBlur(1.2))
    # perspectiva: cancha vista desde un costado/fondo
    dst=[(W*0.24,H*0.30),(W*0.76,H*0.30),(W*1.35,H*1.08),(W*-0.35,H*1.08)]
    src=[(0,0),(tw,0),(tw,th),(0,th)]
    out=img.transform((W,H),Image.PERSPECTIVE,coeffs(src,dst),Image.BICUBIC)
    mask=Image.new('L',(tw,th),255).transform((W,H),Image.PERSPECTIVE,coeffs(src,dst),Image.BICUBIC)
    # fondo: noche con tribuna
    bg=np.zeros((H,W,3),np.float32)
    t=np.linspace(0,1,H)[:,None]
    bg+=(np.array(spec['cielo'])*(1-t)[...,None]*0.9)
    bgimg=Image.fromarray(bg.clip(0,255).astype(np.uint8))
    bgimg.paste(out,(0,0),mask)
    a=np.array(bgimg,np.float32)
    # red / pared vidriada
    if k in('padel','tenis','voleibol'):
        # red cruzando en perspectiva a mitad de la cancha
        c=coeffs(src,dst)
        def v_de(y):
            x=W/2; den=c[6]*x+c[7]*y+1
            return (c[3]*x+c[4]*y+c[5])/den
        yn=min(range(H),key=lambda y:abs(v_de(y)-th/2))
        def u_de(x,y):
            den=c[6]*x+c[7]*y+1
            return (c[0]*x+c[1]*y+c[2])/den
        xl=min(range(-W,W),key=lambda x:abs(u_de(x,yn)-0)); xr=W-xl
        hgt=int(70 if k!='voleibol' else 150)
        net=Image.new('RGBA',(W,H),(0,0,0,0)); dn=ImageDraw.Draw(net)
        for x in range(max(xl,0),min(xr,W),12): dn.line([x,yn-hgt,x,yn],fill=(20,20,20,120),width=2)
        for y in range(yn-hgt,yn,12): dn.line([max(xl,0),y,min(xr,W),y],fill=(20,20,20,120),width=2)
        dn.rectangle([max(xl,0),yn-hgt-6,min(xr,W),yn-hgt+2],fill=(245,245,245,230))
        b=Image.fromarray(a.clip(0,255).astype(np.uint8)).convert('RGBA'); b.alpha_composite(net); a=np.array(b.convert('RGB'),np.float32)
    if k=='padel':
        # paredes de vidrio
        g=Image.new('RGBA',(W,H),(0,0,0,0)); dg=ImageDraw.Draw(g)
        dg.polygon([(W*0.24,H*0.30),(W*0.76,H*0.30),(W*0.76,H*0.18),(W*0.24,H*0.18)],fill=(150,210,230,35),outline=(200,230,240,90))
        for i in range(1,5):
            x=W*0.24+(W*0.52)*i/5; dg.line([x,H*0.18,x,H*0.30],fill=(30,30,30,200),width=4)
        b=Image.fromarray(a.clip(0,255).astype(np.uint8)).convert('RGBA'); b.alpha_composite(g); a=np.array(b.convert('RGB'),np.float32)
    # luces de estadio (a cuarto de tamaño)
    q=np.zeros((H//4,W//4),np.float32)
    for lx in (0.12,0.88):
        yy,xx=np.mgrid[0:H//4,0:W//4]
        q+=np.exp(-(((xx-W//4*lx)/(W//4*0.35))**2+((yy-H//4*0.05)/(H//4*0.25))**2))
    q=np.array(Image.fromarray((q/q.max()*255).astype(np.uint8)).resize((W,H),Image.BILINEAR),np.float32)/255
    a=a*(0.55+0.75*q[...,None])+q[...,None]*np.array([60,60,45])
    for lx in (0.12,0.88):
        cx=int(W*lx); cy=int(H*0.05)
        yy,xx=np.ogrid[0:H,0:W]; s=np.exp(-(((xx-cx)/18.)**2+((yy-cy)/10.)**2)); a+=s[...,None]*255
    # viñeta y grano
    yy,xx=np.mgrid[0:H,0:W]; r=np.sqrt(((xx-W/2)/W)**2+((yy-H*0.55)/H)**2)
    a*=(1-0.9*r**2)[...,None].clip(0.25,1)
    a+=rng.normal(0,5,(H,W,1))
    Image.fromarray(a.clip(0,255).astype(np.uint8)).save(sys.argv[1]+f"/{k}.jpg",quality=82)

specs=[
 dict(tipo='futbol',base=(46,110,48),var=10,rayas=90,linea=(235,240,230),cielo=(12,22,30)),
 dict(tipo='padel',base=(30,90,160),var=8,linea=(240,240,240),cielo=(10,20,32)),
 dict(tipo='tenis',base=(176,82,46),var=12,linea=(245,240,230),cielo=(18,20,28)),
 dict(tipo='basquetbol',base=(70,72,78),var=9,linea=(240,240,240),pintura=(160,80,30),cielo=(14,16,26)),
 dict(tipo='voleibol',base=(198,140,72),var=8,linea=(245,245,245),borde=(40,90,150),cielo=(16,18,30)),
]
for s in specs: court(s)
