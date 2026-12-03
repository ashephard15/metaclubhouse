"""Convert a .blend/.fbx/.obj/.glb/.gltf model into a compact, normalised GLB for the game.
Textures shrunk to MAX px; model centred on x/z, base at y=0, scaled to 1 unit tall.
Usage: bpyenv/bin/python to_glb.py INPUT OUTPUT.glb [MAX=1024]"""
import sys, os, re, bpy, mathutils
src, out = sys.argv[1], sys.argv[2]
MAX = int(sys.argv[3]) if len(sys.argv) > 3 else 1024
ext = os.path.splitext(src)[1].lower()
if ext == '.blend':
    bpy.ops.wm.open_mainfile(filepath=src)
else:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    {'.fbx': lambda: bpy.ops.import_scene.fbx(filepath=src),
     '.obj': lambda: bpy.ops.wm.obj_import(filepath=src),
     '.glb': lambda: bpy.ops.import_scene.gltf(filepath=src),
     '.gltf': lambda: bpy.ops.import_scene.gltf(filepath=src)}[ext]()
# drop cameras/lights; keep meshes
for o in list(bpy.data.objects):
    if o.type not in ('MESH', 'EMPTY', 'ARMATURE'):
        bpy.data.objects.remove(o)
# Keep only the most detailed level (LOD0) and drop objects hidden from the scene
vl = bpy.context.view_layer
for o in list(bpy.data.objects):
    lod = re.search(r'LOD(\d+)', o.name)
    if (lod and lod.group(1) != '0') or o.name not in vl.objects:
        bpy.data.objects.remove(o)
meshes = [o for o in bpy.data.objects if o.type == 'MESH']
# Too detailed for a VR headset? Simplify to a target triangle budget (default 40k) without touching the UVs/textures
TARGET = int(os.environ.get('MAX_TRIS', '40000'))
total = sum(sum(len(p.vertices) - 2 for p in m.data.polygons) for m in meshes)
if total > TARGET:
    ratio = TARGET / total
    for m in meshes:
        mod = m.modifiers.new('decimate', 'DECIMATE'); mod.ratio = ratio; mod.use_collapse_triangulate = True
        bpy.context.view_layer.objects.active = m
        with bpy.context.temp_override(object=m, active_object=m):
            bpy.ops.object.modifier_apply(modifier=mod.name)
    print('decimated', total, '->', sum(sum(len(p.vertices) - 2 for p in m.data.polygons) for m in meshes))
for img in bpy.data.images:
    if img.size[0] > MAX or img.size[1] > MAX:
        s = MAX / max(img.size)
        img.scale(max(1, int(img.size[0] * s)), max(1, int(img.size[1] * s)))
# world-space bounds (Blender is Z-up)
pts = [o.matrix_world @ mathutils.Vector(c) for o in meshes for c in o.bound_box]
mn = mathutils.Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
mx = mathutils.Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
h = mx.z - mn.z
root = bpy.data.objects.new('root', None); bpy.context.scene.collection.objects.link(root)
for o in bpy.data.objects:
    if o is not root and o.parent is None:
        o.parent = root
root.location = (-(mn.x + mx.x) / 2 / h, -(mn.y + mx.y) / 2 / h, -mn.z / h)
root.scale = (1 / h, 1 / h, 1 / h)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_image_format='WEBP', export_image_quality=80, export_apply=True,
                          export_draco_mesh_compression_enable=False)
print('size', [round((mx[i] - mn[i]) / h, 3) for i in (0, 2, 1)], 'tris', sum(len(m.data.polygons) for m in meshes))
