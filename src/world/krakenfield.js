// faltwerk (WP-2026-12-17-FEAT-KRAKEN): the KRAKEN field — where the fold-up water tiles are.
//
// The kraken (kraken_wasser) is the first WATER tile: it replaces the plain sea tile at rare open-water
// cells the boat sails past. Placement is a pure function of the seed: the sea is divided into coarse
// grid BLOCKS (CONFIG.kraken.blockSize); each block rolls once (CONFIG.kraken.chance) and, on a hit,
// places its kraken on the block's open-water cell with the smallest hash (deterministic argmin —
// order-independent, the streaming invariant). "Open water" = no land within CONFIG.kraken.clearRadius
// (Chebyshev), so the boat always has room to sail around it. No Math.random / Date / performance —
// everything from hash2(seed, ...) like cavefield.js.
import { CONFIG } from '../core/config.js';
import { hash2 } from '../core/rng.js';

const U = 4294967296;

export function createKrakenField({ seed, isLandCell }) {
  const C = CONFIG.kraken;
  const blocks = new Map(); // 'bx,bz' -> winning cell [x,z] or null (the roll runs once per block)
  const CACHE_LIMIT = 4000; // blocks are huge (24^2 cells); a long session never gets near this

  /** Open water: the cell itself is sea and no land sits within clearRadius (Chebyshev). */
  function openWater(x, z) {
    if (isLandCell(x, z)) return false;
    const r = C.clearRadius;
    for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
      if (isLandCell(x + dx, z + dz)) return false;
    }
    return true;
  }

  /** One roll per block: null (no kraken) or the block's open-water cell with the smallest hash. */
  function rollBlock(bx, bz) {
    // salted hashes (hash2 is (x, y, seed): the salt is XORed into the seed slot — the 901-904
    // salts belong to the cave field, the kraken gets its own)
    if (hash2(bx, bz, (seed ^ 911) | 0) / U >= C.chance) return null;
    const x0 = bx * C.blockSize, z0 = bz * C.blockSize;
    let best = null, bestScore = Infinity;
    for (let dx = 0; dx < C.blockSize; dx++) for (let dz = 0; dz < C.blockSize; dz++) {
      const x = x0 + dx, z = z0 + dz;
      if (!openWater(x, z)) continue;
      const s = hash2(x, z, (seed ^ 912) | 0) / U;
      if (s < bestScore) { bestScore = s; best = [x, z]; }
    }
    return best;
  }

  function blockAt(x, z) {
    const k = Math.floor(x / C.blockSize) + ',' + Math.floor(z / C.blockSize);
    let cell = blocks.get(k);
    if (cell === undefined) {
      cell = rollBlock(Math.floor(x / C.blockSize), Math.floor(z / C.blockSize));
      if (blocks.size > CACHE_LIMIT) blocks.clear();
      blocks.set(k, cell);
    }
    return cell;
  }

  return {
    /** The kraken cell whose entrance is at (x,z), or null (this cell is not a kraken cell). */
    krakenAt(x, z) {
      const cell = blockAt(x, z);
      return cell && cell[0] === x && cell[1] === z ? cell : null;
    },
    /** The winning cell of the block holding (x,z), or null — for tests + the atlas chart. */
    blockAt,
  };
}
