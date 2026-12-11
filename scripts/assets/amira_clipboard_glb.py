import bpy, mathutils, math, sys
args=sys.argv[sys.argv.index('--')+1:]
mode=args[0]  # 'preview' or 'export'
off=[float(x) for x in args[1:4]] if len(args)>3 else [0.09,-0.05,0.08]
tilt=float(args[4]) if len(args)>4 else -25
bpy.ops.wm.open_mainfile(filepath='/home/claude/guide2/guide.blend')
sc=bpy.context.scene
arm=[o for o in sc.objects if o.type=='ARMATURE'][0]
body=[o for o in sc.objects if o.type=='MESH'][0]
# --- talking mouth: lower lip and chin drop
if arm.animation_data: arm.animation_data.action=None
for pb in arm.pose.bones: pb.rotation_quaternion=(1,0,0,0); pb.location=(0,0,0)
bpy.context.view_layer.update()
mw=body.matrix_world; inv=mw.inverted()
def sm(a,b,x):
    t=min(1,max(0,(x-a)/(b-a))); return t*t*(3-2*t)
front=min((mw@v.co).y for v in body.data.vertices if abs((mw@v.co).x)<0.03 and 1.42<(mw@v.co).z<1.47)
if not body.data.shape_keys: body.shape_key_add(name='Basis')
k=body.shape_key_add(name='Open'); n=0
for v in body.data.vertices:
    w=mw@v.co
    if w.y>front+0.06: continue
    wt=(1-sm(0.034,0.058,abs(w.x)))*sm(1.468,1.461,w.z)*sm(1.405,1.43,w.z)
    if wt<=0: continue
    k.data[v.index].co=inv@(w+mathutils.Vector((0,0.002,-0.015))*wt); n+=1
print('mouth verts',n)
# --- clipboard in the right hand, placed in the clipboard idle pose
with bpy.data.libraries.load('/home/claude/guide2/clip.blend') as (src, dst): dst.objects=[n for n in src.objects if n.startswith('Mesh')]
clip=dst.objects[0]; sc.collection.objects.link(clip); clip.name='Clipboard'; clip.data.name='Clipboard'
clip.scale=(0.18,0.18,0.18)
arm.animation_data.action=bpy.data.actions['Holding_a_clip_board___Idele']; sc.frame_set(30); bpy.context.view_layer.update()
pb=arm.pose.bones['mixamorig:RightHand']; H=arm.matrix_world@pb.head
print('hand',H)
target=mathutils.Matrix.Translation(H+mathutils.Vector(off))@mathutils.Euler((math.radians(tilt),0,0)).to_matrix().to_4x4()@mathutils.Matrix.Diagonal((0.18,0.18,0.18,1))
clip.parent=arm; clip.parent_type='BONE'; clip.parent_bone='mixamorig:RightHand'
bpy.context.view_layer.update()
clip.matrix_world=target
bpy.context.view_layer.update()
if mode=='preview':
    for name,loc,rot in [('front',(0,-4,1.0),(1.5708,0,0)),('side',(-4,0,1.0),(1.5708,0,-1.5708))]:
        cam=bpy.data.objects.new(name,bpy.data.cameras.new(name)); sc.collection.objects.link(cam); sc.camera=cam
        cam.data.type='ORTHO'; cam.data.ortho_scale=1.0; cam.location=loc; cam.rotation_euler=rot
        sc.render.engine='BLENDER_WORKBENCH'; sc.display.shading.color_type='TEXTURE'; sc.display.shading.light='STUDIO'
        sc.render.resolution_x=300; sc.render.resolution_y=300; sc.render.filepath=f'/home/claude/guide2/clip-{name}.png'
        bpy.ops.render.render(write_still=True)
    sys.exit()
arm.animation_data.action=None
for pb in arm.pose.bones: pb.rotation_quaternion=(1,0,0,0); pb.location=(0,0,0)
for p in body.data.polygons: p.use_smooth = True
for im in bpy.data.images:
    if im.size[0]>2048: im.scale(2048,2048)
bpy.ops.export_scene.gltf(filepath='/home/claude/guide2/amira.glb', export_format='GLB', export_image_format='WEBP', export_image_quality=92, export_morph=True, export_animations=True, export_animation_mode='ACTIONS')
