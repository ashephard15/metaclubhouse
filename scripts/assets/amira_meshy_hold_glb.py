import bpy, mathutils, math, sys
args=sys.argv[sys.argv.index('--')+1:]
mode=args[0]
cfg=[float(x) for x in args[1:]] if len(args)>1 else []
P='/home/claude/guide2/meshy/20261210_183420_amira-clipboard_01a262f3/'
bpy.ops.wm.read_factory_settings(use_empty=True)
def grab(path, newname):
    before=set(bpy.data.objects); acts_before=set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=path)
    new=[a for a in bpy.data.actions if a not in acts_before]
    for a in new: a.use_fake_user=True; a.name=newname
    for o in set(bpy.data.objects)-before: bpy.data.objects.remove(o, do_unlink=True)
grab(P+'idle.glb','Idle')
grab(P+'wave.glb','Wave_One_Hand')
acts_before=set(bpy.data.actions)
bpy.ops.import_scene.gltf(filepath=P+'talk-right-hand.glb')
for a in bpy.data.actions:
    if a not in acts_before: a.name='Talk_with_Right_Hand_Open'
sc=bpy.context.scene
arm=[o for o in sc.objects if o.type=='ARMATURE'][0]
body=[o for o in sc.objects if o.type=='MESH'][0]
for o in [o for o in sc.objects if o.type=='MESH' and o!=body and o.parent is None]: bpy.data.objects.remove(o)
print('actions',[a.name for a in bpy.data.actions], 'bones',[b.name for b in arm.data.bones][:6])
if arm.animation_data is None: arm.animation_data_create()
arm.animation_data.action=None
for pb in arm.pose.bones: pb.rotation_quaternion=(1,0,0,0); pb.location=(0,0,0)
bpy.context.view_layer.update()
# --- jaw shape for talking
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
# --- left arm cradling pose, made into its own action
def aim(name, d):
    pb=arm.pose.bones[name]
    cur=(arm.matrix_world.to_3x3()@pb.matrix.to_3x3())@mathutils.Vector((0,1,0))
    q=cur.rotation_difference(mathutils.Vector(d).normalized())
    m=pb.matrix.copy(); loc=m.to_translation()
    rot=(q.to_matrix()@m.to_3x3()).to_4x4(); rot.translation=loc
    pb.matrix=rot; bpy.context.view_layer.update()
ua=cfg[0:3] if len(cfg)>=3 else [0.1,-0.1,-1]
fa=cfg[3:6] if len(cfg)>=6 else [-0.25,-0.95,0.2]
ha=cfg[6:9] if len(cfg)>=9 else [-0.3,-0.85,0.4]
aim('LeftArm',ua); aim('LeftForeArm',fa); aim('LeftHand',ha)
hold=bpy.data.actions.new('Hold_Clipboard_Left'); hold.use_fake_user=True
arm.animation_data.action=hold
for b in ['LeftArm','LeftForeArm','LeftHand']:
    pb=arm.pose.bones[b]; pb.rotation_mode='QUATERNION'
    for f in (1,30): pb.keyframe_insert('rotation_quaternion', frame=f)
# --- clipboard in the left hand
with bpy.data.libraries.load('/home/claude/guide2/clip.blend') as (src, dst): dst.objects=[x for x in src.objects if x.startswith('Mesh')]
clip=dst.objects[0]; sc.collection.objects.link(clip); clip.name='Clipboard'; clip.data.name='Clipboard'
co=cfg[9:12] if len(cfg)>=12 else [0.05,-0.03,0.12]
cr=cfg[12:15] if len(cfg)>=15 else [-10,-20,25]
H=arm.matrix_world@arm.pose.bones['LeftHand'].head
target=mathutils.Matrix.Translation(H+mathutils.Vector(co))@mathutils.Euler([math.radians(x) for x in cr],'XYZ').to_matrix().to_4x4()@mathutils.Matrix.Diagonal((0.18,0.18,0.18,1))
clip.parent=arm; clip.parent_type='BONE'; clip.parent_bone='LeftHand'; bpy.context.view_layer.update()
clip.matrix_world=target; bpy.context.view_layer.update()
if mode=='preview':
    # show the hold on top of the talking clip, like the game does
    for name,loc,rot in [('front',(0,-4,1.0),(1.5708,0,0)),('side',(4,0,1.0),(1.5708,0,1.5708))]:
        cam=bpy.data.objects.new(name,bpy.data.cameras.new(name)); sc.collection.objects.link(cam); sc.camera=cam
        cam.data.type='ORTHO'; cam.data.ortho_scale=1.2; cam.location=loc; cam.rotation_euler=rot
        sc.render.engine='BLENDER_WORKBENCH'; sc.display.shading.color_type='TEXTURE'; sc.display.shading.light='STUDIO'
        sc.render.resolution_x=360; sc.render.resolution_y=360; sc.render.filepath=f'/home/claude/guide2/h-{name}.png'
        bpy.ops.render.render(write_still=True)
    sys.exit()
arm.animation_data.action=None
for pb in arm.pose.bones: pb.rotation_quaternion=(1,0,0,0); pb.location=(0,0,0)
for p in body.data.polygons: p.use_smooth=True
for im in bpy.data.images:
    if im.size[0]>2048: im.scale(2048,2048)
bpy.ops.export_scene.gltf(filepath='/home/claude/guide2/amira2.glb', export_format='GLB', export_image_format='WEBP', export_image_quality=92, export_morph=True, export_animations=True, export_animation_mode='ACTIONS')
