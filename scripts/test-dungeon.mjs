// faltwerk (WP DUN P1): checks of the endless dungeon generator's maths. Run: node scripts/test-dungeon.mjs
import assert from 'node:assert/strict';
import { createDungeonGen } from '../src/world/dungeng.js';
import { createSeaGen } from '../src/world/seagen.js';
import { registerCaveModel, pickCaveVariant, caveModel, CAVE_VARIANTS } from '../src/world/cave.js';
import { MODELS } from '../src/core/models.js';
import { CONFIG } from '../src/core/config.js';

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('ok  ', name); };
const SEEDS = [0, 7, 424242, 987654321];

// register the cave models up front (MODELS entries) so the sea generator can serve the cave tile
registerCaveModel(null, null, 'stone');

ok('deterministic: same (seed, cell) => same cell, two fresh instances', () => {
  const a = createDungeonGen({ seed: 7 });
  const b = createDungeonGen({ seed: 7 });
  for (let i = 0; i < 200; i++) {
    const x = (i * 97) % 61 - 30; const z = (i * 61) % 43 - 21;
    assert.deepEqual(a.get(x, z), b.get(x, z));
  }
});

ok('chunk-independent: visiting order never changes a cell', () => {
  const a = createDungeonGen({ seed: 424242 });
  const b = createDungeonGen({ seed: 424242 });
  // a: forward order; b: reverse order — the cells must agree
  const cells = [];
  for (let z = -16; z <= 16; z += 4) for (let x = -16; x <= 16; x += 4) cells.push([x, z]);
  const ref = cells.map(([x, z]) => a.get(x, z));
  for (let i = cells.length - 1; i >= 0; i--) {
    const [x, z] = cells[i];
    assert.deepEqual(b.get(x, z), ref[i]);
  }
});

ok('distinct seeds give distinct dungeons', () => {
  const a = createDungeonGen({ seed: 1 });
  const b = createDungeonGen({ seed: 2 });
  let diff = 0;
  for (let z = -8; z <= 8; z++) for (let x = -8; x <= 8; x++) if (a.get(x, z) !== b.get(x, z)) diff++;
  assert.ok(diff > 100, `only ${diff} cells differ`);
});

ok('exit room: the origin chamber, banner + two lit torches, trigger cell', () => {
  const g = createDungeonGen({ seed: 7 });
  for (let z = 1; z <= 7; z++) for (let x = 1; x <= 7; x++) {
    const c = g.get(x, z);
    assert.ok(c.floor > 0, `exit room cell (${x},${z}) has floor`);
  }
  assert.equal(g.get(4, 3).exit, true, 'trigger cell flagged');
  assert.equal(g.get(4, 2).exit, false, 'only the trigger cell is the exit');
  const banner = g.get(4, 0);
  assert.equal(banner.floor, 0, 'mouth is not floor');
  assert.equal(banner.wall, 5, 'banner wall at the mouth');
  for (const [tx, tz] of [[3, 0], [5, 0]]) {
    const c = g.get(tx, tz);
    assert.equal(c.wall >= 1, true, `torch cell (${tx},${tz}) has a wall card`);
    assert.ok(c.prop && c.prop.type === 'torch' && c.prop.lit, `lit torch at (${tx},${tz})`);
  }
  assert.equal(g.exitTrigger.x, 4); assert.equal(g.exitTrigger.z, 3);
  assert.ok(g.get(g.exitSpawn.x, g.exitSpawn.z).floor > 0, 'spawn cell is floor');
});

ok('walkable: the exit room is reachable — BFS over floor cells from the trigger', () => {
  const g = createDungeonGen({ seed: 7 });
  const R = 28;
  const start = { x: g.exitTrigger.x, z: g.exitTrigger.z };
  const seen = new Set([start.x + ',' + start.z]);
  const q = [start];
  while (q.length) {
    const { x, z } = q.shift();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx; const nz = z + dz;
      if (Math.max(Math.abs(nx), Math.abs(nz)) > R) continue;
      const k = nx + ',' + nz;
      if (seen.has(k)) continue;
      if (g.isFloor(nx, nz)) { seen.add(k); q.push({ x: nx, z: nz }); }
    }
  }
  assert.ok(seen.size > 500, `reachable floor cells within ${R}: ${seen.size}`);
});

ok('connected network: every room block within range is linked to the origin block', () => {
  for (const seed of SEEDS) {
    const g = createDungeonGen({ seed });
    const R = 24; // block range
    const blocks = [];
    for (let bz = -R; bz <= R; bz++) for (let bx = -R; bx <= R; bx++) blocks.push([bx, bz]);
    const adj = new Map();
    const key = (b) => b[0] + ',' + b[1];
    for (const [bx, bz] of blocks) {
      const list = [];
      if (g.corrE(bx, bz)) list.push([bx + 1, bz]);
      if (g.corrS(bx, bz)) list.push([bx, bz + 1]);
      if (g.corrE(bx - 1, bz)) list.push([bx - 1, bz]);
      if (g.corrS(bx, bz - 1)) list.push([bx, bz - 1]);
      adj.set(key([bx, bz]), list);
    }
    const seen = new Set([key([0, 0])]);
    const q = [[0, 0]];
    while (q.length) {
      const b = q.shift();
      for (const nb of adj.get(key(b)) || []) {
        const k = key(nb);
        if (blocks.some((o) => o[0] === nb[0] && o[1] === nb[1]) && !seen.has(k)) { seen.add(k); q.push(nb); }
      }
    }
    assert.equal(seen.size, blocks.length, `seed ${seed}: ${seen.size}/${blocks.length} blocks connected`);
  }
});

ok('cell invariants: floor XOR wall (arch/door may have both); sane indices', () => {
  const g = createDungeonGen({ seed: 424242 });
  for (let i = 0; i < 4000; i++) {
    const x = (i * 131) % 121 - 60; const z = (i * 89) % 101 - 50;
    const c = g.get(x, z);
    assert.ok(c.floor === 0 || (c.floor >= 1 && c.floor <= 7), `floor index ${c.floor}`);
    assert.ok(c.wall === 0 || (c.wall >= 1 && c.wall <= 10), `wall index ${c.wall}`);
    if (c.floor && c.wall) assert.ok(c.wall === 9 || c.wall === 10, `cell (${x},${z}): floor+wall only for arch/door (wall=${c.wall})`);
    if (c.prop) { assert.ok(c.wall >= 1, 'props only on wall cards'); assert.ok(c.prop.type === 'torch' || c.prop.type === 'lamp'); }
    if (c.spawn) { assert.ok(c.floor > 0, 'spawns only on floor'); assert.ok(c.spawn.species && c.spawn.pose); }
  }
});

ok('wall rule: front walls face the room (south neighbour floor) — sample', () => {
  const g = createDungeonGen({ seed: 7 });
  let fronts = 0;
  for (let i = 0; i < 3000; i++) {
    const x = (i * 137) % 91 - 45; const z = (i * 101) % 79 - 39;
    const c = g.get(x, z);
    if (!c.floor && g.isFloor(x, z + 1) && c.wall >= 1 && c.wall <= 5) fronts++;
  }
  assert.ok(fronts > 50, `front walls found: ${fronts}`);
});

ok('density: floor ~40-75%, props + spawns sparse (sanity of the tunables)', () => {
  for (const seed of SEEDS.slice(0, 2)) {
    const g = createDungeonGen({ seed });
    let floor = 0; let prop = 0; let spawn = 0; const N = 2000;
    for (let i = 0; i < N; i++) {
      const x = (i * 149) % 101 - 50; const z = (i * 103) % 97 - 48;
      const c = g.get(x, z);
      if (c.floor) floor++;
      if (c.prop) prop++;
      if (c.spawn) spawn++;
    }
    const f = floor / N;
    assert.ok(f > 0.4 && f < 0.8, `seed ${seed}: floor ${f}`);
    assert.ok(prop / N < 0.15, `seed ${seed}: props ${(prop / N).toFixed(3)}`);
    assert.ok(spawn / N < 0.15, `seed ${seed}: spawns ${(spawn / N).toFixed(3)}`);
  }
});

ok('no NaN / no undefined anywhere in the cell record', () => {
  const g = createDungeonGen({ seed: 987654321 });
  const flat = (o) => Object.values(o).flatMap((v) => (v && typeof v === 'object' ? Object.values(v) : [v]));
  for (let i = 0; i < 800; i++) {
    const x = (i * 151) % 83 - 41; const z = (i * 107) % 73 - 36;
    const c = g.get(x, z);
    for (const v of flat(c)) assert.ok(v === null || (typeof v === 'number' && Number.isFinite(v)) || typeof v === 'boolean' || typeof v === 'string', `value ${String(v)}`);
  }
});

ok('fast enough: 2000 cells < 500 ms', () => {
  const g = createDungeonGen({ seed: 7 });
  const t0 = Date.now();
  for (let i = 0; i < 2000; i++) g.get((i * 131) % 121 - 60, (i * 89) % 101 - 50);
  const dt = Date.now() - t0;
  assert.ok(dt < 500, `${dt} ms`);
});

ok('cave entrance: deterministic land spot near the first island, not the start', () => {
  for (const seed of SEEDS) {
    const a = createSeaGen({ seed });
    const b = createSeaGen({ seed });
    assert.ok(Array.isArray(a.caveCell) && a.caveCell.length === 2, 'cave cell exists');
    assert.deepEqual(a.caveCell, b.caveCell, 'deterministic');
    const [cx, cz] = a.caveCell;
    assert.ok(cx * cx + cz * cz > 0, 'not the start cell');
    assert.ok(a.isLandCell(cx, cz), 'on land');
    // the world's variant is deterministic and valid
    assert.ok(CAVE_VARIANTS.includes(a.caveVariant), `variant ${a.caveVariant}`);
    assert.equal(pickCaveVariant(seed), a.caveVariant, 'variant matches the pure picker');
    // the sea generator serves the cell as the cave tile of that variant
    const c = a.get(cx, cz);
    assert.equal(c.tileId, caveModel(a.caveVariant), 'the cell is the cave tile');
    assert.equal(c.model, c.tileId, 'model = tileId');
    assert.ok(c.tags.includes('cave'), 'tagged for the trigger');
  }
});

ok('cave model registration: both variants join MODELS idempotently (sea pattern)', () => {
  const before = Object.keys(MODELS).length;
  registerCaveModel(null, null, 'mine'); // no assets yet: the MODELS entries must still appear, and stay unique
  for (const v of CAVE_VARIANTS) {
    assert.ok(MODELS[caveModel(v)], `MODELS entry ${v}`);
    assert.deepEqual(MODELS[caveModel(v)].sockets, { n: 'grass', e: 'grass', s: 'grass', w: 'grass' });
    assert.ok(MODELS[caveModel(v)].tags.includes('open'), 'standable');
    assert.ok(MODELS[caveModel(v)].tags.includes('cave'), 'tagged for the trigger');
  }
  assert.equal(Object.keys(MODELS).length, before, 'idempotent: no duplicate MODELS entry');
});

ok('cave variant picker: deterministic; the mine is RARE (~10–20 %), stone is the common door', () => {
  for (const seed of [0, 1, 2, 7, 42, 999, 424242, 987654321]) {
    assert.equal(pickCaveVariant(seed), pickCaveVariant(seed), 'stable');
    assert.ok(['stone', 'mine'].includes(pickCaveVariant(seed)), 'valid variant');
  }
  assert.equal(pickCaveVariant(7, 'stone'), 'stone', 'forced variant wins');
  assert.equal(pickCaveVariant(7, 'mine'), 'mine', 'forced variant wins');
  // owner 2026-12-12: "die mine sollte selten sein, 10–20 %, nicht immer und auf jeder insel"
  const N = 2000; let mine = 0;
  for (let s = 0; s < N; s++) if (pickCaveVariant(s) === 'mine') mine++;
  const f = mine / N;
  assert.ok(mine > 0, `the mine does occur (${mine}/${N})`);
  assert.ok(f >= 0.05 && f <= 0.25, `mine share ${f.toFixed(3)} sits in the 10–20 % band (±margin)`);
});

ok('cave setting: the ring around the entrance is dressed (rocks/hills/forest/grove), approach stays open', () => {
  const DRESS = new Set(['rocks', 'hills', 'forest', 'grove']);
  const R = CONFIG.dungeon.caveDressRadius;
  for (const seed of SEEDS.slice(0, 2)) {
    const a = createSeaGen({ seed });
    const [cx, cz] = a.caveCell;
    let land = 0; let dress = 0;
    for (let z = cz - R; z <= cz + R; z++) for (let x = cx - R; x <= cx + R; x++) {
      const d = Math.max(Math.abs(x - cx), Math.abs(z - cz));
      if (d < 1 || d > R) continue;
      if (z - cz > 0 && Math.abs(x - cx) <= 1) continue; // the open southern approach corridor
      if (!a.isLandCell(x, z)) continue;
      land++;
      if (DRESS.has(a.get(x, z).tileId)) dress++;
    }
    assert.ok(land >= 4, `the ring has land cells (${land})`);
    assert.ok(dress / land >= 0.25, `dress share around the entrance: ${dress}/${land}`);
  }
});

console.log(`\n${n} checks passed`);
