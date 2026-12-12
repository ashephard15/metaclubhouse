from PIL import Image
import cv2, numpy as np, json, sys
H=float(sys.argv[1]); X=int(sys.argv[2]); Y=int(sys.argv[3]); save=len(sys.argv)>4
def paint(name):
    im=Image.open(name).convert('RGBA'); a=np.array(im); rgb=cv2.cvtColor(a[:,:,:3],cv2.COLOR_RGB2BGR)
    st=cv2.edgePreservingFilter(rgb,flags=1,sigma_s=20,sigma_r=0.25); a[:,:,:3]=cv2.cvtColor(st,cv2.COLOR_BGR2RGB); return Image.fromarray(a)
j=json.load(open('cabinet.json'))
out={}
for nm in ['cabinet','cabinet-open']:
    im=paint(nm+'.png')
    bb=(0,150,1200,1540) # shared crop so both line up
    im=im.crop(bb); fx=j['foot'][0]-bb[0]; fy=j['foot'][1]-bb[1]
    top=Image.open('cabinet.png').getbbox()[1]-bb[1]
    sc=H/(fy-top); w,h=round(im.width*sc),round(im.height*sc)
    ox,oy=round(X-fx*sc),round(Y-fy*sc)
    out[nm]=[ox,oy,ox+w,oy+h]
    if save: im.resize((w*2,h*2),Image.LANCZOS).save(f'/home/claude/metaclubhouse/public/assets/props/curator-{nm}.png')
    if nm=='cabinet':
        bg=Image.open('/home/claude/metaclubhouse/public/assets/views/exhibit/1.jpg').convert('RGBA')
        bg.alpha_composite(im.resize((w,h),Image.LANCZOS),(ox,oy)); bg.convert('RGB').resize((960,540)).save('comp.jpg')
print(out)
