// faltwerk (WP-2026-12-17-FEAT-KRAKEN): the KRAKEN water tile — the first tile whose base is water
// (the owner's fold-up sea diorama: foam first, then the head with glowing eyes, six tentacles back
// to front, two wave crests — 14 hinge parts, WH-007 §2 convention, merged by scripts/merge-tile.mjs).
//
// Registration mirrors cave.js: the tile lives in tiles.glb (the loader adopts `^kraken_[a-z_]+$`
// into assets.seaGlBProtos), is registered into MODELS at RUNTIME (tiles.js freezes the solver
// catalogue from MODELS at module load, so runtime ids never join the WFC pools — the budget stays
// 97/128) and is served to the world through the getTilePrototype hook. seagen.make overrides the
// plain 'sea' tile at the kraken field's winning cells (the cave pattern, on water). The tile is
// authored at step 1.0 (one size — no variant/steps). No PNG fallback exists: without the GLB tile
// the kraken simply stays hidden (the sea keeps its plain tile) and a warning is printed once.
import { MODELS } from '../core/models.js';
import { CONFIG } from '../core/config.js';

export const KRAKEN_MODEL = 'kraken_wasser';

const protos = {};

/** Register the kraken (MODELS + prototype + the getTilePrototype hook). Call once, after the assets load. */
export function registerKrakenModel(assets) {
  if (!CONFIG.kraken.enabled) return;
  // assets-less call (the tests): register the MODELS entry only — the sea generator can then serve the
  // id, and the solver budget question is moot (tiles.js froze its catalogue at module load either way)
  if (!assets) {
    if (!MODELS[KRAKEN_MODEL]) MODELS[KRAKEN_MODEL] = { sockets: { n: 'grass', e: 'grass', s: 'grass', w: 'grass' }, tags: ['open', 'water', 'sea', 'landmark'], biomes: {} };
    return;
  }
  if (protos[KRAKEN_MODEL]) return;
  const glb = assets.seaGlBProtos instanceof Map ? assets.seaGlBProtos : null;
  const base = glb && glb.get(KRAKEN_MODEL);
  if (!base) {
    console.warn('[kraken] kraken_wasser missing in tiles.glb - the kraken stays hidden');
    return;
  }
  // same sockets as the 'sea' tile it replaces (all-grass = all-water edge; the solver never sees
  // this id — tiles.js froze its catalogue at module load — but chart/world consumers may read it)
  if (!MODELS[KRAKEN_MODEL]) {
    MODELS[KRAKEN_MODEL] = { sockets: { n: 'grass', e: 'grass', s: 'grass', w: 'grass' }, tags: ['open', 'water', 'sea', 'landmark'], biomes: {} };
  }
  const p = base.clone(true);
  p.name = KRAKEN_MODEL;
  p.userData = { ...p.userData, model: KRAKEN_MODEL };
  p.updateMatrixWorld(true);
  protos[KRAKEN_MODEL] = p;
  const get = assets.getTilePrototype.bind(assets);
  assets.getTilePrototype = (mid) => (protos[mid] ? protos[mid] : get(mid));
  if (!assets.modelIds.includes(KRAKEN_MODEL)) assets.modelIds.push(KRAKEN_MODEL); // the atlas bakes every id
}
