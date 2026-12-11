import bpy, sys
out=sys.argv[sys.argv.index('--')+1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath='/home/claude/guide2/in/explaining.glb')
src_objs=set(bpy.context.scene.objects)
keep={'Idle_11','Idle_12','Stand_and_Chat','Holding_a_clip_board___Idele','Welcoming_the_explorers','Explaining_information'}
acts=[a for a in bpy.data.actions if any(a.name.startswith(k) for k in keep)]
for a in list(acts): a.use_fake_user=True; a.name='SRC_'+a.name
for o in list(src_objs): bpy.data.objects.remove(o, do_unlink=True)
bpy.ops.import_scene.gltf(filepath='/home/claude/guide2/in/amira-limited.glb')
arm=[o for o in bpy.context.scene.objects if o.type=='ARMATURE'][0]
src_bones=None
print('limited bones', len(arm.data.bones), [b.name for b in arm.data.bones][:5])
for a in list(bpy.data.actions):
    if not a.name.startswith('SRC_'): bpy.data.actions.remove(a)
for a in list(bpy.data.actions): a.name=a.name[4:]
print('actions', [a.name for a in bpy.data.actions])
bpy.ops.wm.save_as_mainfile(filepath=out)
