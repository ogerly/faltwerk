// faltwerk (WP-2026-12-17-FEAT-KRAKEN, WH-007 §8): transform-only GLB tile merger.
//
// Appends a convention-clean tile GLB (one top-level node = one model, WH-007 §2) to the live tiles.glb
// WITHOUT Blender: pure glTF node-level edits — the tile's JSON tree is copied in (nodes, meshes,
// accessors, bufferViews, materials appended; its BIN bytes appended, 4-aligned) and every appended
// child node is re-oriented so the tile's FACADE (+X) faces SOUTH (+z), the tile convention. As with
// the Blender merge (scripts/blender-cave-tile.py): the loader resets the top-level transform, so the
// −90° yaw is applied to the CHILDREN: t' = (−z, y, x), q' = RotY(−90°) ⊗ q.
//
// Why not always Blender: geometry work (renames, rebuilds, bmesh edits) needs it — but a tile that
// already follows the contract only needs this transform pass, and this runs anywhere Node runs
// (no Windows/WSL-interop dependency; written when binfmt WSLInterop was broken mid-session).
//
// Usage: node scripts/merge-tile.mjs --src public/models/tiles.glb --tile <tile.glb> --out <out.glb> [--top <name>]
// Safety asserts (abort instead of guessing): no images/textures/samplers/skins/animations in the tile,
// identical extensionsUsed on both files, exactly one top-level node in the tile, unique model name.
import fs from 'node:fs';

const argv = process.argv.slice(2);
const arg = (k, dflt) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : dflt; };
const SRC = arg('src'), TILE = arg('tile'), OUT = arg('out'), TOP = arg('top', null);

const fail = (m) => { console.error('ABORT:', m); process.exit(2); };

function parseGlb(path) {
  const b = fs.readFileSync(path);
  if (b.toString('ascii', 0, 4) !== 'glTF') fail(path + ': not a GLB');
  const jsonLen = b.readUInt32LE(12);
  const json = JSON.parse(b.slice(20, 20 + jsonLen).toString());
  const binStart = 20 + jsonLen;
  const binLen = b.readUInt32LE(binStart); // length field of the BIN chunk (type sits at +4)
  const bin = b.slice(binStart + 8, binStart + 8 + binLen);
  if (bin.length < (json.buffers || [{ byteLength: 0 }])[0].byteLength) fail(path + ': BIN chunk shorter than buffers[0].byteLength');
  return { json, bin };
}
const qMul = (a, b) => ([ // a ⊗ b (glTF xyzw)
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
]);
const S2 = Math.SQRT1_2;
const Q_YAW = [0, -S2, 0, S2]; // RotY(-90°): +X -> +Z (the facade turn, verified on the cave tile)

const src = parseGlb(SRC);
const tile = parseGlb(TILE);
const sj = src.json, tj = tile.json;

for (const k of ['images', 'textures', 'samplers', 'skins', 'animations']) {
  if ((tj[k] || []).length) fail(`tile has ${k} - use the Blender merge instead (scripts/blender-*-tile.py)`);
}
if (JSON.stringify(tj.extensionsUsed || []) !== JSON.stringify(sj.extensionsUsed || [])) {
  fail('extensionsUsed differ: ' + JSON.stringify([tj.extensionsUsed, sj.extensionsUsed]));
}
const tTopIdx = tj.scenes[0].nodes[0];
if (tj.scenes[0].nodes.length !== 1) fail('tile has ' + tj.scenes[0].nodes.length + ' top-level nodes');
const tTop = tj.nodes[tTopIdx];
const name = tTop.name;
if (TOP && name !== TOP) fail(`tile top is "${name}", expected "${TOP}"`);
if (sj.nodes.some((n) => n.name === name)) fail(`"${name}" already exists in src`);

// ---- remap tables (tile index -> src index) -----------------------------------------------------
const nodesOut = sj.nodes.length, meshesOut = sj.meshes.length, accOut = sj.accessors.length;
const bvOut = sj.bufferViews.length, matOut = sj.materials.length;
const nodeMap = new Map(), meshMap = new Map(), accMap = new Map(), bvMap = new Map(), matMap = new Map();

// BIN: append the tile's referenced bufferViews as new aligned blocks
const chunks = [src.bin];
let binLen = src.bin.length;
const pad4 = (n) => (4 - (n % 4)) % 4;
for (let i = 0; i < tj.bufferViews.length; i++) {
  const bv = tj.bufferViews[i];
  if (bv.byteStride) fail('bufferView byteStride unsupported'); // (not produced by the owner's exporter)
  const data = tile.bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength);
  const pad = Buffer.alloc(pad4(binLen));
  chunks.push(pad, data);
  bvMap.set(i, sj.bufferViews.length); // the index it will HAVE once pushed below (INCIDENT 2026-12-18:
  sj.bufferViews.push({ ...bv, byteOffset: binLen + pad.length, byteLength: data.length }); // the old
  binLen += pad.length + data.length; // 'bvOut + sj.bufferViews.length' double-counted -> all 96
} // accessor references out of bounds, the whole file unparseable. NEVER add the prefix again.

const copyAcc = (i) => {
  if (accMap.has(i)) return accMap.get(i);
  const a = tj.accessors[i];
  const out = sj.accessors.length;
  sj.accessors.push({ ...a, bufferView: a.bufferView === undefined ? undefined : bvMap.get(a.bufferView) });
  accMap.set(i, out);
  return out;
};
const copyMesh = (i) => {
  if (meshMap.has(i)) return meshMap.get(i);
  const m = tj.meshes[i];
  const out = sj.meshes.length;
  sj.meshes.push({
    ...m,
    primitives: m.primitives.map((p) => ({
      ...p,
      indices: p.indices === undefined ? undefined : copyAcc(p.indices),
      attributes: Object.fromEntries(Object.entries(p.attributes).map(([k, v]) => [k, copyAcc(v)])),
      targets: p.targets === undefined ? undefined : p.targets, // (asserted away: no extras beyond accessors)
      material: p.material === undefined ? undefined : matMap.get(p.material) ?? (() => {
        const mm = tj.materials[p.material];
        const mi = sj.materials.length; // (INCIDENT 2026-12-18: was 'matOut + sj.materials.length' —
        sj.materials.push(JSON.parse(JSON.stringify(mm))); // double-counted -> refs to 8/9, only 0-5
        matMap.set(p.material, mi);        // exist -> the whole file failed to load in three.js)
        return mi;
      })(),
    })),
  });
  meshMap.set(i, out);
  return out;
};
const copyNode = (i) => {
  if (nodeMap.has(i)) return nodeMap.get(i);
  const n = tj.nodes[i];
  const out = sj.nodes.length;
  nodeMap.set(i, out); // reserve before children (cycles are illegal in glTF anyway)
  const copy = JSON.parse(JSON.stringify(n));
  copy.mesh = n.mesh === undefined ? undefined : copyMesh(n.mesh);
  copy.children = (n.children || []).map(copyNode);
  sj.nodes.push(copy);
  return out;
};

// the tile's whole tree, then re-orient the APPENDED CHILDREN (facade +X -> south +z)
const newTop = (() => {
  const out = sj.nodes.length;
  const copy = JSON.parse(JSON.stringify(tTop));
  copy.children = (tTop.children || []).map((i) => {
    const ci = copyNode(i);
    const c = sj.nodes[ci];
    if (c.translation) c.translation = [-c.translation[2], c.translation[1], c.translation[0]];
    if (c.rotation) c.rotation = qMul(Q_YAW, c.rotation);
    else c.rotation = [Q_YAW[0], Q_YAW[1], Q_YAW[2], Q_YAW[3]];
    return ci;
  });
  sj.nodes.push(copy);
  return out;
})();
sj.scenes[0].nodes.push(newTop);

// ---- repack -------------------------------------------------------------------------------------
const bin = Buffer.concat(chunks);
const binPad = Buffer.alloc(pad4(bin.length));
const binFinal = Buffer.concat([bin, binPad]);
sj.buffers[0].byteLength = bin.length; // (INCIDENT 2026-12-18: never updated before — three.js slices
// the embedded buffer to byteLength, so the appended bufferViews fell outside it; the structure dump
// checked against the CHUNK length, not this field. byteLength = the buffer, padding is chunk-only.)
let jsonStr = Buffer.from(JSON.stringify(sj));
const jsonPad = Buffer.alloc((4 - (jsonStr.length % 4)) % 4, 0x20); // JSON chunk pads with spaces
jsonStr = Buffer.concat([jsonStr, jsonPad]);
const total = 12 + 8 + jsonStr.length + 8 + binFinal.length;
const out = Buffer.alloc(total);
out.write('glTF', 0, 'ascii'); out.writeUInt32LE(2, 4); out.writeUInt32LE(total, 8);
out.writeUInt32LE(jsonStr.length, 12); out.write('JSON', 16, 'ascii');
jsonStr.copy(out, 20);
out.writeUInt32LE(binFinal.length, 20 + jsonStr.length); out.write('BIN\0', 24 + jsonStr.length, 'ascii');
binFinal.copy(out, 28 + jsonStr.length);
fs.writeFileSync(OUT, out);

console.log(`merged "${name}" -> ${OUT}`);
console.log(`  nodes ${nodesOut}+${sj.nodes.length - nodesOut} (${sj.nodes.length}), meshes ${meshesOut}+${sj.meshes.length - meshesOut}, accessors ${accOut}+${sj.accessors.length - accOut}, bufferViews ${bvOut}+${sj.bufferViews.length - bvOut}, materials ${matOut}+${sj.materials.length - matOut}`);
console.log(`  top-level tiles: ${sj.scenes[0].nodes.length} | bin ${src.bin.length}+${binFinal.length - src.bin.length} B`);
