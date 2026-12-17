// faltwerk (WP-2026-12-12-FEAT-DUN, P2 iteration 2; WP-2026-12-13-ARCH-WORLD): the cave entrance — the
// door to the dungeon.
//
// TWO stylised variants (owner 2026-12-12: the first arch was "sehr eckig"):
//   stone — a mossy rock mound with a carved arch, sun emblem, torches, vines, layered tunnel
//   mine  — a timber shaft in red rock: hanging lantern, rails, ore cart, skull sign, pickaxe
// Each variant is ONE tile (the sea pattern, registerSeaModel): a meadow clone keeps the printed base
// plane (the page under the tile) + the upright FRONT card (the cut-out silhouette, anchored at its
// ground line) + the flat FLOOR mat leading into the tunnel (its dark top edge at the card's foot).
// The art is code-generated (I3): scripts/gen-cave-entrance.py -> public/textures/art/cave/
// (deterministic, verified pixel-identical to the owner's vendored copies).
// The cave faces SOUTH (the camera side + the approach from the start), like the game's front walls.
//
// WP-2026-12-13: the entrance comes in THREE size steps (CONFIG.caves.scaleSteps) and each cave is its own
// tile: the model id is cave_<variant>_<step>. All (variant, step) combos are registered; the cave field
// (cavefield.js) picks which one each land mass gets, and each cave has its own dungeon below (C2).
import * as THREE from 'three';
import { MODELS } from '../core/models.js';
import { CONFIG } from '../core/config.js';

export const CAVE_VARIANTS = ['stone', 'mine'];
/** The model id of the cave entrance of the given variant + size step. */
export const caveModel = (variant, step = 0) => `cave_${variant}_${step}`;
/** All cave model ids (so the island tile pool can exclude them). */
export function caveModelIds() {
  const n = CONFIG.caves.scaleSteps.length;
  const ids = [];
  for (const v of CAVE_VARIANTS) for (let s = 0; s < n; s++) ids.push(caveModel(v, s));
  return ids;
}

/**
 * Load the cave art (cave_entrance.json + the 4 PNGs). Resolves { spec, tex } with per-variant
 * { front, floor } textures. Called once at boot, behind the loading page (D18).
 */
export async function loadCaveArt() {
  const res = await fetch('./textures/art/cave/cave_entrance.json');
  const spec = await res.json();
  const loader = new THREE.TextureLoader();
  const tex = {};
  await Promise.all(CAVE_VARIANTS.map(async (v) => {
    tex[v] = {};
    for (const part of ['front', 'floor']) {
      const t = await loader.loadAsync(`./textures/art/cave/${spec.versions[v][part].file}`);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      tex[v][part] = t;
    }
  }));
  return { spec, tex };
}

const caveProtos = {}; // model id -> prototype (served by the assets.getTilePrototype hook)

/**
 * Register the cave tiles (the sea pattern): EVERY (variant, step) combo joins the frozen MODELS table
 * (so the sea generator can exclude them), and each combo gets a prototype (world.js pre-scans
 * assets.modelIds). Idempotent: safe to call more than once.
 */
export function registerCaveModel(assets, art) {
  const n = CONFIG.caves.scaleSteps.length;
  for (const v of CAVE_VARIANTS) for (let s = 0; s < n; s++) {
    const id = caveModel(v, s);
    if (!MODELS[id]) MODELS[id] = { sockets: { n: 'grass', e: 'grass', s: 'grass', w: 'grass' }, tags: ['open', 'landmark', 'cave'] };
  }
  if (!assets || !art) return;
  // faltwerk (WP-2026-12-17-FEAT-CAVE): the cave entrance lives in tiles.glb (cave_mine = the
  // owner's layered mine-shaft diorama, WP-2026-12-16/17). Prefer the GLB prototype for the
  // variant (`cave_<variant>`); if a variant has no tile of its own, share the other's look —
  // the variant roll keeps its ids for the day a second look arrives. Authored at step 1.0:
  // the per-step prototypes are clones scaled by CONFIG.caves.scaleSteps[s]. The PNG buildVariant
  // below stays as the fallback when no GLB tile is usable (I3).
  const glb = assets.caveGlBProtos instanceof Map ? assets.caveGlBProtos : null;
  const glbBase = glb && (glb.get('cave_mine') || glb.get('cave_stone') || glb.values().next().value) || null;
  for (const v of CAVE_VARIANTS) for (let s = 0; s < n; s++) {
    const id = caveModel(v, s);
    if (caveProtos[id] || assets.modelIds.includes(id)) continue;
    const own = glb && glb.get(`cave_${v}`);
    const base = own || glbBase;
    if (base) {
      const p = base.clone(true);
      p.scale.setScalar(CONFIG.caves.scaleSteps[s] || 1);
      p.name = id;
      p.userData = { ...p.userData, model: id };
      p.updateMatrixWorld(true);
      caveProtos[id] = p;
      continue;
    }
    const V = art.spec.versions[v];
    const k = CONFIG.caves.pxUnit * CONFIG.caves.scaleSteps[s]; // base size x the step's multiplier
    caveProtos[id] = buildVariant(assets, V, art.tex[v], v, k, id);
  }
  const ids = Object.keys(caveProtos);
  if (!ids.length) return;
  const get = assets.getTilePrototype.bind(assets);
  assets.getTilePrototype = (mid) => (caveProtos[mid] ? caveProtos[mid] : get(mid));
  for (const id of ids) if (!assets.modelIds.includes(id)) assets.modelIds.push(id);
}

function buildVariant(assets, V, tex, variant, k, id) {
  // the sea pattern: a meadow clone KEEPS the printed base plane (the page the tile stands on)
  const meadow = assets.getTilePrototype('meadow');
  const proto = meadow.clone(true);
  for (const c of [...proto.children]) if (c.name !== 'base') proto.remove(c);
  proto.name = id;
  proto.userData = { ...proto.userData, model: id };

  // ---- the front card: the cut-out silhouette, upright, its ground line (groundY) on y = 0 --------
  // The image's bottom edge sinks (h - groundY) px into the page — it hides the foot seam.
  const cardH = V.front.h * k;
  const sink = (V.front.h - V.front.groundY) * k;
  const card = new THREE.Mesh(
    new THREE.PlaneGeometry(V.front.w * k, cardH),
    new THREE.MeshLambertMaterial({ map: tex.front, alphaTest: 0.5, side: THREE.DoubleSide }),
  );
  card.position.set(0, cardH / 2 - sink, 0);
  card.name = 'cave_card';
  card.castShadow = true;
  card.receiveShadow = true;
  proto.add(card);

  // ---- the floor mat: flat, its dark (top) end at the card's foot, leading south into the tunnel --
  const matH = V.floor.h * k; // how far it reaches toward the walker
  const mat = new THREE.Mesh(
    new THREE.PlaneGeometry(V.floor.w * k, matH).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ map: tex.floor, alphaTest: 0.5, side: THREE.DoubleSide }),
  );
  mat.position.set(0, 0.02, matH / 2); // top edge on the ground line, extends +z (south)
  mat.name = 'cave_mat';
  mat.receiveShadow = true;
  proto.add(mat);
  return proto;
}
