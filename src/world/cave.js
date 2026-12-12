// faltwerk (WP-2026-12-12-FEAT-DUN, P2): the cave mouth — the door between the surface and the dungeon.
//
// A paper arch (the dungeon sheet's wall_arch card) over a dark pool, standing on ONE island tile.
// Registered exactly the way the sea tile is (registerSeaModel): it joins the frozen MODELS table and
// the assets' prototype map — a meadow clone keeps the printed base plane (the page under the tile),
// so world.js streams / batches / tints it like any other tile: same engine, same way. The sea
// generator places it at a deterministic land spot near the first island; walking into the dark pool
// triggers the descent (main.js realm switch). The cave and the dungeon share ONE art source.
import * as THREE from 'three';
import { MODELS } from '../core/models.js';
import { TILE_SIZE } from '../core/config.js';

export const CAVE_MODEL = 'cave_entrance';
const TILE = TILE_SIZE;

/**
 * A standable land spot near the first island (deterministic ring search on the generator's land field).
 * islandX / islandZ are world units; the result is [cx, cz] cell coordinates.
 */
export function findCaveCell({ isLandCell, islandX, islandZ }) {
  const ix = Math.round(islandX / TILE);
  const iz = Math.round(islandZ / TILE);
  for (let r = 1; r <= 8; r++) {
    const n = Math.max(8, r * 12);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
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
 * Register the cave tile. Call once, after the dungeon atlas (tex + atlas json) is loaded — the arch
 * and the side cards are cut from the SAME dungeon sheet as the dungeon realm (one art source).
 */
export function registerCaveModel(assets, tex, atlas) {
  if (!MODELS[CAVE_MODEL]) {
    MODELS[CAVE_MODEL] = { sockets: { n: 'grass', e: 'grass', s: 'grass', w: 'grass' }, tags: ['open', 'landmark', 'cave'] };
  }
  if (!assets || !tex || !atlas || assets.modelIds.includes(CAVE_MODEL)) return;

  const W = atlas.size[0]; const H = atlas.size[1];
  /** A plane whose UVs are baked to an atlas rect (the surface pipeline has no per-instance rects). */
  function rectPlane(w, hgt, r) {
    const g = new THREE.PlaneGeometry(w, hgt);
    const uv = g.getAttribute('uv');
    const u0 = r.x / W; const vTop = 1 - r.y / H; const vBot = 1 - (r.y + r.h) / H;
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i); const v = uv.getY(i);
      uv.setXY(i, u0 + u * ((r.x + r.w) / W - u0), vBot + v * (vTop - vBot));
    }
    uv.needsUpdate = true;
    return g;
  }

  // the sea pattern: a meadow clone KEEPS the printed base plane (the page the tile stands on)
  const meadow = assets.getTilePrototype('meadow');
  const proto = meadow.clone(true);
  for (const c of [...proto.children]) if (c.name !== 'base') proto.remove(c);
  proto.name = CAVE_MODEL;
  proto.userData = { ...proto.userData, model: CAVE_MODEL };

  const cardMat = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide });

  // the arch stands on the north edge of the tile, facing south (toward the island approach / the camera)
  const arch = new THREE.Mesh(rectPlane(2, 3, atlas.walls.wall_arch), cardMat);
  arch.position.set(0, 0, -0.6);
  arch.name = 'cave_arch';
  proto.add(arch);
  // side cards on either shoulder (the sheet's side wall) for a little depth
  const sideR = atlas.walls.wall_side_a || atlas.walls.wall_side_b;
  const sideL = new THREE.Mesh(rectPlane((sideR.w / 128) * TILE, (sideR.h / 128) * TILE, sideR), cardMat);
  sideL.position.set(-0.9, 0, -0.1); sideL.rotation.y = Math.PI / 2; sideL.name = 'cave_side_w';
  const sideRt = new THREE.Mesh(rectPlane((sideR.w / 128) * TILE, (sideR.h / 128) * TILE, sideR), cardMat);
  sideRt.position.set(0.9, 0, -0.1); sideRt.rotation.y = -Math.PI / 2; sideRt.name = 'cave_side_e';
  proto.add(sideL, sideRt);
  // the dark mouth: a flat pool the walker walks into (the trigger zone)
  const mouth = new THREE.Mesh(
    new THREE.PlaneGeometry(1.6, 2.0).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#100c18' }),
  );
  mouth.position.set(0, 0.02, 0.05);
  mouth.name = 'cave_mouth';
  proto.add(mouth);

  proto.updateMatrixWorld(true);
  const get = assets.getTilePrototype.bind(assets);
  assets.getTilePrototype = (id) => (id === CAVE_MODEL ? proto : get(id));
  assets.modelIds.push(CAVE_MODEL);
}
