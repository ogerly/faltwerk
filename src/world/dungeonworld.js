// faltwerk (WP-2026-12-12-FEAT-DUN, P2): the dungeon realm — the endless world below the cave.
//
// Streams a window of cells around the walker from the dungeon generator (world/dungeng.js, the same
// contract as the surface WFC) and draws it as instanced paper cards from the dungeon sheet — the
// life/animals.js idiom: ONE InstancedMesh of quads per class with per-instance UV rects (aRect),
// alpha-tested, one draw call each:
//   floors  flat quads on y = 0
//   walls   upright cards anchored at the SOUTH edge of their cell (the make_map convention), 3 u tall
//   props   torch / lamp cards mounted on the wall card (lit / off frames)
//   glows   additive billboards (glow_warm) at every lit prop — the warm pools of the reference render
// Lighting: a cool purple ambient + up to three point lights bound to the nearest lit torches/lamps
// (flicker at the atlas flickerHz) — the reference look is ambient-darkness + warm pools, so there are
// no shadow maps (the cards carry their own baked paper shadows).
// Walker contract mirrors the surface world: isWalkable / heightAt / clearance / surfaceAt.
import * as THREE from 'three';
import { CONFIG, TILE_SIZE } from '../core/config.js';

const TILE = TILE_SIZE; // 2 world units per cell (atlas tileWorld = 2)
const X_AXIS = new THREE.Vector3(1, 0, 0);
const CAPS = { floor: 500, wall: 300, prop: 80, glow: 80 };
const WALL_H = 3; // atlas wallHeightPx 192 / 128 * TILE

export function createDungeonWorld({ scene, gen: initialGen, quality = 'high' } = {}) {
  const C = CONFIG.dungeon;
  let gen = initialGen; // swappable per cave (WP-2026-12-13): the realm streams whatever dungeon the walker entered
  const group = new THREE.Group();
  group.name = 'dungeon';
  group.visible = false;
  scene.add(group);

  // ---- atlas (shared with the cave mouth) ------------------------------------------------------------------
  let tex = null;
  let atlas = null;
  let built = false;
  const ready = (async () => {
    try {
      const res = await fetch('./textures/art/dungeon.json');
      atlas = await res.json();
      tex = await new THREE.TextureLoader().loadAsync('./textures/art/dungeon.png');
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      build();
    } catch (e) {
      console.warn('[dungeon] atlas failed to load', e);
    }
  })();

  // ---- geometry / materials / pools --------------------------------------------------------------------------
  const classes = {};
  let amb = null;
  const lights = [];

  /** Unit quad centred on x, standing from y=0 to y=1, facing +Z — scaled per instance. */
  function quadGeo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    return g;
  }
  /** Per-instance UV rect (the animals.js aRect hook). */
  function aRectHook(mat) {
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aRect;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n\tvMapUv = aRect.xy + uv * aRect.zw;');
    };
    return mat;
  }
  function makeClass(name, mat) {
    const geo = quadGeo();
    const rect = new THREE.InstancedBufferAttribute(new Float32Array(CAPS[name] * 4), 4);
    rect.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aRect', rect);
    const mesh = new THREE.InstancedMesh(geo, mat, CAPS[name]);
    mesh.name = 'dungeon_' + name;
    mesh.count = 0;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    group.add(mesh);
    classes[name] = { mesh, rect, cap: CAPS[name] };
  }

  function build() {
    if (built) return;
    const cardMat = aRectHook(new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide }));
    cardMat.customProgramCacheKey = () => 'dungeon-card';
    const glowMat = aRectHook(new THREE.MeshBasicMaterial({
      map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
    }));
    glowMat.customProgramCacheKey = () => 'dungeon-glow';
    makeClass('floor', cardMat);
    makeClass('wall', cardMat);
    makeClass('prop', cardMat);
    makeClass('glow', glowMat);
    // the dungeon rig: a purple ambient (CONFIG.dungeon, tuned with the owner) + three torch point
    // lights (intensity / decay scaled like the surface lantern, CONFIG.render.lantern). The
    // traveller's HAND-LANTERN also stays on below (main.js) — his own pool of light.
    amb = new THREE.HemisphereLight(C.ambientSky, C.ambientGround, C.ambientIntensity);
    group.add(amb);
    for (let i = 0; i < 3; i++) {
      const L = new THREE.PointLight('#ffb25a', 0, 9, 0.9);
      L.userData.on = false;
      group.add(L);
      lights.push(L);
    }
    built = true;
  }

  // ---- window streaming ----------------------------------------------------------------------------------------
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _p = new THREE.Vector3();
  const _s = new THREE.Vector3();
  let lastCx = null;
  let lastCz = null;
  let nf = 0; let nw = 0; let np = 0; let ng = 0;
  const litProps = [];
  const glowPos = [];
  const glowScale = [];
  let t = 0;

  const floorNames = () => C.floorPalette;
  const wallNames = () => C.wallPalette;
  const uvs = (r) => {
    const W = atlas.size[0]; const H = atlas.size[1];
    return [r.x / W, 1 - (r.y + r.h) / H, r.w / W, r.h / H];
  };

  function rebuild(px, pz) {
    if (!built) return;
    const cx = Math.round(px / TILE);
    const cz = Math.round(pz / TILE);
    const R = C.revealCells;
    nf = 0; nw = 0; np = 0; ng = 0;
    litProps.length = 0;
    glowPos.length = 0;
    glowScale.length = 0;
    for (let z = cz - R; z <= cz + R; z++) {
      for (let x = cx - R; x <= cx + R; x++) {
        if (Math.max(Math.abs(x - cx), Math.abs(z - cz)) > R) continue;
        const c = gen.get(x, z);
        if (c.floor && nf < classes.floor.cap) {
          classes.floor.rect.array.set(uvs(atlas.floors[floorNames()[c.floor - 1]]), nf * 4);
          _p.set(x * TILE, 0.01, z * TILE);
          _q.setFromAxisAngle(X_AXIS, -Math.PI / 2);
          _s.set(TILE, TILE, 1);
          classes.floor.mesh.setMatrixAt(nf++, _m.compose(_p, _q, _s));
        }
        if (c.wall && nw < classes.wall.cap) {
          const r = atlas.walls[wallNames()[c.wall - 1]];
          classes.wall.rect.array.set(uvs(r), nw * 4);
          _p.set(x * TILE, 0, (z + 1) * TILE); // the card's feet stand at the cell's south edge (make_map)
          _q.identity();
          _s.set((r.w / 128) * TILE, (r.h / 128) * TILE, 1);
          classes.wall.mesh.setMatrixAt(nw++, _m.compose(_p, _q, _s));
        }
        if (c.prop && np < classes.prop.cap) {
          const L = atlas.lights[c.prop.type];
          const key = c.prop.lit ? L.lit[c.prop.frame] : L.off;
          const r = atlas.props[key];
          const wu = (r.w / 128) * TILE;
          const hu = (r.h / 128) * TILE;
          const wallX = x * TILE;
          const wallZ = (z + 1) * TILE;
          // both prop cards hang from their TOP edge (the sheet convention): top edge at the wall top
          const bottom = WALL_H - hu;
          classes.prop.rect.array.set(uvs(r), np * 4);
          _p.set(wallX, bottom, wallZ + 0.03);
          _q.identity();
          _s.set(wu, hu, 1);
          classes.prop.mesh.setMatrixAt(np++, _m.compose(_p, _q, _s));
          if (c.prop.lit) {
            // the flame (torch) or the bulb (lamp) carries the light
            const fy = bottom + (c.prop.type === 'torch' ? hu * 0.92 : hu * 0.4);
            litProps.push({ x: wallX, y: fy, z: wallZ + 0.05, type: c.prop.type });
          }
        }
      }
    }
    // warm pools (additive billboards) at every lit prop in the window
    for (let i = 0; i < litProps.length && i < classes.glow.cap; i++) {
      const lp = litProps[i];
      const L = atlas.lights[lp.type];
      classes.glow.rect.array.set(uvs(atlas.props[L.glow]), i * 4);
      glowPos.push(lp);
      glowScale.push(L.radius * 2.0); // the warm pool of light, ~2 cells in radius (the reference render)
      ng = i + 1;
    }
    classes.floor.mesh.count = nf;
    classes.wall.mesh.count = nw;
    classes.prop.mesh.count = np;
    classes.glow.mesh.count = ng;
    for (const k of ['floor', 'wall', 'prop', 'glow']) {
      classes[k].mesh.instanceMatrix.needsUpdate = true;
      classes[k].rect.needsUpdate = true;
    }
    // the torch point lights: the three nearest lit props (flicker in update())
    const byDist = litProps.slice().sort((a, b) =>
      (Math.abs(a.x - px) + Math.abs(a.z - pz)) - (Math.abs(b.x - px) + Math.abs(b.z - pz)));
    for (let i = 0; i < lights.length; i++) {
      const L = lights[i];
      const lp = byDist[i];
      if (lp) {
        const spec = atlas.lights[lp.type];
        L.position.set(lp.x, lp.y, lp.z);
        L.color.set(spec.color);
        L.distance = spec.radius * 1.7 + 3;
        L.userData.base = C.torchLight * spec.intensity;
        L.userData.flickHz = spec.flickerHz;
        L.userData.phase = ((lp.x * 7 + lp.z * 13) * 0.7) % 6.28;
        L.userData.on = true;
      } else {
        L.userData.on = false;
        L.intensity = 0;
      }
    }
  }

  // ---- per frame: window moves + glow billboards + flicker ------------------------------------------------------
  function update(dt, p, camera) {
    if (!built) return;
    t += dt;
    const cx = Math.round(p.x / TILE);
    const cz = Math.round(p.z / TILE);
    if (cx !== lastCx || cz !== lastCz) {
      lastCx = cx;
      lastCz = cz;
      rebuild(p.x, p.z);
    }
    if (camera && ng > 0) {
      _q.setFromRotationMatrix(camera.matrixWorld);
      for (let i = 0; i < ng; i++) {
        const lp = glowPos[i];
        _p.set(lp.x, lp.y, lp.z);
        const s = glowScale[i];
        _s.set(s, s, 1);
        classes.glow.mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
      }
      classes.glow.mesh.instanceMatrix.needsUpdate = true;
    }
    for (const L of lights) {
      if (!L.userData.on) continue;
      L.intensity = L.userData.base * (0.82 + 0.18 * Math.sin(6.283 * L.userData.flickHz * 0.25 * t + L.userData.phase));
    }
  }

  // ---- walker contract (mirrors the surface world) --------------------------------------------------------------
  /** Distance to the nearest non-floor cell (0 inside one) — the walker's clearance field. */
  function clearance(x, z) {
    const cx = Math.round(x / TILE);
    const cz = Math.round(z / TILE);
    let best = 4;
    for (let bz = cz - 1; bz <= cz + 1; bz++) {
      for (let bx = cx - 1; bx <= cx + 1; bx++) {
        if (gen.isFloor(bx, bz)) continue;
        const nx = Math.max(bx * TILE - 1, Math.min(x, bx * TILE + 1));
        const nz = Math.max(bz * TILE - 1, Math.min(z, bz * TILE + 1));
        const d = Math.sqrt((x - nx) * (x - nx) + (z - nz) * (z - nz));
        if (d < best) best = d;
      }
    }
    return best;
  }

  /** Bind a (different) dungeon generator — used when the walker enters a different cave (C2). */
  function setGen(g) { gen = g; lastCx = null; lastCz = null; } // reset the window so it rebuilds

  return {
    group,
    ready,
    setGen,
    get loaded() { return built; },
    get atlas() { return atlas; },
    get tex() { return tex; },
    update,
    isWalkable(x, z) { return gen.isFloor(Math.round(x / TILE), Math.round(z / TILE)); },
    heightAt() { return 0; },
    clearance,
    surfaceAt() { return 'path'; }, // the audio step surfaces are grass/path/bridge/water — cobble reads as path
    faceCamera() {},
    stats() { return { floors: nf, walls: nw, props: np, glows: ng, lit: litProps.length }; },
    dispose() {
      scene.remove(group);
      for (const k of Object.keys(classes)) {
        classes[k].mesh.geometry.dispose();
        classes[k].mesh.dispose();
      }
      for (const L of lights) L.dispose();
      if (amb) amb.dispose();
      if (tex) tex.dispose();
    },
  };
}
