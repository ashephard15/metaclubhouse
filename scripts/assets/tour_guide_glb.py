import bpy, os, bmesh
T='/home/claude/guide/tex/Texture/'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath='/home/claude/guide/fbx/Fbx/Atnafbx.fbx')
# hidden under clothes: remove
for n in ['Bra','Underwear_Bottoms']:
    o=bpy.data.objects.get(n)
    if o: bpy.data.objects.remove(o)
def img(name):
    p=T+name
    return bpy.data.images.load(p) if os.path.exists(p) else None
def setup(mat, diff=None, norm=None, alpha=None, color=None, rough=0.7, metal=0.0):
    mat.use_nodes=True; nt=mat.node_tree; nt.nodes.clear()
    out=nt.nodes.new('ShaderNodeOutputMaterial'); b=nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(b.outputs[0], out.inputs[0])
    b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if color: b.inputs['Base Color'].default_value=(*color,1)
    if diff and img(diff):
        t=nt.nodes.new('ShaderNodeTexImage'); t.image=img(diff); nt.links.new(t.outputs[0], b.inputs['Base Color'])
    if norm and img(norm):
        t=nt.nodes.new('ShaderNodeTexImage'); t.image=img(norm); t.image.colorspace_settings.name='Non-Color'
        nm=nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(t.outputs[0], nm.inputs['Color']); nt.links.new(nm.outputs[0], b.inputs['Normal'])
    if alpha and img(alpha):
        t=nt.nodes.new('ShaderNodeTexImage'); t.image=img(alpha); t.image.colorspace_settings.name='Non-Color'
        nt.links.new(t.outputs[0], b.inputs['Alpha'])
        mat.blend_method='HASHED' if hasattr(mat,'blend_method') else None
M={
 'Std_Skin_Head':('Std_Skin_Head_Diffuse.jpg','Std_Skin_Head_Normal.png',None),
 'Std_Skin_Body':('Std_Skin_Body_Diffuse.jpg','Std_Skin_Body_Normal.png',None),
 'Std_Skin_Arm':('Std_Skin_Arm_Diffuse.jpg','Std_Skin_Arm_Normal.png',None),
 'Std_Skin_Leg':('Std_Skin_Leg_Diffuse.jpg','Std_Skin_Leg_Normal.png',None),
 'Std_Nails':('Std_Nails_Diffuse.jpg','Std_Nails_Normal.png',None),
 'Std_Eyelash':('Std_Eyelash_Diffuse.jpg',None,'Std_Eyelash_Opacity.jpg'),
 'Std_Upper_Teeth':('Std_Upper_Teeth_Diffuse.png',None,None),
 'Std_Lower_Teeth':('Std_Lower_Teeth_Diffuse.png',None,None),
 'Std_Tongue':('Std_Tongue_Diffuse.png','Std_Tongue_Normal.png',None),
 'Std_Eye_L':('Std_Cornea_L_Diffuse.png',None,None),'Std_Eye_R':('Std_Cornea_L_Diffuse.png',None,None),
 'lambert3':('01Hair_Tex.jpg',None,'01Hair_Trans.jpg'),
 'lambert2':('Jacket_Tex.jpg','Jacket_norm.jpg',None),
 'blinn_Shirt':('cloth_blinn_Shirt_BaseColor.png','cloth_blinn_Shirt_Normal.png',None),
 'lambert4':('pant_diffuse.png','pant_normal.png',None),
}
for m in bpy.data.materials:
    if m.name in M: d,n,a=M[m.name]; setup(m,d,n,a, rough=0.5 if 'Skin' in m.name else 0.8)
    elif m.name.startswith('Std_Cornea'): setup(m,'Std_Cornea_L_Diffuse.png',rough=0.05)
    elif 'shoes' in m.name: setup(m,color=(0.03,0.03,0.03) if 'grey' not in m.name else (0.25,0.25,0.25),rough=0.4)
    elif m.name=='lambert5': setup(m,color=(0.8,0.6,0.2),rough=0.3,metal=1)
# hide cornea (transparent overlay) to avoid sorting artifacts
eye=bpy.data.objects.get('CC_Base_Eye')
# decimate hair, keep shape keys elsewhere
hair=bpy.data.objects['45_Hair3a_1']
mod=hair.modifiers.new('dec','DECIMATE'); mod.ratio=0.15
bpy.context.view_layer.objects.active=hair; hair.select_set(True)
bpy.ops.object.modifier_apply(modifier='dec')
# keep only needed shape keys on body
keep={'Basis','Open','Explosive','Dental_Lip','Tight_O','Tight','Wide','Affricate','Lip_Open','Eye_Blink','Mouth_Smile','Brow_Raise_L','Brow_Raise_R'}
body=bpy.data.objects['CC_Base_Body']
for kb in list(body.data.shape_keys.key_blocks):
    if kb.name not in keep: body.shape_key_remove(kb)
tong=bpy.data.objects['CC_Base_Tongue']
if tong.data.shape_keys:
    for kb in list(tong.data.shape_keys.key_blocks)[::-1]: tong.shape_key_remove(kb)
# report height
import mathutils
zs=[ (o.matrix_world@mathutils.Vector(c)).z for o in bpy.data.objects if o.type=='MESH' for c in o.bound_box]
print('height', min(zs), max(zs))
arm=bpy.data.objects['Armature']; print('bones', [b.name for b in arm.data.bones][:80])
for im in bpy.data.images:
    if im.size[0]>1024: im.scale(1024, int(im.size[1]*1024/im.size[0]))
bpy.ops.export_scene.gltf(filepath='/home/claude/guide/tour-guide.glb', export_format='GLB', export_image_format='WEBP', export_image_quality=80, export_morph=True, export_skins=True, export_animations=False, export_apply=False)
