"""raw/ -> game textures: material layers, wide-range sky, and cloud puffs with light baked from three sides."""
import numpy as np,os
from PIL import Image,ImageFilter
O='assets/tex';os.makedirs(O,exist_ok=True);rng=np.random.default_rng(11);N=1024
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
srgb=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.clip(a,1e-9,None)**(1/2.4)-.055)
L='cliff_side rock_face_03 rock_face_04 sandstone_cracks snow_02 snow_field_aerial brown_leather denim_fabric_03 scales'.split()
def scales():
    y,x=np.mgrid[0:N,0:N]/N;h=np.zeros((N,N));tone=np.ones((N,N));R,C=20,14
    for d in (1,0):
        yy=y*R+d;row=np.floor(yy);fy=yy-row+d;xx=x*C+.5*((np.floor(y*R)+d)%2);cx=np.floor(xx);fx=xx-cx-.5
        r=np.hypot(fx*1.9,fy*.92);v=(1.12-r*.55)*.5+(1-d)*.25;m=(r<1.04)&(v>h);h=np.where(m,v,h)
        k=np.sin((cx%C)*12.9+((np.floor(y*R)+d)%R)*78.2)*43758.5;tone=np.where(m,.82+.36*(k-np.floor(k)),tone)
    h/=h.max();b=np.asarray(Image.fromarray((h*255).astype('u1')).filter(ImageFilter.GaussianBlur(2)))/255.
    dx=(np.roll(b,-1,1)-np.roll(b,1,1))*9;dy=(np.roll(b,-1,0)-np.roll(b,1,0))*9;n=np.stack([-dx,dy,np.ones_like(b)],2);n/=np.linalg.norm(n,axis=2,keepdims=True)
    e=np.clip(h*1.6-.35,0,1);return ((.3+.8*e)*tone)[...,None]*np.ones(3),n*.5+.5,.38+.4*(1-e)
for i,n in enumerate(L):
    if n=='scales': c,q,r=scales()
    else:
        g=lambda k:np.asarray(Image.open(f'raw/{n}_{k}.jpg').convert('RGB').resize((N,N),Image.LANCZOS))/255.
        m=g('m');c=lin(g('c'))*(.4+.6*m[...,:1]);q=g('n');r=m[...,1]
        if n in('brown_leather','denim_fabric_03'): c=c.mean(2,keepdims=True)*np.ones(3)
    c=np.clip(c/c.reshape(-1,3).mean(0)*.3,0,1)
    Image.fromarray((srgb(c)*255+.5).astype('u1')).save(f'{O}/{i}_c.webp',quality=82,method=4)
    Image.fromarray((np.clip(np.stack([q[...,0],q[...,1],r],2),0,1)*255+.5).astype('u1')).save(f'{O}/{i}_n.webp',quality=86,method=4)
# sky: upper part only, stored as sqrt(c/(c+1)); the disc of the sun is drawn by the game
import subprocess;subprocess.run('ffmpeg -v error -y -i raw/sky.hdr -pix_fmt gbrpf32le -f rawvideo raw/sky.raw',shell=True,check=True)
a=np.fromfile('raw/sky.raw','<f4').reshape(3,4096,8192)[[2,0,1]].transpose(1,2,0);a=np.roll(a,4096-5228,axis=1)   # sun to centre column
a=np.clip(a[:2176],0,14);Image.fromarray((np.sqrt(a/(a+1))*255+.5).astype('u1')).save(f'{O}/sky.webp',quality=90,method=4)
# clouds: 3D noise volumes, transmittance towards right, up and the viewer
S=192
def vnoise(f):
    g=rng.random((f+1,)*3).astype('f4');t=np.linspace(0,f,S,endpoint=False);i=t.astype(int);w=(t-i);w=w*w*(3-2*w);o=g
    for ax in range(3):
        sh=[1,1,1];sh[ax]=S;W=w.reshape(sh);o=np.take(o,i,ax)*(1-W)+np.take(o,i+1,ax)*W
    return o
z,y,x=np.mgrid[0:S,0:S,0:S].astype('f4')/S*2-1
atl=np.zeros((S*2,S*2,4),'f4')
for k in range(4):
    d=np.full((S,)*3,-9.,'f4')
    for _ in range(15):
        c=rng.normal(size=3)*[.27,.13,.2];c[1]=c[1]-.08;R=rng.uniform(.2,.4)*(1-.5*abs(c[0]));d=np.maximum(d,1-np.sqrt((x-c[0])**2+((y-c[1])*1.2)**2+(z-c[2])**2)/R)
    n=sum(vnoise(f)*w for f,w in((6,.5),(12,.27),(24,.15),(48,.09)));den=np.clip((d*.75+(n-.53)*2.0)*2.4,0,1)*np.clip((.97-np.sqrt(x*x+y*y+z*z))*5,0,1)
    st=den*(2/S)
    T=lambda ax,rev:np.exp(-7*(np.flip(np.cumsum(np.flip(st,ax),ax),ax) if rev else np.cumsum(st,ax)))
    view=np.exp(-9*np.cumsum(st,0));w=view*st*9;al=1-view[-1];nm=w.sum(0)+1e-5
    ch=[(w*T(2,True)).sum(0)/nm,(w*T(1,True)).sum(0)/nm,(w*T(0,True)).sum(0)/nm]
    im=np.stack(ch+[al],2)[::-1];r,c=divmod(k,2);atl[r*S:(r+1)*S,c*S:(c+1)*S]=im
Image.fromarray((np.clip(atl,0,1)*255).astype('u1'),'RGBA').save(f'{O}/cloud.webp',lossless=True)
pv=atl[...,:3]*atl[...,3:]+(1-atl[...,3:])*np.array([.2,.35,.6]);Image.fromarray((np.clip(pv,0,1)*255).astype('u1')).save('raw/cloud_preview.png')
