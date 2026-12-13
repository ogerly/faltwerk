// faltwerk (WP-2026-12-13-ARCH-WORLD, P0): the cave FIELD — where caves are, how many, and each one's
// variant / entrance size / per-cave dungeon seed.
//
// A cave is a property of a WHOLE land mass (island): each mass rolls ONE cave, the probability RISING
// with the mass (owner 2026-12-13, 2nd round: "die prozentzahl etwas höher setzen, auf grossen inseln
// sollte die prozentzahl höher sein" — superseding the first round's falling bands 10/7/4).
// Each cave then rolls its own entrance SIZE (a step, C1) and its own DUNGEON seed (C2, a distinct
// dungeon below). Deterministic: everything derives from (seed, land mass) — order-independent, so the
// world is identical whatever order cells are visited in (the streaming invariant).
//
// A land mass is a connected component of the sea field's land cells (isLandCell). It is found by a
// bounded flood fill (cap CONFIG.caves.maxMassCells) and cached per mass so it runs once. The mass's
// canonical key is its lexicographically-minimal cell, so every cell of the mass resolves to the same
// roll. Simulation code: no Math.random / Date / performance — everything from hash2(seed, ...).
import { CONFIG } from '../core/config.js';
import { hash2 } from '../core/rng.js';
import { CAVE_VARIANTS } from './cave.js';

const U = 4294967296;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const kkey = (x, z) => (x + 4194304) * 8388608 + (z + 4194304); // same packing as wfc.js / seagen.js

export function createCaveField({ seed, isLandCell }) {
  const C = CONFIG.caves;
  const STEPS = C.scaleSteps;
  const forced = (C.variant === 'stone' || C.variant === 'mine') ? C.variant : null;

  const massInfo = new Map();   // minCellKey -> { size, cave, minCell }
  const cellToMass = new Map(); // cellKey    -> minCellKey
  const CACHE_LIMIT = 200000;   // derived + cheap to rebuild: bound the memory, recompute on overflow

  /** The owner's band model (2nd round, 2026-12-13): the bigger the mass, the HIGHER the chance. */
  function chanceForSize(size) {
    if (size <= C.smallMaxCells) return C.chanceSmall;
    if (size <= C.mediumMaxCells) return C.chanceMedium;
    return C.chanceLarge;
  }

  /** A deterministic entrance: an interior land cell (4 land neighbours) nearest the mass centre. */
  function pickCell(cells) {
    const interior = cells.filter(([x, z]) =>
      isLandCell(x + 1, z) && isLandCell(x - 1, z) && isLandCell(x, z + 1) && isLandCell(x, z - 1));
    const pool = interior.length ? interior : cells;
    let mx = 0, mz = 0;
    for (const [x, z] of cells) { mx += x; mz += z; }
    mx /= cells.length; mz /= cells.length;
    let best = pool[0]; let bd = Infinity;
    for (const [x, z] of pool) {
      const d = (x - mx) * (x - mx) + (z - mz) * (z - mz);
      if (d < bd) { bd = d; best = [x, z]; }
    }
    return best;
  }

  /** The land mass containing (cx,cz): one roll (cave or not), cached so it runs once per mass. */
  function massAt(cx, cz) {
    if (!isLandCell(cx, cz)) return { size: 0, cave: null }; // a sea cell is never in a cave mass
    const k = kkey(cx, cz);
    const hit = cellToMass.get(k);
    if (hit !== undefined) { const info = massInfo.get(hit); if (info) return info; }
    // bounded flood fill over the mass (a true continent stops at the cap and reads as "large")
    const cells = [[cx, cz]];
    const visited = new Set([k]);
    const stack = [[cx, cz]];
    let minCell = [cx, cz];
    while (stack.length) {
      if (visited.size >= C.maxMassCells) break;
      const [x, z] = stack.pop();
      if (x < minCell[0] || (x === minCell[0] && z < minCell[1])) minCell = [x, z];
      for (const [dx, dz] of DIRS) {
        const nx = x + dx; const nz = z + dz;
        const nk = kkey(nx, nz);
        if (!visited.has(nk) && isLandCell(nx, nz)) { visited.add(nk); stack.push([nx, nz]); cells.push([nx, nz]); }
      }
    }
    const mk = kkey(minCell[0], minCell[1]);
    const size = cells.length;
    // independent salted hashes (hash2 is (x, y, seed): the salt is XORed into the seed slot)
    const roll = hash2(minCell[0], minCell[1], (seed ^ 901) | 0) / U;
    let cave = null;
    if (roll < chanceForSize(size)) {
      const cell = pickCell(cells);
      const [ccx, ccz] = cell;
      const variant = forced || ((hash2(ccx, ccz, (seed ^ 902) | 0) / U) < C.mineChance ? 'mine' : CAVE_VARIANTS[0]);
      const step = Math.min(STEPS.length - 1, Math.floor((hash2(ccx, ccz, (seed ^ 903) | 0) / U) * STEPS.length));
      const dunSeed = hash2(ccx, ccz, (seed ^ 904) | 0) | 0;
      cave = { cell, variant, step, dunSeed };
    }
    const info = { size, cave, minCell };
    massInfo.set(mk, info);
    for (const vk of visited) cellToMass.set(vk, mk);
    if (cellToMass.size > CACHE_LIMIT) { massInfo.clear(); cellToMass.clear(); }
    return info;
  }

  return {
    /** The cave whose entrance is at (cx,cz), or null (this cell is not an entrance). */
    caveAt(cx, cz) {
      const info = massAt(cx, cz);
      return (info.cave && info.cave.cell[0] === cx && info.cave.cell[1] === cz) ? info.cave : null;
    },
    /** The mass holding (cx,cz): its size + its cave (any cell of the mass) — for dressing + the trigger. */
    massAt,
    chanceForSize,
  };
}
