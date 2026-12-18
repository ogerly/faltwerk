// faltwerk (WP DUN P1): checks of the endless dungeon generator's maths. Run: node scripts/test-dungeon.mjs
import assert from 'node:assert/strict';
import { createDungeonGen } from '../src/world/dungeng.js';
import { createSeaGen } from '../src/world/seagen.js';
import { registerCaveModel, caveModel, caveModelIds, CAVE_VARIANTS } from '../src/world/cave.js';
import { MODELS } from '../src/core/models.js';
import { CONFIG } from '../src/core/config.js';
import { createProgress } from '../src/game/progress.js';
import { inventoryContent } from '../src/game/inventory.js';
import { bus } from '../src/core/events.js';

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('ok  ', name); };
const SEEDS = [0, 7, 424242, 987654321];

// register the cave models up front (MODELS entries) so the sea generator can serve the cave tiles
registerCaveModel(null, null);

// ---- the cave field (WP-2026-12-13): a cave per land mass, rare, random size + dungeon ---------------------
function cavesInBox(gen, R) {
  const out = []; const seen = new Set();
  for (let z = -R; z <= R; z++) for (let x = -R; x <= R; x++) {
    const c = gen.caveAt(x, z);
    if (!c) continue;
    const k = c.cell[0] + ',' + c.cell[1];
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ x, z, ...c });
  }
  return out;
}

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

ok('cave field: deterministic + order-independent (same seed, two instances)', () => {
  for (const seed of [7, 424242]) {
    const sig = (gen) => cavesInBox(gen, 30)
      .map((c) => `${c.cell.join(',')}:${c.variant}:${c.step}:${c.dunSeed}`)
      .sort().join('|');
    const a = createSeaGen({ seed });
    const b = createSeaGen({ seed });
    assert.equal(sig(a), sig(b), `seed ${seed}: the caves are deterministic + order-independent`);
  }
});

ok('cave field: every cave sits on land and caveAt(cave.cell) returns it', () => {
  for (const seed of [0, 7, 999]) {
    const gen = createSeaGen({ seed });
    for (const c of cavesInBox(gen, 30)) {
      assert.ok(gen.isLandCell(c.cell[0], c.cell[1]), 'the cave cell is land');
      const back = gen.caveAt(c.cell[0], c.cell[1]);
      assert.ok(back, 'caveAt returns the cave at its cell');
      assert.equal(back.variant, c.variant, 'variant consistent');
      assert.equal(back.step, c.step, 'size step consistent');
      assert.equal(back.dunSeed, c.dunSeed, 'dungeon seed consistent');
    }
  }
});

ok('cave field: caves are RARE and the mine is a RARE variant (~10-20 %)', () => {
  const R = 50;
  let total = 0; let mine = 0;
  for (const seed of [0, 1, 3, 7, 42, 99, 999, 4242]) {
    const gen = createSeaGen({ seed });
    const caves = cavesInBox(gen, R);
    total += caves.length;
    for (const c of caves) if (c.variant === 'mine') mine++;
  }
  assert.ok(total > 8, `found enough caves to measure (${total})`);
  assert.ok(mine > 0, `the mine occurs (${mine}/${total})`);
  const f = mine / total;
  assert.ok(f >= 0.06 && f <= 0.3, `mine share ${f.toFixed(3)} sits in the rare 10-20 % band (±margin)`);
});

ok('cave field: the bands RISE with the mass (owner 2026-12-13, 2nd round: big islands = prime cave country)', () => {
  const C = CONFIG.caves;
  assert.ok(C.chanceSmall > 0 && C.chanceLarge < 1, 'band chances in (0,1)');
  assert.ok(C.chanceSmall <= C.chanceMedium, `small ${C.chanceSmall} <= medium ${C.chanceMedium}`);
  assert.ok(C.chanceMedium <= C.chanceLarge, `medium ${C.chanceMedium} <= large ${C.chanceLarge}`);
});

ok('cave field: each cave has a distinct dungeon seed + valid variant / size step', () => {
  let found = 0;
  for (const seed of [0, 7, 999, 424242]) {
    const caves = cavesInBox(createSeaGen({ seed }), 40);
    if (caves.length < 2) continue;
    found++;
    const seeds = new Set(caves.map((c) => c.dunSeed));
    assert.equal(seeds.size, caves.length, `seed ${seed}: each cave -> a distinct dungeon`);
    for (const c of caves) {
      assert.ok(CAVE_VARIANTS.includes(c.variant), 'valid variant');
      assert.ok(c.step >= 0 && c.step < CONFIG.caves.scaleSteps.length, 'valid size step');
    }
  }
  assert.ok(found >= 1, `at least one seed has >= 2 caves to compare (found ${found})`);
});

ok('cave model registration: every (variant, step) joins MODELS idempotently', () => {
  const before = Object.keys(MODELS).length;
  registerCaveModel(null, null); // no assets yet: the MODELS entries must still appear, and stay unique
  const ids = caveModelIds();
  assert.equal(ids.length, CAVE_VARIANTS.length * CONFIG.caves.scaleSteps.length, 'variant x step combos');
  for (const id of ids) {
    assert.ok(MODELS[id], `MODELS entry ${id}`);
    assert.deepEqual(MODELS[id].sockets, { n: 'grass', e: 'grass', s: 'grass', w: 'grass' });
    assert.ok(MODELS[id].tags.includes('open'), 'standable');
    assert.ok(MODELS[id].tags.includes('cave'), 'tagged for the trigger');
  }
  assert.equal(Object.keys(MODELS).length, before, 'idempotent: no duplicate MODELS entry');
});

ok('sea generator serves the cave tile of the cave variant + size step', () => {
  for (const seed of [0, 7, 999]) {
    const gen = createSeaGen({ seed });
    for (const c of cavesInBox(gen, 30)) {
      const cell = gen.get(c.cell[0], c.cell[1]);
      assert.equal(cell.tileId, caveModel(c.variant, c.step), 'the cell is the cave tile');
      assert.equal(cell.model, cell.tileId, 'model = tileId');
      assert.ok(cell.tags.includes('cave'), 'tagged for the trigger');
    }
  }
});

ok('cave setting: the ring around the entrance is dressed (rocks/hills/forest/grove), approach open', () => {
  const DRESS = new Set(['rocks', 'hills', 'forest', 'grove']);
  const R = CONFIG.caves.dressRadius;
  let checked = 0;
  for (const seed of [0, 7, 999]) {
    const gen = createSeaGen({ seed });
    for (const c of cavesInBox(gen, 30)) {
      const [cx, cz] = c.cell;
      let land = 0; let dress = 0;
      for (let z = cz - R; z <= cz + R; z++) for (let x = cx - R; x <= cx + R; x++) {
        const d = Math.max(Math.abs(x - cx), Math.abs(z - cz));
        if (d < 1 || d > R) continue;
        if (z - cz > 0 && Math.abs(x - cx) <= 1) continue; // the open southern approach corridor
        if (!gen.isLandCell(x, z)) continue;
        land++;
        if (DRESS.has(gen.get(x, z).tileId)) dress++;
      }
      if (land >= 4) {
        assert.ok(dress / land >= 0.2, `dress share around the entrance: ${dress}/${land}`);
        checked++;
      }
    }
  }
  assert.ok(checked >= 1, `at least one cave has a dressed ring (checked ${checked})`);
});

// ---- the progress store: surface and dungeon never mix (WP-2026-12-13-FEAT-UI-dungeon-map, P0) ----------------
ok('progress: surface cells and dungeon cells never mix (separate stores)', () => {
  const p = createProgress({ seed: 101, persist: false });
  p.explore(5, 3, 'heartland');
  assert.ok(!p.exploredDungeon('38,-26', 5, 3), 'a surface cell is not a dungeon cell');
  p.exploreDungeon('38,-26', 5, 3);
  assert.ok(p.explored(5, 3), 'the surface cell stays what it was');
  assert.ok(!p.exploredDungeon('38,-26', 6, 3), 'an unvisited dungeon cell is unvisited');
  assert.equal(p.cellCount(), 1, 'the surface count is untouched by dungeon play');
  assert.equal(p.dungeonCellCount('38,-26'), 1);
});

ok('progress: each cave keeps its OWN dungeon store (multi-cave)', () => {
  const p = createProgress({ seed: 102, persist: false });
  p.exploreDungeon('38,-26', 4, 3);
  p.exploreDungeon('38,-26', 5, 3);
  assert.equal(p.dungeonCellCount('38,-26'), 2);
  // the same coordinates in a DIFFERENT cave's dungeon: not visited there
  assert.ok(!p.exploredDungeon('7,12', 4, 3), 'cell (4,3) of cave B is not cell (4,3) of cave A');
  p.exploreDungeon('7,12', 4, 3);
  assert.equal(p.dungeonCellCount('7,12'), 1, 'cave B counts only its own cells');
  assert.equal(p.dungeonCellCount('38,-26'), 2, 'cave A is untouched');
  assert.ok(p.dungeonCaveIds().includes('38,-26') && p.dungeonCaveIds().includes('7,12'));
});

ok('progress: visitCave is idempotent + emits one event + the cave store is pre-created', () => {
  const p = createProgress({ seed: 103, persist: false });
  const seen = [];
  const off = bus.on('game:cave-visited', (e) => seen.push(e));
  const info = { x: 38, z: -26, variant: 'stone', step: 1, dunSeed: 12345 };
  assert.equal(p.visitCave('38,-26', info), true, 'first entry is new');
  assert.equal(p.visitCave('38,-26', info), false, 're-entry is not new');
  assert.equal(p.caveCount(), 1);
  assert.ok(p.caveVisited('38,-26'));
  assert.deepEqual(p.caveInfo('38,-26'), info, 'the info is kept for the legend');
  assert.equal(seen.length, 1, 'exactly one game:cave-visited event');
  assert.equal(seen[0].count, 1);
  assert.ok(p.exploredDungeon('38,-26', 1, 1) === false, 'the dungeon store exists but is empty');
  p.exploreDungeon('38,-26', 1, 1);
  assert.equal(p.dungeonCellCount('38,-26'), 1);
  off();
});

ok('progress: dungeon explore events fire only for NEW cells of THAT cave', () => {
  const p = createProgress({ seed: 104, persist: false });
  const seen = [];
  const off = bus.on('game:dungeon-explore', (e) => seen.push(e));
  p.exploreDungeon('1,1', 4, 3);
  p.exploreDungeon('1,1', 4, 3); // repeat: no event
  p.exploreDungeon('2,2', 4, 3); // same cell, other cave: its own event
  off();
  assert.equal(seen.length, 2, `two events (got ${seen.length})`);
  assert.deepEqual([seen[0].caveId, seen[1].caveId], ['1,1', '2,2']);
  assert.equal(seen[0].count, 1);
});

ok('progress: reset clears surface, dungeons AND the visited caves', () => {
  const p = createProgress({ seed: 105, persist: false });
  p.explore(2, 2, 'heartland');
  p.exploreDungeon('9,9', 4, 3);
  p.visitCave('9,9', { x: 9, z: 9, variant: 'mine', step: 0, dunSeed: 77 });
  p.reset();
  assert.equal(p.cellCount(), 0);
  assert.equal(p.dungeonCellCount('9,9'), 0);
  assert.equal(p.caveCount(), 0);
  assert.ok(!p.caveVisited('9,9'));
});

// ---- the inventory (I = Invantar, WP-2026-12-13-FEAT-UI-inventory-I-key): the content contract ------------------
ok('inventory: the content contract (keepsakes by kind, lamps / lighthouses split, visited caves, empty flag)', () => {
  const p = createProgress({ seed: 201, persist: false });
  let c = inventoryContent(p);
  assert.ok(c.empty, 'a fresh save is empty');
  assert.equal(c.scrapsTotal, 0); assert.equal(c.lamps, 0); assert.equal(c.lighthouses, 0);
  assert.equal(c.caves.length, 0);

  p.collect('5,3,0', 'leaf', 5, 3);
  p.collect('6,3,0', 'leaf', 6, 3);
  p.collect('6,3,1', 'shell', 6, 3);
  p.light('7,4,0', 7, 4); // a lamp
  p.light('lh:12,9', 12, 9); // a lighthouse (same store, its own key)
  p.visitCave('17,2', { x: 17, z: 2, variant: 'stone', step: 1, dunSeed: 555 });
  p.visitCave('38,-26', { x: 38, z: -26, variant: 'mine', step: 0, dunSeed: 556 });

  c = inventoryContent(p);
  assert.ok(!c.empty, 'the gathered stuff is there');
  assert.equal(c.scraps.leaf, 2);
  assert.equal(c.scraps.shell, 1);
  assert.equal(c.scrapsTotal, 3);
  assert.equal(c.lamps, 1, 'the lamps row counts the lamps only');
  assert.equal(c.lighthouses, 1, 'the lighthouses are split out of the lantern store');
  assert.equal(c.caves.length, 2);
  assert.deepEqual(c.caves.map((v) => v.id), ['17,2', '38,-26']);
  p.reset();
  assert.ok(inventoryContent(p).empty, 'reset empties the inventory too');
});

// ---- the kraken water tile (WP-2026-12-17-FEAT-KRAKEN): the first tile whose base is water ---------------
import { registerKrakenModel, KRAKEN_MODEL } from '../src/world/kraken.js';
import { createKrakenField } from '../src/world/krakenfield.js';
import { registerSeaModel } from '../src/world/seagen.js';
import { OPTIONS, TILES } from '../src/world/tiles.js';

registerSeaModel({ modelIds: ['sea'] }); // the sea MODELS entry (make() reads it for every sea cell)
registerKrakenModel(null); // assets-less: the MODELS entry must exist for the sea generator's override

function krakensInBox(gen, R) {
  const out = [];
  for (let z = -R; z <= R; z++) for (let x = -R; x <= R; x++) {
    if (gen.get(x, z).model === KRAKEN_MODEL) out.push([x, z]);
  }
  return out;
}

ok('kraken stays OUT of the solver pool: TILES/OPTIONS never contain it (budget stays 97/128)', () => {
  assert.ok(!TILES.some((t) => t.id === KRAKEN_MODEL), 'not in TILES');
  assert.ok(!OPTIONS.some((o) => o.tileId === KRAKEN_MODEL), 'not in OPTIONS');
  assert.ok(MODELS[KRAKEN_MODEL], 'but registered in MODELS (runtime id, frozen catalogue)');
});

ok('kraken field: deterministic + chunk-independent (visit order never matters)', () => {
  for (const seed of SEEDS) {
    const a = createSeaGen({ seed });
    const b = createSeaGen({ seed });
    const ref = krakensInBox(a, 40);
    // b: visit the same box in reverse — the cells must agree cell for cell
    for (let z = 40; z >= -40; z--) for (let x = 40; x >= -40; x--) {
      const want = ref.some(([rx, rz]) => rx === x && rz === z);
      assert.equal(b.get(x, z).model === KRAKEN_MODEL, want, `cell ${x},${z} seed ${seed}`);
    }
  }
});

ok('kraken placement: open water only — no land within CONFIG.kraken.clearRadius (Chebyshev)', () => {
  const r = CONFIG.kraken.clearRadius;
  for (const seed of SEEDS) {
    const gen = createSeaGen({ seed });
    for (const [x, z] of krakensInBox(gen, 48)) {
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        assert.ok(!gen.isLandCell(x + dx, z + dz), `land at +${dx},${dz} of kraken ${x},${z} (seed ${seed})`);
      }
      assert.equal(gen.get(x, z).rot, 0, 'the kraken faces south (the folded facade), rot 0');
      assert.ok(gen.get(x, z).tags.includes('water'), 'tagged water');
    }
  }
});

ok('kraken rarity (measured 2026-12-17, 30 seeds: avg 4.0 in +-40, nearest 5-42 from spawn)', () => {
  for (const seed of SEEDS) {
    const nK = krakensInBox(createSeaGen({ seed }), 40).length;
    assert.ok(nK >= 1 && nK <= 8, `seed ${seed}: ${nK} kraken in +-40 (band 1-8)`);
  }
});

ok('kraken registration: MODELS entry + the getTilePrototype hook serves the GLB prototype', () => {
  const served = {};
  const fakeProto = { name: '', userData: {}, clone: () => ({ name: 'clone', userData: {}, updateMatrixWorld: () => {} }), updateMatrixWorld: () => {} };
  const assets = {
    modelIds: ['meadow'],
    seaGlBProtos: new Map([[KRAKEN_MODEL, fakeProto]]),
    getTilePrototype: (id) => served[id] || 'fallback',
  };
  registerKrakenModel(assets);
  assert.ok(assets.modelIds.includes(KRAKEN_MODEL), 'joined modelIds (the atlas bakes every id)');
  const p = assets.getTilePrototype(KRAKEN_MODEL);
  assert.ok(p !== fakeProto, 'the hook serves the prepared clone, not the shared prototype');
  assert.equal(p.name, KRAKEN_MODEL, 'named to the model id (world.js clones per record)');
  assert.equal(assets.getTilePrototype('meadow'), served['meadow'] || 'fallback', 'other ids fall through untouched');
});

console.log(`\n${n} checks passed`);

