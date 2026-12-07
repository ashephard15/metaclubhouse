import bpy, math, mathutils, sys
SIGN=float(sys.argv[-1]) if sys.argv[-1].lstrip('-').replace('.','').isdigit() else 1.0
bpy.ops.wm.open_mainfile(filepath='/home/claude/hostess/host.blend')
o=[o for o in bpy.data.objects if o.type=='MESH'][0]
# dark brown hair for Amira
for m in bpy.data.materials:
    if m.node_tree:
        for n in m.node_tree.nodes:
            if n.type=='TEX_IMAGE' and n.image and 'LongHairABlondie' in n.image.name:
                n.image=bpy.data.images.load('/home/claude/hostess/Textures/LongHairABrownDark.png')
for im in bpy.data.images:
    lim=2048 if 'FemaleECC2130' in im.name else 1024
    if im.size[0]>lim: im.scale(lim, int(im.size[1]*lim/im.size[0]))
mw=o.matrix_world; inv=mw.inverted()
skin=[i for i,m in enumerate(o.data.materials) if m.name.startswith('Skin')][0]
vs=set()
for p in o.data.polygons:
    if p.material_index==skin: vs.update(p.vertices)
import bmesh
bm=bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table()
W=lambda v: mw@v.co
seed=min([v for v in bm.verts if abs(W(v).x)<0.004 and 1.52<W(v).z<1.53 and W(v).y<-0.13], key=lambda v: W(v).y)
ok=lambda v: W(v).y<-0.12 and abs(W(v).x)<0.07 and W(v).z>1.46 and (W(v).z<1.5595 or (abs(W(v).x)<0.026 and W(v).y>-0.1535 and W(v).z<1.58))
seen={seed}; st=[seed]
while st:
    v=st.pop()
    for e in v.link_edges:
        u=e.other_vert(v)
        if u not in seen and ok(u): seen.add(u); st.append(u)
LOWER={v.index for v in seen}
LIP=9; PIV=mathutils.Vector((0,-0.07,1.60))
def smooth(a,b,x):
    t=min(1,max(0,(x-a)/(b-a))); return t*t*(3-2*t)
sk0=o.shape_key_add(name='Basis'); sk=o.shape_key_add(name='Open'); sk.slider_max=1
ang=math.radians(7)*SIGN
R=mathutils.Matrix.Rotation(ang,4,'X')
n=0
for i in vs:
    w=mw@o.data.vertices[i].co
    if i not in LOWER: continue
    wt=(1-smooth(0.022,0.06,abs(w.x)))*smooth(1.45,1.50,w.z)
    side=smooth(0.018,0.03,abs(w.x))
    wt*=1-side*smooth(1.528,1.5595,w.z)
    if wt<=0: continue
    nw=PIV+(R@(w-PIV))
    sk.data[i].co=inv@(w.lerp(nw,wt)); n+=1
print('moved',n)
# dark mouth interior so the opening is not see-through
bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=(0,-0.125,1.552), segments=16, ring_count=8)
cav=bpy.context.active_object; cav.name='MouthInside'; cav.scale=(0.026,0.02,0.012)
mat=bpy.data.materials.new('MouthInside'); mat.use_nodes=True; mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(0.12,0.03,0.03,1); mat.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=0.9
cav.data.materials.append(mat)
for ob in list(bpy.data.objects):
    if ob.type in ('CAMERA','LIGHT'): bpy.data.objects.remove(ob)
bpy.ops.export_scene.gltf(filepath='/home/claude/hostess/amira.glb', export_format='GLB', export_image_format='WEBP', export_image_quality=82, export_morph=True, export_apply=False)
