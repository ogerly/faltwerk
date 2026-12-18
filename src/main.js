// Pop-up Atlas composition root.
// URL params: ?seed=N  ?quality=low|med|high  ?mute=1  ?hint=0  ?night=1  ?life=0  ?animals=0
import * as THREE from 'three';
import { CONFIG, QUALITY, TILE_SIZE } from './core/config.js';
import { bus } from './core/events.js';
import { state } from './core/state.js';
import { createLoop } from './core/loop.js';
import { loadAssets } from './assets/loader.js';
import { createWFC } from './world/wfc.js';
import { createSeaGen, registerSeaModel } from './world/seagen.js'; // faltwerk
import { createWorld } from './world/world.js';
import { createDungeonGen } from './world/dungeng.js'; // faltwerk (WP DUN): the endless dungeon
import { createDungeonWorld } from './world/dungeonworld.js'; // faltwerk (WP DUN): the dungeon realm
import { registerCaveModel, loadCaveArt } from './world/cave.js'; // faltwerk: the cave entrance tile(s)
import { registerKrakenModel } from './world/kraken.js'; // faltwerk: the kraken water tile (the first WATER tile)
import { createDungeonAnimals } from './life/dungeonanimals.js'; // faltwerk (WP DUN): the ambient dungeon creatures
import { createTraveller } from './player/traveller.js';
import { createControls } from './player/controls.js';
import { createBoat } from './player/boat.js'; // faltwerk
import { createHelm } from './player/helm.js'; // faltwerk
import { createWaves } from './render/waves.js'; // faltwerk
import { createGovernor, bootRung } from './render/governor.js'; // faltwerk
import { createFollowCamera } from './camera/follow.js';
import { createRenderer } from './render/renderer.js';
import { createLights } from './render/lights.js';
import { createPost } from './render/post.js';
import { createMaterials } from './render/materials.js';
import { createPaperAudio } from './audio/paper.js';
import { createMusic } from './audio/music.js';
import { createDayNight } from './render/daynight.js';
import { createLife } from './life/life.js';
import { createAnimals } from './life/animals.js';
import { createGame } from './game/index.js';
import { createViews } from './camera/views.js';
// Allocation-free two-dimensional length.
const hypot2 = (a, b) => Math.sqrt(a * a + b * b);

const params = new URLSearchParams(location.search);
const seedParam = parseInt(params.get('seed') ?? '', 10);
const seed = Number.isFinite(seedParam) ? seedParam : CONFIG.DEFAULT_SEED;
// faltwerk: ?quality= pins a preset (no governor); otherwise boot with the preset of the remembered rung (D17)
const fixedQuality = QUALITY[params.get('quality')] ? params.get('quality') : null;
const boot0 = bootRung();
const quality = fixedQuality || CONFIG.sea.perf.ladder[boot0.rung].quality || CONFIG.DEFAULT_QUALITY;
// faltwerk: the loading page in index.html (D18); every call is optional so the game also runs without it
const bootUI = (fn, ...a) => { try { if (window.__boot && window.__boot[fn]) window.__boot[fn](...a); } catch { /* never block the game */ } };
const muted = params.get('mute') === '1';
const showHint = params.get('hint') !== '0';
// faltwerk: sail by default; ?walk=1 = the upstream walking traveller, ?ghost=1 = the boat ignores land (look checks)
const sailing = CONFIG.sea.enabled !== false && params.get('walk') !== '1';

state.seed = seed;
state.quality = quality;

async function boot() {
  const canvas = document.getElementById('atlas');
  const hint = document.getElementById('hint');

  const scene = new THREE.Scene();
  bootUI('stage', 'assets');
  const rendererApi = createRenderer({ canvas, quality });
  const { renderer, setSize: setRendererSize } = rendererApi;
  const materials = createMaterials({ quality });
  const assets = await loadAssets({ materials, renderer, quality });
  bootUI('stage', 'world');
  materials.setTextures(assets.textures);
  const lights = createLights({ scene, quality });
  // faltwerk (WP DUN + WP-2026-12-13-ARCH-WORLD): the dungeon realm — the endless world below each cave.
  // The cave tiles (one per variant x size step) are registered so the sea generator's cave field can
  // place them; each cave then binds its OWN dungeon generator on entry (C2, a distinct dungeon below).
  let realm = 'surface'; // 'surface' | 'dungeon'
  let gen = null;
  let dungeon = null;
  let dunAnimals = null;
  let currentCave = null; // the cave the walker is in (for the return to the surface)
  if (sailing) {
    gen = createDungeonGen({ seed }); // a placeholder; enterDungeon() binds the cave's own generator
    dungeon = createDungeonWorld({ scene, gen, quality });
    await dungeon.ready; // the sheet is small (748 KB) and loads behind the loading page (D18)
    const caveArt = await loadCaveArt(); // the cave entrance art (deterministic generator output, I3)
    registerCaveModel(assets, caveArt); // the sea pattern: MODELS + every (variant, step) prototype
    registerKrakenModel(assets); // faltwerk (WP-2026-12-17-FEAT-KRAKEN): the kraken water tile (GLB only, no PNG path)
    dunAnimals = createDungeonAnimals({ scene, gen, tex: dungeon.tex, atlas: dungeon.atlas }); // ambient, no combat
  }
  // faltwerk: at sea the island generator stands in for the WFC (same API) and the 'sea' tile joins the models
  if (sailing) registerSeaModel(assets);
  const wfc = sailing ? createSeaGen({ seed }) : createWFC({ seed });
  const world = createWorld({ scene, assets, wfc, materials, quality });

  /** The nearest cave entrance to (p.x, p.z) — the caves come from the sea generator's field (per land mass). */
  function nearestCave(p) {
    if (!wfc.caveAt) return null; // ?walk=1 has no caves
    const cx = Math.round(p.x / TILE_SIZE);
    const cz = Math.round(p.z / TILE_SIZE);
    let best = null; let bd = Infinity;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const cave = wfc.caveAt(cx + dx, cz + dz);
      if (!cave) continue;
      const wx = cave.cell[0] * TILE_SIZE; const wz = cave.cell[1] * TILE_SIZE;
      const d = Math.hypot(p.x - wx, p.z - wz);
      if (d < bd) { bd = d; best = cave; }
    }
    return best ? { cave: best, d: bd } : null;
  }

  // faltwerk (D20): the boat and the walker coexist — L boards / disembarks when in reach.
  // ?walk=1 stays the legacy upstream game: the walker only, no boat, no L.
  let mode = 'walking'; // 'sailing' | 'walking'
  let boat = null;
  if (sailing) {
    // the sitter is a CLONE of the traveller GLB (shares geometry + materials, no new programs):
    // the walker keeps the ORIGINAL model, so each side owns its own pose (sitting vs. gait)
    boat = createBoat({ scene, assets: { ...assets, traveller: assets.traveller.clone(true) }, world, materials, seed, ghost: params.get('ghost') === '1' });
    mode = 'sailing';
  }
  // faltwerk (WP DUN): a stable world facade — the walker is the only system that crosses realms; it
  // delegates every query to the realm it is in. traveller.js / controls.js stay untouched: the raycast
  // onto the y = 0 plane and the canPass delegation keep working in the dungeon (same engine, same way).
  const realmWorld = {
    target: world,
    isWalkable: (x, z) => realmWorld.target.isWalkable(x, z),
    heightAt: (x, z) => (realmWorld.target.heightAt ? realmWorld.target.heightAt(x, z) : 0) || 0,
    clearance: (x, z) => (realmWorld.target.clearance ? realmWorld.target.clearance(x, z) : (realmWorld.target.isWalkable(x, z) ? 2 : -0.05)),
    surfaceAt: (x, z) => (realmWorld.target.surfaceAt ? realmWorld.target.surfaceAt(x, z) : 'stone'),
    update: (dt, p, d) => realmWorld.target.update(dt, p, d),
  };
  const walker = createTraveller({ scene, assets, world: realmWorld, materials });
  if (boat) {
    walker.group.visible = false; // hidden until the first disembark
    walker.group.name = 'traveller-walk'; // the water mirror (water.js) must find the boat as 'traveller-root'
  }
  const active = () => (mode === 'sailing' ? boat : walker);
  // One stable "traveller" for every system (camera, lights, game, animals, state): it delegates to the
  // active player and mirrors his motion into its own Vectors, so references captured at creation keep
  // reading fresh values after a board / disembark.
  const traveller = {
    position: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
    moveDir: new THREE.Vector3(0, 0, -1),
    get speed() { return active().speed; },
    get group() { return active().group; },
    get heading() { return active().heading; },
    get gait() { return active().gait; },
    get collide() { return active().collide; },
    get sail() { return active().sail; },
    get wind() { return active().wind; },
    canStand: (x, z) => active().canStand(x, z),
    canPass: (x, z) => active().canPass(x, z),
    groundAt: (x, z) => active().groundAt(x, z),
    fits: (x, z, h) => (active().fits ? active().fits(x, z, h) : true),
    update(dt, input) {
      const a = active();
      a.update(dt, input);
      traveller.position.copy(a.position);
      traveller.velocity.copy(a.velocity);
      traveller.moveDir.copy(a.moveDir);
    },
    teleport(x, z, dx, dz) {
      const a = active();
      a.teleport(x, z, dx, dz);
      traveller.position.copy(a.position);
      traveller.velocity.copy(a.velocity);
      traveller.moveDir.copy(a.moveDir);
    },
  };
  // the follow camera's look-ahead is tuned as a time lead over CONFIG.player.speed: give it the boat's cruising speed
  if (sailing) CONFIG.player.speed = CONFIG.sea.sail.maxSpeed * 0.7;
  const helm = sailing ? createHelm() : null;
  const follow = createFollowCamera({ aspect: window.innerWidth / Math.max(1, window.innerHeight) });
  // faltwerk (D20): click-to-walk binds to the walker; its gate switches with the mode (the helm steers the boat)
  const controls = createControls({ domElement: canvas, camera: follow.camera, traveller: walker, clickToWalk: !sailing });
  const views = createViews({ follow }); // V cycles camera views
  // faltwerk: paper-theatre wave strips, wake and wind streaks around the boat (follows the MOORED boat too)
  const waves = sailing ? createWaves({ scene, materials, world, boat, camera: follow.camera }) : null;
  const post = createPost({ renderer, scene, camera: follow.camera, quality });
  const audio = createPaperAudio({ muted });
  const music = createMusic({ audio });
  const daynight = createDayNight({ scene, night: params.get('night') === '1' });
  // ambient life + weather (leaves, snow, rain, birds, chimney smoke, fireflies ...): 2 draw calls; ?life=0 disables it
  const life = params.get('life') === '0' || CONFIG.life.enabled === false ? null : createLife({ scene, assets, wfc, world, daynight, camera: follow.camera, quality, seed });
  // living animals (cats, sheep, hens, ducks ...): cut-paper cards on risen tiles, 2 draw calls; ?animals=0 disables them
  const animals = params.get('animals') === '0' || CONFIG.animals.enabled === false ? null : createAnimals({ scene, renderer, world, wfc, traveller, daynight, assets, seed, quality });
  // faltwerk: the boat reaches pieces and lamps from further away than feet do
  if (sailing) {
    CONFIG.game.scraps.pickRadius = CONFIG.sea.game.scrapPickRadius;
    CONFIG.game.scraps.density = CONFIG.sea.game.scrapDensity;
    CONFIG.game.lanterns.catchRadius = CONFIG.sea.game.lanternCatchRadius;
  }
  // faltwerk (WP-2026-12-13): the paper chart (Tab — "Karten immer über Tab") now has TWO pages —
  // the surface atlas AND the dungeon map (the owner: "wenn wir die höhle betreten dann fehlen die
  // MAP"). Each page gates its own key by realm (getRealm), so no global gate is needed.
  // Gameplay progress is saved independently for each world seed.
  const game = createGame({ scene, renderer, world, wfc, traveller, follow, controls, lights, post, daynight, music, audio, life, assets, materials, seed, quality, dungeon, getGen: () => gen, getCaveId: () => (currentCave ? currentCave.cell[0] + ',' + currentCave.cell[1] : null), getRealm: () => realm });
  follow.setAssistGate(game.modal);

  // faltwerk (D20): L = board & disembark — one key, two directions, only in reach
  // (WP-2026-12-13: the key list the owner asked for — Shift run, E map, the board / leave)
  // (WP-2026-12-13: "Karten immer über Tab" + "E = benutzen" — board/leave moved L → E, the map to Tab)
  const HINT_SAIL = 'A / D rudder &nbsp;·&nbsp; W / S sail &nbsp;·&nbsp; E board / leave &nbsp;·&nbsp; Tab chart &nbsp;·&nbsp; Shift run &nbsp;·&nbsp; N night &nbsp;·&nbsp; M music &nbsp;·&nbsp; V view';
  function setMode(m) {
    if (m === mode) return;
    mode = m;
    // the water mirror finds the hero by name (render/water.js): only the active player is 'traveller-root'
    if (boat) boat.group.name = (m === 'sailing') ? 'traveller-root' : 'traveller-moored';
    walker.group.name = (m === 'walking') ? 'traveller-root' : 'traveller-walk';
    controls.setClickToWalk(m === 'walking');
    if (helm) helm.setEnabled(m === 'sailing');
  }
  /** Nearest point the walker's whole body fits at, within `radius` of (x, z) — ring search. */
  function nearestWalkable(x, z, radius) {
    for (let r = 0.25; r <= radius; r += 0.25) {
      const n = Math.max(8, Math.round((r * Math.PI * 2) / 0.4));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const nx = x + Math.cos(a) * r; const nz = z + Math.sin(a) * r;
        if (walker.canPass(nx, nz)) return { x: nx, z: nz };
      }
    }
    return null;
  }
  let hintFlash = null;
  function flashHint(text) {
    if (!hint) return;
    hint.innerHTML = text;
    hint.classList.add('on');
    if (hintFlash) clearTimeout(hintFlash);
    hintFlash = setTimeout(() => { hint.innerHTML = HINT_SAIL; hint.classList.remove('on'); }, 2200);
  }
  function toggleBoard() {
    if (!boat || game.modal()) return;
    if (realm === 'dungeon') { flashHint('the boat stays above — find the banner first'); return; } // WP DUN: realms don't share space
    const R = CONFIG.sea.embark.radius;
    if (mode === 'sailing') {
      const b = boat.position;
      const spot = nearestWalkable(b.x, b.z, R);
      if (!spot) { flashHint('no shore in reach — sail closer to the beach'); return; }
      const bx = spot.x - b.x; const bz = spot.z - b.z; const bl = Math.hypot(bx, bz) || 1;
      walker.group.visible = true;
      walker.teleport(spot.x, spot.z, bx / bl, bz / bl); // faces the boat, so the player sees where it is
      boat.setSitterVisible(false);
      setMode('walking');
      follow.snap(traveller);
    } else {
      const w = walker.position; const b = boat.position;
      if (Math.hypot(w.x - b.x, w.z - b.z) > R) { flashHint('the boat is out of reach — walk to it'); return; }
      walker.group.visible = false;
      boat.setSitterVisible(true);
      setMode('sailing');
      follow.snap(traveller);
    }
  }

  // ---- the dungeon realm (WP DUN): the cave mouth on the island, the endless dungeon below -------------
  const HINT_CAVE = 'a dark cave — walk in to descend';
  // (WP-2026-12-13: the keys the owner asked for — E map, Shift run, WASD / click move, Esc)
  const HINT_DUNGEON = 'the banner marks the way up &nbsp;·&nbsp; the torches light the rooms &nbsp;·&nbsp; Tab map &nbsp;·&nbsp; Shift run &nbsp;·&nbsp; WASD / click move &nbsp;·&nbsp; Esc close';
  const DUN_BG = new THREE.Color(16 / 255, 12 / 255, 22 / 255);
  let surfBg = null;
  let transitioning = false;
  const fadeEl = document.createElement('div');
  fadeEl.style.cssText = 'position:fixed;inset:0;background:#0a0810;opacity:0;pointer-events:none;transition:opacity .3s ease;z-index:50;';
  document.body.appendChild(fadeEl);
  let fadeBusy = false;
  const fade = (to, cb) => {
    if (fadeBusy) { setTimeout(() => fade(to, cb), 80); return; }
    fadeBusy = true;
    fadeEl.style.opacity = String(to);
    setTimeout(() => { fadeBusy = false; if (cb) cb(); }, 330);
  };
  function setSurfaceVisible(v) {
    world.group.visible = v;
    if (world.book) { world.book.group.visible = v; world.book.table.visible = v; } // the page + the table under it
    if (boat) boat.group.visible = v;
    if (waves) waves.group.visible = v;
    if (life) life.group.visible = v;
    if (animals) animals.mesh.visible = v;
  }
  function applyLook(dungeonLook) {
    if (dungeonLook) {
      surfBg = scene.background;
      scene.background = DUN_BG;
      const F = CONFIG.dungeon;
      scene.fog = new THREE.Fog(new THREE.Color(F.fogColor).getHex(), F.fogNear, F.fogFar); // the pop at the reveal radius stays hidden
      // the DAYLIGHT rig goes out below — but the traveller's HAND-LANTERN STAYS ON: his own pool of light
      // (owner 2026-12-12: "seine lampe die er in der hand hat an"). lights.update() keeps it on him every
      // frame; the per-frame boost (see the update loop) makes it a proper dungeon light.
      lights.key.visible = false; lights.fill.visible = false; lights.hemi.visible = false;
      lights.lantern.visible = true;
      dungeon.group.visible = true;
      if (dunAnimals) dunAnimals.group.visible = true;
    } else {
      scene.background = surfBg;
      scene.fog = null;
      lights.key.visible = true; lights.fill.visible = true; lights.lantern.visible = true; lights.hemi.visible = true;
      dungeon.group.visible = false;
      if (dunAnimals) dunAnimals.group.visible = false;
    }
  }
  function enterDungeon(cave) {
    if (transitioning || realm !== 'surface' || !cave) return;
    if (!dungeon.loaded) { flashHint('the cave is still dark — the page below did not load'); return; } // atlas failed: no void
    currentCave = cave;
    // WP-2026-12-13: "die besuchten Höhlen" — the cave joins the visited list (id = its cell, stable per seed)
    game.progress.visitCave(cave.cell[0] + ',' + cave.cell[1], { x: cave.cell[0], z: cave.cell[1], variant: cave.variant, step: cave.step, dunSeed: cave.dunSeed });
    const g = createDungeonGen({ seed: cave.dunSeed }); // this cave's own dungeon (C2)
    gen = g;
    dungeon.setGen(g);
    if (dunAnimals) dunAnimals.setGen(g); // the spawns follow the new dungeon
    transitioning = true;
    fade(1, () => {
      realm = 'dungeon';
      setSurfaceVisible(false);
      applyLook(true);
      realmWorld.target = dungeon; // FIRST: the walker's heightAt / clearance must read the dungeon
      const s = g.exitSpawn;
      walker.teleport(s.x * TILE_SIZE, s.z * TILE_SIZE, 0, -1); // faces the banner (north)
      const p = walker.position;
      dungeon.update(0.0001, p, follow.camera); // fill the window FIRST ...
      if (dunAnimals) dunAnimals.update(0.0001, p);
      precompile(); // ... so the dungeon's programs compile behind the black (no first-sight hitch)
      follow.snap(traveller);
      hint.innerHTML = HINT_DUNGEON;
      fade(0, () => { transitioning = false; });
    });
  }
  function leaveDungeon() {
    if (transitioning || realm !== 'dungeon' || !currentCave) return;
    const cave = currentCave;
    transitioning = true;
    fade(1, () => {
      realm = 'surface';
      realmWorld.target = world;
      const wx = cave.cell[0] * TILE_SIZE; const wz = cave.cell[1] * TILE_SIZE;
      walker.teleport(wx, wz + 1.6, 0, 1); // outside the mouth, facing away
      applyLook(false);
      setSurfaceVisible(true);
      follow.snap(traveller);
      hint.innerHTML = HINT_SAIL;
      fade(0, () => { transitioning = false; });
    });
  }

  // N: day / night, M: music on / off. BOARD / LEAVE: the sailing world uses E — "E = benutzen"
  // (owner 2026-12-13: E is the use key, board/leave is its first function, more will come); the
  // walk game keeps upstream keys (L) — Invariant 1. (keys only - no on-screen UI)
  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyN') daynight.toggle();
    else if (e.code === 'KeyV' && !game.modal()) views.next();
    else if (e.code === 'KeyM') music.toggle();
    else if (boat && e.code === (sailing ? 'KeyE' : 'KeyL')) toggleBoard();
  });

  // The tiles cast shadows through BatchedMeshes, everything else through plain meshes.
  // three uses ONE internal depth material for all shadow casters and re-derives its whole program-parameter
  // set whenever the object class flips (batched <-> plain) - twice per frame, ~6 kB of garbage each frame.
  // A second, identical depth material for the plain meshes removes the flip.
  const plainDepth = new THREE.MeshDepthMaterial();
  scene.traverse((o) => { if (o.isMesh && !o.isBatchedMesh && !o.isInstancedMesh && o.castShadow && !o.customDepthMaterial) o.customDepthMaterial = plainDepth; });

  // ---- one simulation tick (order is part of the contract) ------------------------------------
  const idle = { x: 0, z: 0 };
  const _right = new THREE.Vector3();

  function update(dt) {
    state.time = loop.time;
    state.frame = loop.frame;
    const input = mode === 'sailing' ? helm.getInput() : (controls.getInput(dt) || idle);
    traveller.update(dt, game.modal() ? idle : input); // No walking (or steering) while the atlas page is open.
    const p = traveller.position;
    const t = state.traveller;
    t.x = p.x; t.y = p.y; t.z = p.z;
    t.dirX = traveller.moveDir.x; t.dirZ = traveller.moveDir.z; t.speed = traveller.speed;
    _right.setFromMatrixColumn(follow.camera.matrixWorld, 0);
    const rl = hypot2(_right.x, _right.z) || 1;
    state.listener.x = p.x; state.listener.z = p.z;
    state.listener.rightX = _right.x / rl; state.listener.rightZ = _right.z / rl;
    // faltwerk (WP DUN): the realm owns the world stream and the life layers — the surface freezes
    // (tiles, boat, waves, life, animals, chart) while the walker is below.
    if (realm === 'surface') {
      world.update(dt, p, traveller.moveDir);
      if (waves) waves.update(dt);
      daynight.update(dt);
      if (life) life.update(dt, p, follow.camera);
      if (animals) animals.update(dt);
      game.update(dt);
    } else if (dungeon) {
      dungeon.update(dt, p, follow.camera);
      if (dunAnimals) dunAnimals.update(dt, p); // the small lives of the rooms
      // WP-2026-12-13: explore tracking below — into THIS cave's dungeon store (the surface chart stays clean)
      if (currentCave && game.updateDungeon) game.updateDungeon(dt, currentCave.cell[0] + ',' + currentCave.cell[1]);
    }
    // the cave mouth (surface) / the banner (dungeon) — on foot, never mid-transition
    if (gen && !transitioning && !game.modal()) {
      if (realm === 'surface' && mode === 'walking') {
        const nc = nearestCave(p);
        if (nc && nc.d < CONFIG.dungeon.caveTriggerRadius) enterDungeon(nc.cave);
        else if (nc && nc.d < CONFIG.dungeon.caveHintRadius && hint.innerHTML !== HINT_CAVE) hint.innerHTML = HINT_CAVE;
      } else if (realm === 'dungeon') {
        const tr = gen.exitTrigger;
        if (Math.hypot(p.x - tr.x * TILE_SIZE, p.z - tr.z * TILE_SIZE) < CONFIG.dungeon.exitTriggerRadius) leaveDungeon();
      }
    }
    views.update(dt);
    follow.update(dt, traveller);
    lights.update(dt, traveller, follow.camera);
    // faltwerk (WP DUN): below, the hand-lantern is his light source (owner 2026-12-12) — a proper
    // warm pool around him. lights.update() just reset it to the surface values, so we re-boost it here.
    if (realm === 'dungeon') {
      lights.lantern.intensity = CONFIG.dungeon.lanternIntensity;
      lights.lantern.distance = CONFIG.dungeon.lanternDistance;
    }
    materials.update(dt);
  }

  function render(dt) {
    governor.frame(performance.now()); // faltwerk: frame-time sampling for the quality ladder
    post.setFocus(follow.focusPoint);
    post.render(dt);
    game.atlasmap.render(); // Drawn over the finished frame; no-op while closed.
    if (game.dungeonmap) game.dungeonmap.render(); // WP-2026-12-13: the dungeon page (no-op while closed)
    if (game.inventory) game.inventory.render(); // WP-2026-12-13: I = Invantar (no-op while closed)
  }

  const loop = createLoop({ update, render });

  // ---- resize -----------------------------------------------------------------------------------
  function resize() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    setRendererSize(w, h);
    follow.setAspect(w / h);
    post.setSize(w, h);
    bus.emit('resize', { width: w, height: h, dpr: renderer.getPixelRatio() });
  }
  window.addEventListener('resize', resize);
  // faltwerk: steps the pixel density / quality preset down until the frames are smooth (D17)
  const precompile = () => renderer.compile(scene, follow.camera); // every material in the scene, drawn yet or not
  const governor = createGovernor({ rendererApi, lights, post, materials, resize, precompile, rung: boot0.rung, enabled: !fixedQuality });

  // ---- hint (the only on-screen text) -----------------------------------------------------------
  if (showHint) {
    if (sailing) hint.innerHTML = HINT_SAIL;
    hint.classList.add('on');
    bus.once('input:first', () => hint.classList.remove('on'));
  } else hint.remove();

  // Find a safe initial position without skipping the opening fold animation.
  function initialPosition() {
    const x = 0; const z = 0;
    if (sailing) { // faltwerk: the nearest spot where the whole hull floats (spiral out, any of 8 headings)
      for (let r = 0; r <= TILE_SIZE * 12; r += 0.25) {
        const n = Math.max(1, Math.round((r * Math.PI * 2) / 0.5));
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          const nx = x + Math.cos(a) * r; const nz = z + Math.sin(a) * r;
          for (let k = 0; k < 8; k++) { // start facing north (up the screen, toward the first island), then the rest
            const h = Math.PI + (k / 8) * Math.PI * 2;
            if (traveller.fits(nx, nz, h)) return [nx, nz, Math.sin(h), Math.cos(h)];
          }
        }
      }
      return [x, z];
    }
    if (world.isWalkable(x, z)) return [x, z];
    for (let r = 0.25; r <= TILE_SIZE * 3; r += 0.25) {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const nx = x + Math.cos(a) * r;
        const nz = z + Math.sin(a) * r;
        if (world.isWalkable(nx, nz)) return [nx, nz];
      }
    }
    return [x, z];
  }

  // ---- start ------------------------------------------------------------------------------------------
  if (animals) await animals.ready;
  resize();
  const [x, z, hx, hz] = initialPosition();
  traveller.teleport(x, z, hx, hz);
  controls.clearTarget();
  update(0);
  follow.snap(traveller);
  _right.setFromMatrixColumn(follow.camera.matrixWorld, 0);
  const rl = hypot2(_right.x, _right.z) || 1;
  state.listener.rightX = _right.x / rl; state.listener.rightZ = _right.z / rl;
  if (world.faceCamera) world.faceCamera();
  if (life) life.update(0, traveller.position, follow.camera);
  lights.update(0, traveller, follow.camera);
  precompile(); // faltwerk: wake, waves, lighthouses ... compile now, behind the loading page, not on first sight
  render(0);
  loop.start();
  // faltwerk: the loading page stays up while the governor settles (hidden frames, recompiles out of sight), then fades
  bootUI('stage', 'calibrate');
  const calib = (boot0.saved ? CONFIG.sea.perf.calibrateRepeatS : CONFIG.sea.perf.calibrateFirstS) * 1000;
  const t0 = performance.now();
  const waitCalib = () => {
    const t = performance.now() - t0;
    if ((governor.settled && t > 400) || t > calib) bootUI('done', { rung: governor.rung, quality: governor.quality });
    else setTimeout(waitCalib, 100);
  };
  waitCalib();
  if (import.meta.env.DEV) window.__faltwerk = { traveller, walker, boat, controls, get mode() { return mode; }, toggleBoard, world, helm, follow, game, state, CONFIG, waves, governor, renderer };
}

boot().catch((err) => {
  console.error('[atlas] boot failed', err);
  bootUI('fail', err);
  throw err;
});
