import bpy, mathutils
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath='/home/claude/hassan3d/idle.glb')
sc=bpy.context.scene
for a in list(bpy.data.actions):
    if a.name.split('|')[-1].split('.')[0] not in ('Idle_9','Talk_with_Hands_Open') and not any(k in a.name for k in ('Idle_9','Talk_with_Hands_Open')): bpy.data.actions.remove(a)
print('actions', [a.name for a in bpy.data.actions])
arm=[o for o in sc.objects if o.type=='ARMATURE'][0]
if arm.animation_data: arm.animation_data.action=None
o=[o for o in sc.objects if o.type=='MESH'][0]
mw=o.matrix_world; inv=mw.inverted()
def sm(a,b,x):
    t=min(1,max(0,(x-a)/(b-a))); return t*t*(3-2*t)
# face front depth at mouth
front=min((mw@v.co).y for v in o.data.vertices if abs((mw@v.co).x)<0.02 and 1.47<(mw@v.co).z<1.50)
print('front y', front)
o.shape_key_add(name='Basis'); k=o.shape_key_add(name='Open')
n=0
for v in o.data.vertices:
    w=mw@v.co
    if w.y>front+0.07: continue
    wt=(1-sm(0.035,0.075,abs(w.x)))*sm(1.488,1.479,w.z)*sm(1.40,1.43,w.z)
    if wt<=0: continue
    k.data[v.index].co=inv@(w+mathutils.Vector((0,0.002,-0.014))*wt); n+=1
print('moved',n)
for im in bpy.data.images:
    if im.size[0]>2048: im.scale(2048,2048)
bpy.ops.export_scene.gltf(filepath='/home/claude/hassan3d/hassan.glb', export_format='GLB', export_image_format='WEBP', export_image_quality=82, export_morph=True, export_animations=True, export_animation_mode='ACTIONS')
