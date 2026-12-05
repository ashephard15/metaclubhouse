"""Make a talking frame by opening the mouth of a character picture (jaw drop + dark mouth).
usage: open_mouth.py in.png out.png cx cy hw"""
import sys, numpy as np, cv2
from PIL import Image
src, out = sys.argv[1], sys.argv[2]; cx, cy, hw = map(float, sys.argv[3:6])
im = np.asarray(Image.open(src).convert('RGBA')).astype(np.float32)
H, W = im.shape[:2]
drop = hw * 0.42
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
# lower jaw region: below the mouth line, fading out sideways and toward the chin
nx = (xx - cx) / (hw * 1.9)
below = np.clip((yy - cy + hw * 0.05) / (hw * 0.25), 0, 1)
chin = np.clip(1 - (yy - cy) / (hw * 3.2), 0, 1)
w = below * chin * np.clip(1 - nx * nx, 0, 1)
mx = xx; my = yy - drop * w
warped = cv2.remap(im, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
# mouth opening: dark ellipse between the lips with a hint of teeth
mw, mh = hw * 0.78, drop * 0.62
ey = cy + drop * 0.45
d = ((xx - cx) / mw) ** 2 + ((yy - ey) / mh) ** 2
a = np.clip((1 - d) * 4, 0, 1)
col = np.array([55, 18, 18], np.float32)
res = warped.copy()
res[..., :3] = res[..., :3] * (1 - a[..., None]) + col * a[..., None]
# upper teeth: a soft white band just under the upper lip
ty = ey - mh * 0.62
teeth = a * np.clip(1 - np.abs(yy - ty) / (mh * 0.28), 0, 1) * np.clip(1 - ((xx - cx) / (mw * 0.75)) ** 2, 0, 1)
teeth = np.clip(teeth * 1.6, 0, 1)
res[..., :3] = res[..., :3] * (1 - teeth[..., None] * 0.9) + np.array([240, 232, 220], np.float32) * teeth[..., None] * 0.9
# tongue hint at the bottom
tg = a * np.clip(1 - (((xx - cx) / (mw * 0.55)) ** 2 + ((yy - (ey + mh * 0.55)) / (mh * 0.45)) ** 2), 0, 1)
res[..., :3] = res[..., :3] * (1 - tg[..., None] * 0.7) + np.array([150, 60, 60], np.float32) * tg[..., None] * 0.7
Image.fromarray(np.clip(res, 0, 255).astype(np.uint8)).save(out)
