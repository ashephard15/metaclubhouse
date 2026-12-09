import bpy, mathutils, sys
SRC='/home/claude/amira3d/in/4543657b-3.glb'; OUT='/home/claude/amira3d/amira.glb'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
sc=bpy.context.scene
for a in list(bpy.data.actions):
    if not any(k in a.name for k in ('Idle_11','Stand_and_Chat')): bpy.data.actions.remove(a)
for a in bpy.data.actions:
    if 'Stand_and_Chat' in a.name: a.name='Talk_Stand_and_Chat'
print('actions',[a.name for a in bpy.data.actions])
arm=[o for o in sc.objects if o.type=='ARMATURE'][0]
if arm.animation_data: arm.animation_data.action=None
o=[o for o in sc.objects if o.type=='MESH'][0]
mw=o.matrix_world; inv=mw.inverted()
def sm(a,b,x):
    t=min(1,max(0,(x-a)/(b-a))); return t*t*(3-2*t)
front=min((mw@v.co).y for v in o.data.vertices if abs((mw@v.co).x)<0.03 and 1.40<(mw@v.co).z<1.44)
print('front',front)
o.shape_key_add(name='Basis'); k=o.shape_key_add(name='Open'); n=0
for v in o.data.vertices:
    w=mw@v.co
    if w.y>front+0.06: continue
    wt=(1-sm(0.034,0.058,abs(w.x-0.005)))*sm(1.442,1.436,w.z)*sm(1.385,1.41,w.z)
    if wt<=0: continue
    k.data[v.index].co=inv@(w+mathutils.Vector((0,0.002,-0.015))*wt); n+=1
print('moved',n)
if len(sys.argv)>4 and sys.argv[-1]=='preview':
    k.value=1
    cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera=cam
    cam.data.type='ORTHO'; cam.data.ortho_scale=0.2; cam.location=(0,-1,1.47); cam.rotation_euler=(1.5708,0,0)
    sc.render.engine='BLENDER_WORKBENCH'; sc.display.shading.color_type='TEXTURE'; sc.display.shading.light='FLAT'
    sc.render.resolution_x=sc.render.resolution_y=400; sc.render.filepath='/home/claude/amira3d/open.png'
    bpy.ops.render.render(write_still=True); sys.exit()
for im in bpy.data.images:
    if im.size[0]>2048: im.scale(2048,2048)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_image_format='WEBP', export_image_quality=82, export_morph=True, export_animations=True, export_animation_mode='ACTIONS')
