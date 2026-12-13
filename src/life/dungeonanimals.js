// faltwerk (WP-2026-12-12-FEAT-DUN, P3): the dungeon creatures — ambient, no combat (owner decision).
//
// The six species of the dungeon sheet (skeleton, rat, mouse, bat, snake, spider) as ONE InstancedMesh
// of quads with per-instance UV rects — the life/animals.js idiom (2 draw calls in all: card + depth).
// Spawns are the pure (seed, cell) records of the dungeon generator; a pool of slots serves the cells
// around the walker, popping up like the surface animals (paper scale spring) and releasing at the window edge.
//
// Behaviour v1 (ambient): ground creatures idle, then take a short walk inside their room (the floor check
// keeps them on floor; a step back when they bump a wall); bats hover in a slow circle. Turning round is a
// paper flip (the faceK squash), exactly like the surface animals. No collision with the traveller —
// the dark is full of small lives.
import * as THREE from 'three';
import { hash2f } from '../core/rng.js';

const SCALE = 2.2; // world size = px / unit * SCALE (owner 2026-12-12: the little lives should read clearly)
const LIFT = 0.006; // card lift above the floor
const N = 24; // slots
const WINDOW = 6; // cells around the walker that may hold a creature
const TILE = 2;

export function createDungeonAnimals({ scene, gen: initialGen, tex, atlas } = {}) {
  let gen = initialGen; // swappable per cave (WP-2026-12-13): the spawns come from the dungeon the walker entered
  const group = new THREE.Group();
  group.name = 'dungeon_animals';
  group.visible = false;
  scene.add(group);

  // ---- mesh (the animals.js idiom: unit quad + aRect UV rect + tipped-up card normal) ---------------------
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const rectArr = new Float32Array(N * 4);
  const rectAttr = new THREE.InstancedBufferAttribute(rectArr, 4);
  rectAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aRect', rectAttr);

  const cardN = { value: new THREE.Vector2(0.72, 0.7) };
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaTest: 0.42 });
  if (tex) mat.map = tex;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uCardN = cardN;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aRect;\nuniform vec2 uCardN;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n\tvMapUv = aRect.xy + uv * aRect.zw;')
      .replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\n\ttransformedNormal = normalize( ( viewMatrix * vec4( 0.0, uCardN.x, uCardN.y, 0.0 ) ).xyz );');
  };
  mat.customProgramCacheKey = () => 'dungeon-animals';
  const depthMat = new THREE.MeshDepthMaterial({ alphaTest: 0.42 });
  if (tex) depthMat.map = tex;
  depthMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aRect;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n\tvMapUv = aRect.xy + uv * aRect.zw;');
  };
  depthMat.customProgramCacheKey = () => 'dungeon-animals-depth';

  const mesh = new THREE.InstancedMesh(geo, mat, N);
  mesh.name = 'dungeon_animals';
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.customDepthMaterial = depthMat;
  // (group.visible owns the realm toggle; the instances start degenerate and pop in on the first update)
  const M = mesh.instanceMatrix.array;
  M.fill(0);
  for (let i = 0; i < N; i++) { M[i * 16 + 10] = 1; M[i * 15] = 1; }
  group.add(mesh);

  // ---- pose records from the atlas (world size = px / unit, like the surface animals) ----------------------
  const ART = {};
  const AIR = new Set(['bat']); // hoverers
  if (atlas && atlas.animals) {
    for (const id of Object.keys(atlas.animals)) {
      const a = atlas.animals[id];
      const o = (ART[id] = { id, poses: {} });
      for (const pn of Object.keys(a.poses)) {
        const r = a.poses[pn];
        o.poses[pn] = {
          u0: r.x / atlas.size[0], v0: 1 - (r.y + r.h) / atlas.size[1], du: r.w / atlas.size[0], dv: r.h / atlas.size[1],
          w: r.w / a.unit * SCALE, h: r.h / a.unit * SCALE,
          a: (r.ax !== undefined ? r.ax : r.w / 2) / r.w,
          fy: (r.footY !== undefined ? r.footY : r.h) / r.h, // feet fraction from the sprite bottom
        };
      }
      o.air = AIR.has(id);
      // owner 2026-12-12: "es läuft noch nicht wirklich was rum" -> a livelier gait
      o.speed = id === 'rat' ? 1.5 : id === 'mouse' ? 1.05 : id === 'snake' ? 0.7 : id === 'spider' ? 0.9 : 0.8;
    }
  }

  // ---- slots -----------------------------------------------------------------------------------------------
  const slots = [];
  for (let i = 0; i < N; i++) {
    slots.push({
      i, live: false, key: 0, x: 0, z: 0, hx: 0, hz: 0,
      sp: null, st: 'idle', pose: null, t: 0, wait: 0, dist: 0,
      dx: 0, dz: 1, face: 1, faceK: 1, s: 0, ph: 0, lift: 0,
    });
  }
  const byCell = new Map(); // cell key -> slot
  const key = (x, z) => (x + 32768) * 65536 + (z + 32768);

  function acquire(x, z, spawn, cellX, cellZ) {
    const art = ART[spawn.species];
    if (!art || !art.poses[spawn.pose]) return;
    let free = null;
    for (const s of slots) if (!s.live && (!free || s.i < free.i)) free = s;
    if (!free) return;
    const sl = free;
    sl.live = true;
    sl.key = key(cellX, cellZ);
    sl.sp = art;
    sl.x = x + (hash2f(cellX, cellZ, 51) - 0.5) * 1.2;
    sl.z = z + (hash2f(cellX, cellZ, 52) - 0.5) * 1.2;
    sl.hx = sl.x; sl.hz = sl.z;
    sl.st = 'idle';
    // a ground creature that rolled the 'hang' pose (spider) reads upside down on the floor — idle instead
    sl.pose = (spawn.pose === 'hang' && !art.air) ? (art.poses.idle || art.poses.coil || art.poses[spawn.pose]) : art.poses[spawn.pose];
    sl.t = 0; sl.wait = 0.2 + hash2f(cellX, cellZ, 53) * 0.8; // start moving quickly (owner: more life)
    sl.dist = 0;
    sl.dx = 0; sl.dz = 1;
    sl.face = 1; sl.faceK = 1; sl.s = 0; sl.lift = 0;
    sl.ph = hash2f(cellX, cellZ, 54) * 6.28;
    byCell.set(sl.key, sl);
  }
  function release(sl) {
    sl.live = false;
    byCell.delete(sl.key);
    sl.s = 0;
  }

  let lastCx = null;
  let lastCz = null;
  let t = 0;

  function rescan(px, pz) {
    const cx = Math.round(px / TILE);
    const cz = Math.round(pz / TILE);
    // release slots that left the window
    for (const sl of slots) {
      if (!sl.live) continue;
      if (Math.abs(sl.hx - cx) > WINDOW || Math.abs(sl.hz - cz) > WINDOW) release(sl);
    }
    // acquire the spawns in the window (staggered by slot order, all get a pop-in spring)
    for (let z = cz - WINDOW; z <= cz + WINDOW; z++) {
      for (let x = cx - WINDOW; x <= cx + WINDOW; x++) {
        if (Math.max(Math.abs(x - cx), Math.abs(z - cz)) > WINDOW) continue;
        const c = gen.get(x, z);
        if (!c.spawn) continue;
        const k = key(x, z);
        if (byCell.has(k)) continue;
        acquire(x * TILE, z * TILE, c.spawn, x, z); // pops in with the spring; no free slot left -> skipped
      }
    }
  }

  function update(dt, p) {
    if (!ART.rat) return; // no atlas / no animal section — nothing to do
    t += dt;
    const cx = Math.round(p.x / TILE);
    const cz = Math.round(p.z / TILE);
    if (cx !== lastCx || cz !== lastCz) {
      lastCx = cx;
      lastCz = cz;
      rescan(p.x, p.z);
    }
    for (const sl of slots) {
      if (!sl.live) continue;
      const art = sl.sp;
      sl.s = Math.min(1, sl.s + dt * 2.5); // paper pop
      sl.t += dt;
      if (art.air) {
        // bat: hover in a lively circle, wings alternating (owner: more movement)
        sl.x = sl.hx + Math.cos(t * 0.55 + sl.ph) * 1.6;
        sl.z = sl.hz + Math.sin(t * 0.55 + sl.ph) * 1.6;
        sl.pose = art.poses[(t * 3.2 + sl.ph) % 2 < 1 ? 'fly_a' : 'fly_b'] || art.poses.fly_a;
        sl.lift = 0.7 + Math.sin(t * 2.2 + sl.ph) * 0.15;
        continue;
      }
      if (sl.st === 'idle') {
        sl.wait -= dt;
        if (sl.wait <= 0) {
          // a short walk: pick a direction that stays on floor
          const a = hash2f(Math.floor(sl.x * 7), Math.floor(sl.z * 13), 60 + Math.floor(t * 0.1)) * 6.28;
          sl.dx = Math.cos(a);
          sl.dz = Math.sin(a);
          const nx = sl.x + sl.dx * 0.6;
          const nz = sl.z + sl.dz * 0.6;
          if (gen.isFloor(Math.round(nx / TILE), Math.round(nz / TILE))) {
            sl.st = 'walk';
            sl.wait = 1.5 + hash2f(sl.i, Math.floor(t), 61) * 1.5; // a good stride before pausing
            sl.pose = art.poses.walk_a || art.poses.slither_a || art.poses[Object.keys(art.poses)[0]];
          } else {
            sl.wait = 0.5; // retry a direction quickly
          }
        }
      } else { // walk
        const sp = art.speed;
        sl.x += sl.dx * sp * dt;
        sl.z += sl.dz * sp * dt;
        sl.dist += sp * dt;
        sl.wait -= dt;
        const walkA = art.poses.walk_a || art.poses.slither_a;
        const walkB = art.poses.walk_b || art.poses.slither_b;
        sl.pose = ((t * 3) % 2 < 1 && walkA) ? walkA : (walkB || walkA);
        const nx = Math.round(sl.x / TILE);
        const nz = Math.round(sl.z / TILE);
        if (sl.wait <= 0 || sl.dist > 4 || !gen.isFloor(nx, nz)) {
          if (!gen.isFloor(nx, nz)) { sl.x -= sl.dx * sp * dt; sl.z -= sl.dz * sp * dt; } // step back
          sl.st = 'idle';
          sl.wait = 0.5 + hash2f(sl.i, Math.floor(t), 62) * 1.2; // short pause, then off again
          sl.pose = art.poses.idle || art.poses.coil || sl.pose;
        }
      }
      // the paper flip when the facing turns
      const want = sl.dx < 0 ? -1 : 1;
      if (want !== sl.face) {
        sl.faceK = Math.max(0.1, sl.faceK - dt * 8);
        if (sl.faceK <= 0.12) { sl.face = want; sl.faceK = 0.1; }
      } else {
        sl.faceK = Math.min(1, sl.faceK + dt * 8);
      }
    }
    // write the instances
    let n = 0;
    for (const sl of slots) {
      if (!sl.live || sl.s <= 0.01) continue;
      if (n >= N) break;
      const pose = sl.pose;
      if (!pose) continue;
      const k1 = sl.s - 1;
      const k = (1 + 2.4 * k1 * k1 * k1 + 1.4 * k1 * k1) * sl.s; // the surface animals' spring
      const w = pose.w * k * Math.max(0.1, sl.faceK);
      const h = pose.h * k;
      const a = sl.face < 0 ? 1 - pose.a : pose.a;
      const y = (pose.fy - 1) * h + LIFT + sl.lift;
      const x = sl.x - a * w;
      const o = n * 16;
      M[o] = w; M[o + 1] = 0; M[o + 2] = 0;
      M[o + 4] = 0; M[o + 5] = h; M[o + 6] = 0;
      M[o + 8] = 0; M[o + 9] = 0; M[o + 10] = 1;
      M[o + 12] = x; M[o + 13] = y; M[o + 14] = sl.z; M[o + 15] = 1;
      const q = n * 4;
      if (sl.face < 0) { rectArr[q] = pose.u0 + pose.du; rectArr[q + 2] = -pose.du; }
      else { rectArr[q] = pose.u0; rectArr[q + 2] = pose.du; }
      rectArr[q + 1] = pose.v0;
      rectArr[q + 3] = pose.dv;
      n++;
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    rectAttr.needsUpdate = true;
  }

  /** Bind a (different) dungeon generator — the walker entered a different cave (C2). */
  function setGen(g) {
    gen = g;
    lastCx = null; lastCz = null;
    for (const sl of slots) if (sl.live) release(sl); // the previous dungeon's spawns are gone
  }

  return {
    group,
    mesh,
    setGen,
    update,
    stats() {
      let live = 0;
      for (const sl of slots) if (sl.live) live++;
      return { live, pool: N, art: Object.keys(ART).length };
    },
    dispose() {
      scene.remove(group);
      geo.dispose();
      mat.dispose();
      depthMat.dispose();
      mesh.dispose();
    },
  };
}
