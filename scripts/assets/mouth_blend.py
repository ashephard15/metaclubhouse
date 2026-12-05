"""Blend only the mouth of an open-mouth picture into the original character picture.
usage: mouth_blend.py original.png open.png out.png cx cy rx ry   (mouth centre and radii in original pixels)"""
import sys, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFilter
o, p, out = sys.argv[1:4]; cx, cy, rx, ry = map(int, sys.argv[4:8])
A = Image.open(o).convert('RGBA'); B = Image.open(p).convert('RGBA').resize(A.size)
# align B to A around the face
box = (cx - 160, cy - 160, cx + 160, cy + 100)
ga = cv2.cvtColor(np.asarray(A.convert('RGB').crop(box)), cv2.COLOR_RGB2GRAY).astype(np.float32)
gb = cv2.cvtColor(np.asarray(B.convert('RGB').crop(box)), cv2.COLOR_RGB2GRAY).astype(np.float32)
(dx, dy), _ = cv2.phaseCorrelate(ga, gb)
M = np.float32([[1, 0, -dx], [0, 1, -dy]])
Bal = Image.fromarray(cv2.warpAffine(np.asarray(B), M, A.size, flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE))
mask = Image.new('L', A.size, 0)
ImageDraw.Draw(mask).ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=255)
mask = mask.filter(ImageFilter.GaussianBlur(max(4, ry // 4)))
res = Image.composite(Bal, A, mask)
res.putalpha(A.getchannel('A'))
res.save(out); print('shift', round(dx, 1), round(dy, 1))
