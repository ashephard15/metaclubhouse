"""Import an FBX whose textures sit beside it, attach BaseColor/Normal/Roughness/Metallic, save as .blend.
Usage: bpy-python fbx_with_tex.py DIR OUT.blend"""
import sys, glob, os, bpy
d, out = sys.argv[1], sys.argv[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=glob.glob(os.path.join(d, '*.fbx'))[0])
find = lambda k: (glob.glob(os.path.join(d, f'*{k}*.png')) or [None])[0]
mat = bpy.data.materials.new('Material_01'); mat.use_nodes = True
nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']
def tex(key, socket, color=True):
    p = find(key)
    if not p: return
    n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(p)
    if not color: n.image.colorspace_settings.name = 'Non-Color'
    if socket == 'Normal':
        nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(n.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    else:
        nt.links.new(n.outputs['Color'], bsdf.inputs[socket])
tex('BaseColor', 'Base Color'); tex('Normal', 'Normal', False); tex('Roughness', 'Roughness', False); tex('Metallic', 'Metallic', False)
for o in bpy.data.objects:
    if o.type == 'MESH':
        o.data.materials.clear(); o.data.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath=out)
print('ok', out)
