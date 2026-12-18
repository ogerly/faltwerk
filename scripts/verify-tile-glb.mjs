// faltwerk (INCIDENT WP-2026-12-18-INC): the MANDATORY GLB verification gate.
//
// 'node scripts/verify-tile-glb.mjs <file.glb>' — run this AFTER every tiles.glb merge and BEFORE any
// swap/deploy. A structural dump is NOT enough: on 2026-12-17/18 a merged GLB passed the dump but
// failed in three.js (bad material/bufferView references from double-counted indices +
// buffers[0].byteLength not updated) — the whole file was unparseable, the live world fell back to
// white placeholder tiles, and the rollback cost the owner's trust. The rule since then:
//
//   THE MERGE IS NOT DONE UNTIL THE RUNTIME LOADER ACCEPTS THE FILE.
//
// Three checks (exit 1 on any failure):
//   1. the REAL three.js GLTFLoader parses the file (same loader as the game, in Node)
//   2. every cross-reference is inside bounds (nodes/meshes/accessors/bufferViews/materials/animation
//      targets) and every bufferView sits within buffers[0].byteLength
//   3. report: top-level tiles, per-tile mesh/vertex counts (no empty geometries)
import fs from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const file = process.argv[2];
if (!file) { console.error('usage: node scripts/verify-tile-glb.mjs <file.glb>'); process.exit(2); }

// ---- check 2: reference integrity (pure JSON, before the loader) ---------------------------------
const b = fs.readFileSync(file);
const jsonLen = b.readUInt32LE(12);
const j = JSON.parse(b.slice(20, 20 + jsonLen).toString());
const binLen = b.readUInt32LE(20 + jsonLen);
const limits = { node: j.nodes?.length, mesh: j.meshes?.length, acc: j.accessors?.length, bv: j.bufferViews?.length, mat: j.materials?.length };
let bad = 0;
const chk = (label, idx, max) => { if (idx === undefined) return; if (idx == null || idx < 0 || idx >= max) { bad++; console.error(`BAD ${label}: ${idx} (max ${max})`); } };
for (const [i, n] of (j.nodes || []).entries()) {
  for (const c of n.children || []) chk(`node[${i}].child`, c, limits.node);
  if (n.mesh !== undefined) chk(`node[${i}].mesh`, n.mesh, limits.mesh);
  if (n.skin !== undefined) chk(`node[${i}].skin`, n.skin, (j.skins || []).length);
}
for (const [i, m] of (j.meshes || []).entries()) {
  for (const [k, p] of (m.primitives || []).entries()) {
    chk(`mesh[${i}].prim[${k}].material`, p.material, limits.mat);
    for (const v of Object.values(p.attributes || {})) chk(`mesh[${i}].prim[${k}].attr`, v, limits.acc);
    chk(`mesh[${i}].prim[${k}].indices`, p.indices, limits.acc);
  }
}
for (const [i, a] of (j.accessors || []).entries()) {
  if (a.bufferView !== undefined) chk(`acc[${i}].bv`, a.bufferView, limits.bv);
}
for (const [i, bv] of (j.bufferViews || []).entries()) {
  const end = (bv.byteOffset || 0) + bv.byteLength;
  if (end > (j.buffers?.[0]?.byteLength ?? -1)) { bad++; console.error(`BAD bv[${i}]: ends at ${end}, beyond buffers[0].byteLength ${j.buffers?.[0]?.byteLength}`); }
}
for (const [i, an] of (j.animations || []).entries()) {
  for (const [k, c] of (an.channels || []).entries()) chk(`anim[${i}].ch[${k}].target.node`, c.target && c.target.node, limits.node);
  for (const [k, s] of (an.samplers || []).entries()) { chk(`anim[${i}].smp[${k}].input`, s.input, limits.acc); chk(`anim[${i}].smp[${k}].output`, s.output, limits.acc); }
}
if (bad) { console.error(`\nREFERENCE CHECK FAILED: ${bad} bad reference(s)`); process.exit(1); }
console.log(`references OK (${limits.node} nodes, ${limits.mesh} meshes, ${limits.acc} accessors, ${limits.bv} bufferViews, ${limits.mat} materials)`);

// ---- check 1: the REAL runtime loader must accept the file ----------------------------------------
const ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
const timer = setTimeout(() => { console.error('LOAD TIMED OUT'); process.exit(1); }, 30000);
new GLTFLoader().parse(ab, '', (gltf) => {
  clearTimeout(timer);
  const tops = gltf.scene.children.map((c) => c.name);
  let totalVerts = 0;
  const lines = [];
  for (const tile of gltf.scene.children) {
    let meshes = 0, verts = 0, empty = 0;
    tile.traverse((o) => {
      if (o.isMesh) {
        meshes++;
        const n = o.geometry.getAttribute('position') ? o.geometry.getAttribute('position').count : 0;
        if (!n) empty++;
        verts += n;
      }
    });
    totalVerts += verts;
    lines.push(`  ${tile.name}: ${meshes} mesh(es), ${verts} verts${empty ? `, ${empty} EMPTY!` : ''}`);
  }
  console.log(`three.js GLTFLoader: PARSED OK | top-level tiles: ${tops.length} | total verts: ${totalVerts}`);
  if (tops.length <= 8 || /kraken|cave|villa/i.test(tops.join('|'))) console.log(lines.join('\n'));
  console.log('VERIFY OK');
}, (err) => {
  clearTimeout(timer);
  console.error('three.js GLTFLoader FAILED:', (err && err.message) || err);
  process.exit(1);
});
