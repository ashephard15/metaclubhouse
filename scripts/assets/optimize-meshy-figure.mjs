import { NodeIO } from '@gltf-transform/core';
import { textureCompress } from '@gltf-transform/functions';
import sharp from 'sharp';
const io = new NodeIO();
const doc = await io.read('p.glb');
for (const mat of doc.getRoot().listMaterials()) {
  mat.getNormalTexture()?.setName('normal'); mat.getMetallicRoughnessTexture()?.setName('mr'); mat.getBaseColorTexture()?.setName('base');
}
await doc.transform(
  textureCompress({ encoder: sharp, targetFormat: 'jpeg', pattern: /normal|mr/, resize: [1024, 1024], quality: 90 }),
  textureCompress({ encoder: sharp, targetFormat: 'jpeg', pattern: /base/, resize: [2048, 2048], quality: 88 }),
);
// 1.7 m tall
let min = Infinity, max = -Infinity;
for (const m of doc.getRoot().listMeshes()) for (const pr of m.listPrimitives()) { const a = pr.getAttribute('POSITION'); for (let i = 0; i < a.getCount(); i++) { const y = a.getElement(i, [])[1]; min = Math.min(min, y); max = Math.max(max, y); } }
const s = 1.7 / (max - min);
for (const n of doc.getRoot().listNodes()) if (n.getMesh()) n.setScale([s, s, s]);
console.log('height', (max - min).toFixed(3));
await io.write(process.argv[2], doc);
