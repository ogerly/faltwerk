// faltwerk (WP-2026-12-12-FEAT-DUN, P1): the endless dungeon generator.
//
// SAME public contract as world/wfc.js and world/seagen.js (seed, get, peek, ensureRegion, size,
// stats, chunkSize, chunkInfo) so the dungeon realm can stream it exactly like the surface.
// Deterministic: every cell derives ONLY from (seed, cell coords) — chunk-independent, so the world
// is identical whatever order cells are visited in, and evicted cells regenerate identically.
//
// STRUCTURE (the surface road-network principle, underground):
//  * a coarse lattice of BLOCKS (P cells on a side). EVERY block is a ROOM: a rectangle of hashed
//    centre (±jitter) and hashed radius — chambers, no orphans by construction.
//  * corridor network between adjacent room blocks:
//      - every block (except the origin) owns ONE "parent" corridor to the block WEST of it when it
//        has one, else NORTH; the parent chain strictly decreases (bx+bz) and therefore reaches the
//        origin — the network is connected BY CONSTRUCTION (the exit room lives at the origin);
//      - hashed EXTRA corridors per block pair add loops and junctions, so it reads as a dungeon,
//        not a tree.
//  * a corridor is a corridorWidth-wide L from one room centre to the neighbour's; the wall rule,
//    props, spawns and floor palette follow the owner's generator conventions (make_map in
//    scripts/gen-dungeon-sheet.py): walls stand on the non-floor side of a room edge (front / side /
//    corner, banner, arch/door gateways), torches and lamps on front walls (mostly lit), creatures
//    sparse on floor.
//  * the ORIGIN block is the EXIT ROOM: a fixed chamber with a banner wall, two lit torches and the
//    trigger cell — the only way back to the surface.
//
// Simulation code: no Math.random / Date / performance here. Everything derives from hash2(seed, ...).
import { CONFIG } from '../core/config.js';
import { hash2 } from '../core/rng.js';

const U = 4294967296;

export function createDungeonGen({ seed = CONFIG.DEFAULT_SEED } = {}) {
  const C = CONFIG.dungeon;
  const P = C.block;
  // salt constants (kept apart from each other; the seed is XORed in below)
  const K = {
    centX: 901, centZ: 902, radX: 903, radZ: 904,
    corrE: 910, corrS: 911, parent: 912,
    roomFloor: 920, floor: 921, floor2: 922,
    wall: 923,
    prop: 930, prop2: 931,
    spawn: 940, spawn2: 941,
    arch: 950,
  };
  const h = (a, b, salt) => hash2(a, b, (seed ^ salt) | 0);
  const hf = (a, b, salt) => h(a, b, salt) / U;
  const pick = (r, pool) => pool[Math.min(pool.length - 1, (r * pool.length) | 0)];

  const MOUTH = new Set();
  MOUTH.add(C.exitRoom.bannerCell.join(','));
  for (const tc of C.exitRoom.torchCells) MOUTH.add(tc.join(','));
  const isMouth = (x, z) => MOUTH.has(x + ',' + z);
  const isBanner = (x, z) => x === C.exitRoom.bannerCell[0] && z === C.exitRoom.bannerCell[1];
  const isExitTorch = (x, z) => C.exitRoom.torchCells.some((t) => t[0] === x && t[1] === z);

  // ---- rooms (every block has one; the origin block is the fixed exit chamber) ---------------------
  function roomOf(bx, bz) {
    if (bx === C.exitRoom.block[0] && bz === C.exitRoom.block[1]) {
      const [cx, cz] = C.exitRoom.center;
      const r = C.exitRoom.radius;
      return { cx, cz, rx: r, ry: r };
    }
    const j = 2 * C.roomJitter + 1;
    const span = C.roomRadiusMax - C.roomRadiusMin + 1;
    const cx = bx * P + (P >> 1) + (h(bx, bz, K.centX) % j) - C.roomJitter;
    const cz = bz * P + (P >> 1) + (h(bx, bz, K.centZ) % j) - C.roomJitter;
    const rx = C.roomRadiusMin + (h(bx, bz, K.radX) % span);
    const ry = C.roomRadiusMin + (h(bx, bz, K.radZ) % span);
    return { cx, cz, rx, ry };
  }
  const inRoom = (x, z, r) => x >= r.cx - r.rx && x <= r.cx + r.rx && z >= r.cz - r.ry && z <= r.cz + r.ry;

  // ---- corridor network (parent chain = guaranteed connection; extras = loops) ---------------------
  function parentOf(bx, bz) {
    if (bx === C.exitRoom.block[0] && bz === C.exitRoom.block[1]) return null;
    const canW = bx > C.exitRoom.block[0];
    const canN = bz > C.exitRoom.block[1];
    if (canW && canN) return hf(bx, bz, K.parent) < C.parentBias ? 'w' : 'n';
    return canW ? 'w' : 'n';
  }
  /** Corridor active between (bx,bz) and its EAST neighbour? */
  const corrE = (bx, bz) => hf(bx, bz, K.corrE) < C.extraCorridor || parentOf(bx + 1, bz) === 'w';
  /** Corridor active between (bx,bz) and its SOUTH neighbour? */
  const corrS = (bx, bz) => hf(bx, bz, K.corrS) < C.extraCorridor || parentOf(bx, bz + 1) === 'n';

  /** Is (x,z) on the corridor between blocks (bx,bz) and its east/south neighbour? */
  function onCorridor(x, z, bx, bz, dir) {
    const A = roomOf(bx, bz);
    const B = dir === 'e' ? roomOf(bx + 1, bz) : roomOf(bx, bz + 1);
    const W = C.corridorWidth;
    const x0 = Math.min(A.cx, B.cx); const x1 = Math.max(A.cx, B.cx);
    const z0 = Math.min(A.cz, B.cz); const z1 = Math.max(A.cz, B.cz);
    if (dir === 'e') {
      // horizontal strip at A.cz (A.cx -> B.cx), then vertical strip at B.cx (A.cz -> B.cz)
      if (x >= x0 && x <= x1 && z >= A.cz && z < A.cz + W) return true;
      return x >= B.cx && x < B.cx + W && z >= z0 && z <= z1;
    }
    // vertical strip at A.cx (A.cz -> B.cz), then horizontal strip at B.cz (A.cx -> B.cx)
    if (x >= A.cx && x < A.cx + W && z >= z0 && z <= z1) return true;
    return x >= x0 && x <= x1 && z >= B.cz && z < B.cz + W;
  }

  // ---- floor ----------------------------------------------------------------------------------------------
  /** A cell is floor when it is in a room or on an active corridor (block windows around the cell). */
  function isFloor(x, z) {
    if (isMouth(x, z)) return false;
    const bx0 = Math.floor(x / P); const bz0 = Math.floor(z / P);
    for (let bz = bz0 - 2; bz <= bz0 + 1; bz++)
      for (let bx = bx0 - 2; bx <= bx0 + 1; bx++)
        if (inRoom(x, z, roomOf(bx, bz))) return true;
    for (let bz = bz0 - 2; bz <= bz0 + 2; bz++)
      for (let bx = bx0 - 2; bx <= bx0 + 2; bx++) {
        if (corrE(bx, bz) && onCorridor(x, z, bx, bz, 'e')) return true;
        if (corrS(bx, bz) && onCorridor(x, z, bx, bz, 's')) return true;
      }
    return false;
  }

  /** The room that owns (x,z) — [bx,bz] in a fixed enumeration order, or null (corridor-only). */
  function owningRoom(x, z) {
    const bx0 = Math.floor(x / P); const bz0 = Math.floor(z / P);
    for (let bz = bz0 - 2; bz <= bz0 + 1; bz++)
      for (let bx = bx0 - 2; bx <= bx0 + 1; bx++)
        if (inRoom(x, z, roomOf(bx, bz))) return [bx, bz];
    return null;
  }

  // ---- palettes --------------------------------------------------------------------------------------------
  const ROOM_FLOOR_W = [0, 1.0, 0.30, 0.25, 0.12, 0.12, 0.12, 0.12]; // 1-based, the make_map mix
  const RF_TOTAL = ROOM_FLOOR_W.reduce((a, b) => a + b, 0);
  function pickRoomFloor(bx, bz) {
    let r = hf(bx, bz, K.roomFloor) * RF_TOTAL;
    for (let i = 1; i < ROOM_FLOOR_W.length; i++) { r -= ROOM_FLOOR_W[i]; if (r < 0) return i; }
    return 1;
  }
  const SP_TOTAL = C.species.reduce((a, s) => a + s[1], 0);
  function pickSpecies(x, z) {
    let r = hf(x, z, K.spawn) * SP_TOTAL;
    for (const [name, w] of C.species) { r -= w; if (r < 0) return name; }
    return C.species[0][0];
  }

  // ---- the cell ------------------------------------------------------------------------------------------
  function make(x, z) {
    const fl = isFloor(x, z);
    let floor = 0; let wall = 0; let prop = null; let spawn = null; let exit = false;
    if (fl) {
      const own = owningRoom(x, z);
      if (own) {
        const base = pickRoomFloor(own[0], own[1]);
        floor = hf(x, z, K.floor) < 0.25 ? (1 + ((base - 2 + h(x, z, K.floor2) % 7 + 7) % 7)) : base;
      } else {
        floor = hf(x, z, K.floor) < 0.5 ? 4 : 7; // cracked / dirt passages
        const r = hf(x, z, K.arch);
        if (r < C.archChance) wall = 9;
        else if (r < C.archChance + C.doorChance) wall = 10;
      }
      if (hf(x, z, K.spawn) < C.spawnChance) {
        const species = pickSpecies(x, z);
        const poses = C.poses[species] || ['idle'];
        spawn = { species, pose: poses[(hf(x, z, K.spawn2) * poses.length) | 0] };
      }
      exit = x === C.exitRoom.triggerCell[0] && z === C.exitRoom.triggerCell[1];
    } else {
      // wall rule (make_map): a wall card stands on the non-floor side of a room edge
      const s = isFloor(x, z + 1); const n = isFloor(x, z - 1);
      const e = isFloor(x + 1, z); const w = isFloor(x - 1, z);
      const diag = isFloor(x + 1, z + 1) || isFloor(x - 1, z + 1);
      if (s) {
        const r = hf(x, z, K.wall);
        wall = (isBanner(x, z) || r < C.bannerChance) ? 5 : pick(r, C.frontPool);
        const p = hf(x, z, K.prop);
        if (p < C.torchChance) prop = { type: 'torch', lit: hf(x, z, K.prop2) < C.torchLit, frame: (x + z) & 1 };
        else if (p < C.torchChance + C.lampChance) prop = { type: 'lamp', lit: hf(x, z, K.prop2) < C.lampLit, frame: (x + z) & 1 };
      } else if (e || w) {
        wall = pick(hf(x, z, K.wall), C.sidePool);
      } else if (n || diag) {
        wall = diag ? 8 : 1;
      }
      if (isExitTorch(x, z)) prop = { type: 'torch', lit: true, frame: (x + z) & 1 };
    }
    return Object.freeze({ x, z, floor, wall, prop, spawn, exit });
  }

  // ---- cache + public API (the wfc / seagen surface) --------------------------------------------------------
  const cells = new Map();
  const stats = { cells: 0, floors: 0, walls: 0, props: 0, spawns: 0, exits: 0 };
  const LIMIT = 4194000;
  const sane = (v) => { v = Math.round(+v || 0); return v > LIMIT ? LIMIT : v < -LIMIT ? -LIMIT : v; };
  const kkey = (x, z) => (x + 4194304) * 8388608 + (z + 4194304); // same packing as wfc.js / seagen.js

  function get(x, z) {
    x = sane(x); z = sane(z);
    const k = kkey(x, z);
    let c = cells.get(k);
    if (!c) {
      c = make(x, z);
      if (cells.size > 60000) cells.clear();
      cells.set(k, c);
      stats.cells++;
      if (c.floor) stats.floors++;
      if (c.wall) stats.walls++;
      if (c.prop) stats.props++;
      if (c.spawn) stats.spawns++;
      if (c.exit) stats.exits++;
    }
    return c;
  }

  return {
    seed,
    get,
    peek(x, z) { return get(x, z); },
    ensureRegion(cx, cz, r) {
      const R = Math.min(64, Math.max(0, Math.ceil(+r || 0)));
      for (let z = cz - R; z <= cz + R; z++) for (let x = cx - R; x <= cx + R; x++) get(x, z);
    },
    get size() { return cells.size; },
    stats,
    chunkSize: 8,
    chunkInfo(x, z) { return { cx: x >> 3, cz: z >> 3, attempts: 0, fallback: false, crossings: null }; },
    // ---- dungeon extras (the realm + walker use these) ----
    isFloor,
    isExitCell(x, z) { return x === C.exitRoom.triggerCell[0] && z === C.exitRoom.triggerCell[1]; },
    exitTrigger: { x: C.exitRoom.triggerCell[0], z: C.exitRoom.triggerCell[1] },
    exitSpawn: { x: C.exitRoom.spawnCell[0], z: C.exitRoom.spawnCell[1] },
    /** block-level corridor flags (tests / the atlas chart) */
    corrE, corrS, parentOf, roomOf,
  };
}
