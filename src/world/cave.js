// faltwerk (WP-2026-12-12-FEAT-DUN, P2 iteration 2): the cave entrance — the door to the dungeon.
//
// TWO stylised variants (owner 2026-12-12: the first arch was "sehr eckig"):
//   stone — a mossy rock mound with a carved arch, sun emblem, torches, vines, layered tunnel
//   mine  — a timber shaft in red rock: hanging lantern, rails, ore cart, skull sign, pickaxe
// Each variant is ONE tile (the sea pattern, registerSeaModel): a meadow clone keeps the printed
// base plane (the page under the tile) + the upright FRONT card (the cut-out silhouette, anchored
// at its ground line) + the flat FLOOR mat leading into the tunnel (its dark top edge at the card's
// foot). The art is code-generated (I3): scripts/gen-cave-entrance.py -> public/textures/art/cave/
// (deterministic, verified pixel-identical to the owner's vendored copies).
// The cave faces SOUTH (the camera side + the approach from the start), like the game's front walls.
import * as THREE from 'three';
import { MODELS } from '../core/models.js';
import { CONFIG, TILE_SIZE } from '../core/config.js';
import { hash2 } from '../core/rng.js';

export const CAVE_VARIANTS = ['stone', 'mine'];
export const caveModel = (variant) => 'cave_' + variant;

/**
 * A standable land spot near the first island (deterministic ring search on the generator's land
 * field). islandX / islandZ are world units; the result is [cx, cz] cell coordinates. The scan
 * starts SOUTH, so the cave (which faces south) is found on the approach side of the island.
 */
export function findCaveCell({ isLandCell, islandX, islandZ }) {
  const ix = Math.round(islandX / TILE_SIZE);
  const iz = Math.round(islandZ / TILE_SIZE);
  for (let r = 1; r <= 8; r++) {
    const n = Math.max(8, r * 12);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.PI / 2; // start south (the approach / camera side)
      const cx = ix + Math.round(Math.cos(a) * r);
      const cz = iz + Math.round(Math.sin(a) * r);
      if (cx === 0 && cz === 0) continue; // keep the start clear
      if (isLandCell(cx, cz) && isLandCell(cx - 1, cz) && isLandCell(cx + 1, cz)
        && isLandCell(cx, cz - 1) && isLandCell(cx, cz + 1)) return [cx, cz];
    }
  }
  return [ix, iz];
}

/**
 * The world's cave variant — deterministic per seed (CONFIG.dungeon.caveVariant forces one):
 * 'auto' (default) rolls the rare MINE with probability `caveMineChance` (~15 %, owner: 10–20 %,
 * "nicht immer und auf jeder insel") — the STONE portal is the common entrance.
 */
export function pickCaveVariant(seed, forced = CONFIG.dungeon.caveVariant) {
  if (forced === 'stone' || forced === 'mine') return forced;
  const r = hash2(seed, 101, 202) / 4294967296; // [0,1), deterministic per seed
  return r < CONFIG.dungeon.caveMineChance ? 'mine' : 'stone';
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

/**
 * Register the cave tile(s) (the sea pattern): BOTH variants join the frozen MODELS table (so the
 * sea generator can exclude them), but only the SELECTED variant gets a prototype in the assets'
 * map (world.js pre-scans assets.modelIds — one unused variant would just cost batch capacity).
 * Idempotent: safe to call more than once.
 */
export function registerCaveModel(assets, art, variant) {
  for (const v of CAVE_VARIANTS) {
    if (!MODELS[caveModel(v)]) {
      MODELS[caveModel(v)] = { sockets: { n: 'grass', e: 'grass', s: 'grass', w: 'grass' }, tags: ['open', 'landmark', 'cave'] };
    }
  }
  if (!assets || !art || assets.modelIds.includes(caveModel(variant))) return;

  const V = art.spec.versions[variant];
  const k = CONFIG.dungeon.cavePxUnit; // world units per art pixel (the cave's scale)
  const proto = buildVariant(assets, V, art.tex[variant], variant, k);

  proto.updateMatrixWorld(true);
  const get = assets.getTilePrototype.bind(assets);
  const id = caveModel(variant);
  assets.getTilePrototype = (mid) => (mid === id ? proto : get(mid));
  assets.modelIds.push(id);
}

function buildVariant(assets, V, tex, variant, k) {
  // the sea pattern: a meadow clone KEEPS the printed base plane (the page the tile stands on)
  const meadow = assets.getTilePrototype('meadow');
  const proto = meadow.clone(true);
  for (const c of [...proto.children]) if (c.name !== 'base') proto.remove(c);
  proto.name = caveModel(variant);
  proto.userData = { ...proto.userData, model: caveModel(variant) };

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
