"""Remove glass-transmission/sheen effects that make solid parts invisible in the browser.
Materials named *glass* become simple see-through (alpha blend) instead. Usage: fix_glb.py FILE.glb"""
import json, struct, sys
p = sys.argv[1]; b = bytearray(open(p, 'rb').read())
jlen = struct.unpack('<I', b[12:16])[0]
j = json.loads(b[20:20 + jlen])
drop = {'KHR_materials_transmission', 'KHR_materials_sheen', 'KHR_materials_volume', 'KHR_materials_ior'}
for m in j.get('materials', []):
    ext = m.get('extensions', {})
    glass = 'glass' in m.get('name', '').lower()
    for k in list(ext):
        if k in drop: ext.pop(k)
    if not ext: m.pop('extensions', None)
    if glass:
        m['alphaMode'] = 'BLEND'
        pb = m.setdefault('pbrMetallicRoughness', {})
        pb['baseColorFactor'] = [0.9, 0.95, 1.0, 0.25]
        pb.pop('baseColorTexture', None)
# Drop textures whose image failed to export (no data), and any material slot that points at them
imgs = j.get('images', [])
texs = j.get('textures', [])
def tex_ok(i):
    if i is None or i >= len(texs): return False
    t = texs[i]
    src = t.get('source', t.get('extensions', {}).get('EXT_texture_webp', {}).get('source'))
    return src is not None and src < len(imgs) and ('bufferView' in imgs[src] or 'uri' in imgs[src])
for t in texs:
    w = t.get('extensions', {}).get('EXT_texture_webp')
    if w and not tex_ok(texs.index(t)):
        t['extensions'].pop('EXT_texture_webp')
def clean(d):
    for k in list(d):
        v = d[k]
        if isinstance(v, dict) and 'index' in v and k.lower().endswith('texture') and not tex_ok(v['index']):
            d.pop(k)
        elif isinstance(v, dict):
            clean(v)
for m in j.get('materials', []):
    clean(m)
for key in ('extensionsUsed', 'extensionsRequired'):
    if key in j:
        j[key] = [e for e in j[key] if e not in drop]
        if not j[key]: j.pop(key)
data = json.dumps(j, separators=(',', ':')).encode()
data += b' ' * ((4 - len(data) % 4) % 4)
rest = b[20 + jlen:]
out = b[:12] + struct.pack('<I', len(data)) + b'JSON' + data + rest
out[8:12] = struct.pack('<I', len(out))
open(p, 'wb').write(out)
print('fixed', p)
