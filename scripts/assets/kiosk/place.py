from PIL import Image
import cv2, numpy as np, json, sys
H=float(sys.argv[1]); X=int(sys.argv[2]); Y=int(sys.argv[3])
im=Image.open('stand_raw.png').convert('RGBA'); j=json.load(open('stand.json'))
a=np.array(im); rgb=cv2.cvtColor(a[:,:,:3],cv2.COLOR_RGB2BGR)
st=cv2.edgePreservingFilter(rgb,flags=1,sigma_s=20,sigma_r=0.25)
a[:,:,:3]=cv2.cvtColor(st,cv2.COLOR_BGR2RGB); im=Image.fromarray(a)
bb=im.getbbox(); im=im.crop(bb)
fx=j['foot'][0]-bb[0]; fy=j['foot'][1]-bb[1]
top=min(c[1] for c in j['corners'])-bb[1]-12
sc=H/(fy-top)
im2=im.resize((round(im.width*sc),round(im.height*sc)),Image.LANCZOS)
im2.save('stand_scaled.png')
ox,oy=round(X-fx*sc),round(Y-fy*sc)
corners=[[round(ox+(cx-bb[0])*sc,1),round(oy+(cy-bb[1])*sc,1)] for cx,cy in j['corners']]
json.dump({'box':[ox,oy,ox+im2.width,oy+im2.height],'corners':corners,'scale':sc},open('placed.json','w'))
print(json.load(open('placed.json')))
bg=Image.open('/home/claude/metaclubhouse/public/assets/views/exhibit/1.jpg').convert('RGBA')
am=Image.open('/home/claude/metaclubhouse/public/assets/characters/amira.png').convert('RGBA')
ah=430; aw=round(am.width*ah/am.height); am=am.resize((aw,ah))
bg.alpha_composite(am,(494-aw//2,827-ah)); bg.alpha_composite(im2,(ox,oy))
bg.crop((200,300,900,950)).convert('RGB').save('comp.jpg',quality=88)
