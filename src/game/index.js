// Gameplay layer (owner: orchestrator): exploration progress, scraps, lantern lighting and the
// atlas map page. Each feature is one module with the same shape:
//   create<Feature>(ctx) -> { update(dt), settle(), dispose(), ...own API }
// ctx = { scene, renderer, world, wfc, traveller, follow, controls, lights, post, daynight, music, audio, life, assets,
//         materials, progress, seed, quality, game }  (ctx.game = this object: features may call each other through it)
// update order each tick (after world/life update): explore tracking -> scraps -> lanterns -> atlasmap.
import { TILE_SIZE } from '../core/config.js';
import { biomeAt } from '../core/biomes.js';
import { createProgress } from './progress.js';
import { createScraps } from './scraps.js';
import { createLanterns } from './lanterns.js';
import { createAtlasMap } from './atlasmap.js';
import { createLighthouses } from './lighthouses.js'; // faltwerk
import { createDungeonMap } from './dungeonmap.js'; // faltwerk (WP-2026-12-13): the dungeon chart (E below)
import { createInventory } from './inventory.js'; // faltwerk (WP-2026-12-13): I = Invantar

export function createGame(deps) {
  const { seed, traveller, persist = true } = deps;
  const progress = createProgress({ seed, persist });
  const game = { progress };
  // Nothing is lit before the traveller has taken his first steps: the start tile sits next to a market
  // and one of its lamps, and a reward that plays while the book is still opening is not felt (and not earned).
  game.armed = false;
  const spawnX = traveller.position.x;
  const spawnZ = traveller.position.z;
  const ctx = { ...deps, progress, game };
  game.scraps = createScraps(ctx);
  game.lanterns = createLanterns(ctx);
  // faltwerk: at sea (the world has an island field) lighthouses join the lanterns
  game.lighthouses = deps.world && typeof deps.world.isSea === 'function' ? createLighthouses(ctx) : null;
  game.atlasmap = createAtlasMap(ctx);
  // faltwerk (WP-2026-12-13): the dungeon chart — the realm below gets its own paper page (Tab).
  // Created only where the dungeon realm exists (the sailing world; ?walk=1 has none, Invariant 1).
  // The realm gate (getRealm) makes each page own its key in its realm; the cave id + the live
  // generator come from main.js (both are set per cave when the walker enters).
  game.dungeonmap = deps.dungeon ? createDungeonMap(ctx) : null;
  // faltwerk (WP-2026-12-13): I = Invantar — "das, was wir eingesammelt haben" (owner), the collected stuff
  // under one key. BOTH realms share the save, so the page is shared; the walk game stays upstream (Invariant 1).
  game.inventory = deps.world && typeof deps.world.isSea === 'function' ? createInventory(ctx) : null;
  const parts = [game.scraps, game.lanterns, game.lighthouses, game.atlasmap, game.dungeonmap, game.inventory].filter(Boolean);
  let lastCx = NaN;
  let lastCz = NaN;
  // the dungeon has its own "last cell" state: the surface chart and the dungeon chart are different
  // coordinate spaces, and a new cave is a brand-new dungeon (its first cell may match the last cell
  // of the previous cave — both spawn near the origin).
  let lastDCx = NaN;
  let lastDCz = NaN;
  let lastCaveId = null;

  game.update = (dt) => {
    const p = traveller.position;
    if (!game.armed && Math.hypot(p.x - spawnX, p.z - spawnZ) > 0.6) game.armed = true;
    const cx = Math.round(p.x / TILE_SIZE);
    const cz = Math.round(p.z / TILE_SIZE);
    if (cx !== lastCx || cz !== lastCz) {
      lastCx = cx; lastCz = cz;
      // faltwerk: from a boat you see the water around you, so the chart fills a 3 x 3 patch of cells
      const r = game.lighthouses ? 1 : 0;
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) progress.explore(cx + dx, cz + dz, biomeAt(seed, cx + dx, cz + dz));
    }
    for (const part of parts) part.update(dt);
  };
  /** faltwerk (WP-2026-12-13): the same tracking below — but into the DUNGEON store of THIS cave
   *  (each cave has its own coordinate space, so the surface chart stays clean and vice versa). */
  game.updateDungeon = (dt, caveId) => {
    if (!caveId) return;
    if (caveId !== lastCaveId) { lastCaveId = caveId; lastDCx = NaN; lastDCz = NaN; }
    const p = traveller.position;
    const cx = Math.round(p.x / TILE_SIZE);
    const cz = Math.round(p.z / TILE_SIZE);
    if (cx !== lastDCx || cz !== lastDCz) {
      lastDCx = cx; lastDCz = cz;
      progress.exploreDungeon(caveId, cx, cz);
    }
    if (game.dungeonmap) game.dungeonmap.update(dt); // only the dungeon chart (surface features stay frozen below)
    if (game.inventory) game.inventory.update(dt); // the inventory is shared by both realms
  };
  game.settle = () => { for (const part of parts) if (part.settle) part.settle(); };
  /** True while a full-screen game view (a chart OR the inventory) is open: walking input is ignored. */
  game.modal = () => !!(game.atlasmap && game.atlasmap.open) || !!(game.dungeonmap && game.dungeonmap.open) || !!(game.inventory && game.inventory.open);
  game.dispose = () => { for (const part of parts) part.dispose(); };
  return game;
}
