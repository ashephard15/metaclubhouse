import * as THREE from 'three';

/**
 * Treasures you hold in your hand, as real 3D objects:
 *  - a few are built in code (the Clubhouse's gold coin and golden key),
 *  - anything with only a picture becomes a thick cut-out: the picture's outline extruded into a
 *    shaped piece with a back and sides, so it has depth when you turn it in your hand.
 * Sizes are in metres; every object is about `size` tall and centred on its middle.
 */

const gold = () => new THREE.MeshStandardMaterial({ color: 0xf0c050, metalness: 0.55, roughness: 0.32, emissive: 0x3a2400, emissiveIntensity: 0.35 });

function coinFace(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(220, 200, 40, 256, 256, 260); g.addColorStop(0, '#ffe08a'); g.addColorStop(1, '#b8862a');
  x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  x.strokeStyle = '#8a5a10'; x.lineWidth = 10; x.beginPath(); x.arc(256, 256, 232, 0, 7); x.stroke();
  for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2; x.fillStyle = '#9a6a18'; x.beginPath(); x.arc(256 + 246 * Math.cos(a), 256 + 246 * Math.sin(a), 5, 0, 7); x.fill(); }
  // a temple front: steps, four columns and a pediment
  x.fillStyle = '#9a6a16'; x.strokeStyle = '#ffe9a8'; x.lineWidth = 4;
  x.beginPath(); x.moveTo(150, 210); x.lineTo(256, 150); x.lineTo(362, 210); x.closePath(); x.fill(); x.stroke();
  x.fillRect(150, 212, 212, 18);
  for (let i = 0; i < 4; i++) { x.fillRect(165 + i * 56, 236, 26, 110); x.strokeRect(165 + i * 56, 236, 26, 110); }
  x.fillRect(140, 350, 232, 16); x.fillRect(128, 368, 256, 16);
  x.fillStyle = '#7a4e10'; x.font = 'bold 44px Georgia, serif'; x.textAlign = 'center';
  const txt = 'IMP·CAESAR·AVG';
  [...txt].forEach((ch, i) => {
    const a = -Math.PI * 0.95 + (i / (txt.length - 1)) * Math.PI * 0.9;
    x.save(); x.translate(256 + 190 * Math.cos(a), 256 + 190 * Math.sin(a)); x.rotate(a + Math.PI / 2); x.fillText(ch, 0, 14); x.restore();
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildHandProc(kind: 'coin' | 'key', size: number): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'coin') {
    const f = coinFace();
    const fm = new THREE.MeshStandardMaterial({ map: f, bumpMap: f, bumpScale: 3, metalness: 0.45, roughness: 0.38 });
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 96), [gold(), fm, fm]);
    c.rotation.x = Math.PI / 2; c.rotation.y = Math.PI / 2;
    g.add(c);
    g.scale.setScalar(size / 0.6);
  } else {
    const m = gold();
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 20, 64), m); bow.position.y = 0.62; g.add(bow);
    const gem = new THREE.Mesh(new THREE.SphereGeometry(0.085, 32, 24), new THREE.MeshStandardMaterial({ color: 0x2a9fe0, roughness: 0.08, metalness: 0.1 })); gem.position.y = 0.62; g.add(gem);
    for (const a of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 12), m); d.position.set(Math.cos(a) * 0.2, 0.62 + Math.sin(a) * 0.2, 0.04); g.add(d); }
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 24), m); col.position.y = 0.38; g.add(col);
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.8, 24), m); sh.position.y = -0.04; g.add(sh);
    for (const [y, w] of [[-0.4, 0.16], [-0.3, 0.1], [-0.2, 0.14]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, 0.05), m); b.position.set(w / 2 + 0.03, y, 0); g.add(b); }
    for (const o of g.children) o.position.y -= 0.17; // centre it
    g.scale.setScalar(size / 1.12);
  }
  return g;
}

/** Outline of the opaque part of a picture, as points in 0..1 (y up), from a small alpha grid. */
function traceOutline(img: HTMLImageElement, N = 96): THREE.Vector2[] | null {
  const ar = img.width / img.height;
  const gw = ar >= 1 ? N : Math.max(8, Math.round(N * ar)), gh = ar >= 1 ? Math.max(8, Math.round(N / ar)) : N;
  const c = document.createElement('canvas'); c.width = gw + 2; c.height = gh + 2;
  const x = c.getContext('2d')!;
  x.drawImage(img, 1, 1, gw, gh);
  const a = x.getImageData(0, 0, gw + 2, gh + 2).data;
  const W = gw + 2, H = gh + 2;
  const on = (i: number, j: number) => i >= 0 && j >= 0 && i < W && j < H && a[(j * W + i) * 4 + 3] > 100;
  // start at the left-most filled cell of the middle row, then walk the edge (Moore neighbourhood)
  let sx = -1, sy = Math.floor(H / 2);
  for (let j = 0; j < H && sx < 0; j++) { const row = (sy + j) % H; for (let i = 0; i < W; i++) if (on(i, row)) { sx = i; sy = row; break; } }
  if (sx < 0) return null;
  const dirs = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const pts: [number, number][] = [];
  let cx = sx, cy = sy, d = 4;
  for (let step = 0; step < W * H * 2; step++) {
    pts.push([cx, cy]);
    let found = false;
    for (let k = 0; k < 8; k++) {
      const nd = (d + 6 + k) % 8;
      const nx = cx + dirs[nd][0], ny = cy + dirs[nd][1];
      if (on(nx, ny)) { cx = nx; cy = ny; d = nd; found = true; break; }
    }
    if (!found || (cx === sx && cy === sy)) break;
  }
  if (pts.length < 8) return null;
  const keep = pts.filter((_, i) => i % 2 === 0);
  return keep.map(([i, j]) => new THREE.Vector2((i - 1) / gw, 1 - (j - 1) / gh));
}

/** A picture turned into a thick shaped piece, about `size` tall, with the picture on front and back. */
export function thickCutout(tex: THREE.Texture, size: number): THREE.Group {
  const g = new THREE.Group();
  const img = tex.image as HTMLImageElement;
  const ar = img.width / img.height;
  const w = ar >= 1 ? size : size * ar, h = ar >= 1 ? size / ar : size;
  const outline = traceOutline(img);
  const depth = size * 0.08;
  // average colour of the picture, for the sides
  const c = document.createElement('canvas'); c.width = c.height = 8;
  const cx = c.getContext('2d')!; cx.drawImage(img, 0, 0, 8, 8);
  const px = cx.getImageData(0, 0, 8, 8).data;
  let r = 0, gg = 0, b = 0, n = 0;
  for (let i = 0; i < 64; i++) if (px[i * 4 + 3] > 100) { r += px[i * 4]; gg += px[i * 4 + 1]; b += px[i * 4 + 2]; n++; }
  const side = new THREE.MeshStandardMaterial({ color: n ? new THREE.Color(r / n / 255, gg / n / 255, b / n / 255).multiplyScalar(0.75) : 0x8a6a40, roughness: 0.8 });
  const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide });
  if (!outline) {
    g.add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), face));
    return g;
  }
  const shape = new THREE.Shape(outline.map((p) => new THREE.Vector2((p.x - 0.5) * w, (p.y - 0.5) * h)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: depth * 0.3, bevelSize: depth * 0.25, bevelSegments: 2, curveSegments: 1 });
  geo.translate(0, 0, -depth / 2);
  // front and back faces show the picture: map x, y back into the picture
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5);
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  const opaqueFace = face.clone(); opaqueFace.transparent = false; opaqueFace.alphaTest = 0;
  g.add(new THREE.Mesh(geo, [opaqueFace, side]));
  return g;
}
