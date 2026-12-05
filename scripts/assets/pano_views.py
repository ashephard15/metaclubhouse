"""Cut flat (normal-camera, no wrap-around) views out of an equirectangular panorama and
work out where marked areas of the panorama land in each view.
usage: pano_views.py pano.png outdir spec.json
spec.json: {"pitch": 12, "views": {"name": [yawdeg, hfov]}, "boxes": {"id": [x0,y0,x1,y1]}}  (panorama pixels)
writes outdir/<name>.jpg (1920x1080) and outdir/views.json with each box's position in each view that shows it."""
import sys, json, numpy as np, cv2
from PIL import Image, ImageFilter
pano = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(np.float32)
PH, PW = pano.shape[:2]
out = sys.argv[2]; spec = json.load(open(sys.argv[3]))
W, H = 1920, 1080
big = cv2.resize(pano, (PW * 2, PH * 2), interpolation=cv2.INTER_LANCZOS4)
pitch = np.radians(spec.get('pitch', 12))
res = {}
for name, (yawd, hfovd) in spec['views'].items():
    yaw, hfov = np.radians(yawd), np.radians(hfovd)
    f = (W / 2) / np.tan(hfov / 2)
    xs, ys = np.meshgrid(np.arange(W) - W / 2 + 0.5, np.arange(H) - H / 2 + 0.5)
    dx, dy, dz = xs, -ys, np.full_like(xs, f)
    y2 = dy * np.cos(pitch) + dz * np.sin(pitch); z2 = -dy * np.sin(pitch) + dz * np.cos(pitch)
    az = np.arctan2(dx, z2) + yaw
    el = np.arctan2(y2, np.hypot(dx, z2))
    u = ((az / (2 * np.pi) + 0.5) % 1.0) * PW * 2
    v = (0.5 - el / np.pi) * PH * 2
    img = cv2.remap(big, u.astype(np.float32), v.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_WRAP)
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).filter(ImageFilter.UnsharpMask(2, 60, 2)).save(f'{out}/{name}.jpg', quality=88)
    boxes = {}
    for bid, (x0, y0, x1, y1) in spec.get('boxes', {}).items():
        pts = []
        for px in np.linspace(x0, x1, 9):
            for py in np.linspace(y0, y1, 9):
                a = (px / PW - 0.5) * 2 * np.pi - yaw
                a = (a + np.pi) % (2 * np.pi) - np.pi
                e = (0.5 - py / PH) * np.pi
                d = np.array([np.cos(e) * np.sin(a), np.sin(e), np.cos(e) * np.cos(a)])
                # undo pitch
                yy = d[1] * np.cos(pitch) - d[2] * np.sin(pitch); zz = d[1] * np.sin(pitch) + d[2] * np.cos(pitch)
                if zz <= 0.05: continue
                pts.append((W / 2 + f * d[0] / zz, H / 2 - f * yy / zz))
        if len(pts) < 40: continue
        p = np.array(pts); bx = [p[:, 0].min(), p[:, 1].min(), p[:, 0].max(), p[:, 1].max()]
        vis = (min(bx[2], W) - max(bx[0], 0)) * (min(bx[3], H) - max(bx[1], 0)) / ((bx[2] - bx[0]) * (bx[3] - bx[1]))
        if vis > 0.6: boxes[bid] = [round(max(bx[0], 0)), round(max(bx[1], 0)), round(min(bx[2], W)), round(min(bx[3], H))]
    res[name] = {'yaw': yawd, 'hfov': hfovd, 'boxes': boxes}
json.dump(res, open(f'{out}/views.json', 'w'), indent=1)
print(json.dumps(res))
