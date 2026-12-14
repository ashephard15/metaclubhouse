"""Fit the three Meshy chest renders (closed+locked, open with gear, open empty) into the finds tent picture.
usage: place.py <renders dir> <tent jpg in> <out dir>
Paints out the old painted trunk under the table, and writes props/camp/chest-{closed,gear,empty}.png
(all three share one box, so they swap in place) plus the cleaned background."""
import sys, numpy as np, cv2
from PIL import Image, ImageFilter
rd, tent, out = sys.argv[1:4]
U = (416, 148, 1729, 1102)          # union of the three renders (incl. shadow)
S = 0.324                            # render px -> scene px
BOX_X, BOX_Y = 722, 616              # where the union's top-left lands in the 1920x1080 scene
for n in ['closed', 'gear', 'empty']:
    im = Image.open(f'{rd}/{n}.png').crop(U)
    im = im.resize((round(im.width * S), round(im.height * S)), Image.LANCZOS)
    a = np.array(im)
    rgb = cv2.cvtColor(a[..., :3], cv2.COLOR_RGB2BGR)
    rgb = cv2.edgePreservingFilter(rgb, flags=1, sigma_s=12, sigma_r=0.25)  # soften like brushwork
    rgb = cv2.cvtColor(rgb, cv2.COLOR_BGR2RGB).astype(np.float32)
    rgb = rgb * np.array([1.12, 0.96, 0.76]) + np.array([8, 2, -4])                                    # the tent's warm light
    a[..., :3] = rgb.clip(0, 255).astype(np.uint8)
    Image.fromarray(a).save(f'{out}/chest-{n}.png')
w, h = Image.open(f'{out}/chest-closed.png').size
print('box', [BOX_X, BOX_Y, BOX_X + w, BOX_Y + h])
# paint out the old trunk (it sat under the table at about 765..1055 x 645..860)
bg = cv2.imread(tent)
m = np.zeros(bg.shape[:2], np.uint8)
cv2.rectangle(m, (760, 640), (1060, 866), 255, -1)
bg = cv2.inpaint(bg, m, 9, cv2.INPAINT_TELEA)
# keep the filled area dim, like the shade under the table
sh = np.zeros(bg.shape[:2], np.float32); cv2.rectangle(sh, (760, 640), (1060, 866), 1, -1)
sh = cv2.GaussianBlur(sh, (61, 61), 0)[..., None]
bg = (bg * (1 - 0.35 * sh)).astype(np.uint8)
cv2.imwrite(f'{out}/2.jpg', bg, [cv2.IMWRITE_JPEG_QUALITY, 90])
