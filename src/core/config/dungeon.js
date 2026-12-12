// OWNER: dungeon agent (WP-2026-12-12-FEAT-DUN). Tunables for src/world/dungeng.js.
// The dungeon is an endless, seeded realm generated like the surface: a coarse block lattice of
// rooms joined by a guaranteed-connected corridor network (see the header of src/world/dungeng.js).
// Palette indices are 1-based into the arrays below; 0 = none. The orders match the palettes of
// public/maps/dungeon_demo.json and the sections of public/textures/art/dungeon.json.
export const dungeon = {
  enabled: true,

  /** Block edge in cells: the lattice of room blocks. 10 keeps rooms apart (floor ≈ 55-60%, the demo-map density). */
  block: 10,
  /** Room centre jitter (±cells) around the block centre. */
  roomJitter: 1,
  /** Room radius range (cells, inclusive) — chambers of 5×5 … 9×9. */
  roomRadiusMin: 2,
  roomRadiusMax: 4,
  /** Corridor strip width in cells (2 = a comfortable passage). */
  corridorWidth: 2,
  /** Chance of an EXTRA corridor per block pair (E or S). The parent corridors are always there. */
  extraCorridor: 0.7,
  /** Of the blocks that may point their parent corridor either way, this share point WEST (else NORTH). */
  parentBias: 0.5,

  // ---- palettes (1-based indices in the cells; order == the demo-map palettes) -------------------
  floorPalette: ['floor_flag_a', 'floor_flag_b', 'floor_cobble', 'floor_cracked', 'floor_mossy', 'floor_brick', 'floor_dirt'],
  wallPalette: ['wall_front_a', 'wall_front_b', 'wall_front_c', 'wall_front_d', 'wall_front_banner',
    'wall_side_a', 'wall_side_b', 'wall_corner', 'wall_arch', 'wall_door'],
  /** Weighted pool of front-wall variants (make_map: [1,1,1,2,3,4]). */
  frontPool: [1, 1, 1, 2, 3, 4],
  sidePool: [6, 6, 7], // (make_map: [6,6,7])
  bannerChance: 0.08,
  /** A corridor-only floor cell sometimes carries a gateway card (still walkable). */
  archChance: 0.08,
  doorChance: 0.05,

  // ---- props on front-wall cells (make_map: torches + lamps, mostly lit) --------------------------
  torchChance: 0.10,
  lampChance: 0.04,
  torchLit: 0.75,
  lampLit: 0.80,

  // ---- look (tuned with the owner, 2026-12-12 first preview check) --------------------------------
  // "sehr dunkel" + "seine lampe die er in der hand hat an" -> brighter ambient, and the traveller's
  // hand-lantern stays ON below as his light source, a bit stronger than on the surface.
  ambientSky: '#8d85bd',
  ambientGround: '#1a1526',
  ambientIntensity: 0.85,
  fogColor: '#181325',
  fogNear: 18,
  fogFar: 40,
  lanternIntensity: 2.2, // the hand-lantern in the dungeon (surface: CONFIG.render.lantern 1.1)
  lanternDistance: 9, // the warm pool around him (surface: 6.5)
  torchLight: 3.0, // torch/lamp PointLight base multiplier (x the atlas intensity)

  // ---- creatures on floor cells (owner: ambient, no combat) --------------------------------------
  spawnChance: 0.14, // owner 2026-12-12: "es läuft noch nicht wirklich was rum" -> more life in the rooms
  species: [['rat', 0.25], ['mouse', 0.20], ['bat', 0.15], ['snake', 0.15], ['spider', 0.12], ['skeleton', 0.13]],
  /** Per-species pose pool (all exist in the dungeon atlas; the renderer animates them). */
  poses: {
    rat: ['walk_a', 'walk_b', 'idle'],
    mouse: ['walk_a', 'walk_b', 'idle'],
    bat: ['fly_a', 'fly_b', 'hang'],
    snake: ['slither_a', 'slither_b', 'coil'],
    spider: ['walk_a', 'walk_b', 'idle'],
    skeleton: ['walk_a', 'walk_b', 'idle'],
  },

  // ---- the EXIT room: the origin block, the only way back to the surface --------------------------
  // Block (0,0) is a fixed chamber; the banner + two lit torches mark it, the trigger cell activates
  // the return to the cave. The mouth cells are always non-floor (wall cards stand there).
  exitRoom: {
    block: [0, 0],
    center: [4, 4],
    radius: 3, // cells [1,7] x [1,7]
    triggerCell: [4, 3],
    spawnCell: [4, 5], // where the walker appears when entering the cave (faces the banner)
    bannerCell: [4, 0],
    torchCells: [[3, 0], [5, 0]],
  },

  // ---- streaming window of the dungeon realm (cells, around the walker) ---------------------------
  revealCells: 10,
  despawnCells: 16,

  // ---- cave / exit triggers (world units) ----------------------------------------------------------------
  caveTriggerRadius: 1.1, // the walker steps into the dark pool → descent
  caveHintRadius: 3.0, // the hint lights up
  exitTriggerRadius: 1.2, // the banner cell → back to the cave

  // ---- the cave entrance (owner 2026-12-12: the two new stylised variants) ---------------------------------
  /** 'auto' (deterministic per seed) | 'stone' | 'mine' — which entrance the world gets. */
  caveVariant: 'auto',
  /** Chance the world rolls the RARE mine shaft (owner 2026-12-12: 10–20 %, not always / not everywhere).
      The stone portal is the common entrance. */
  caveMineChance: 0.15,
  /** World units per art pixel of the cave sheet (1056 px card ≈ 3.3 u wide, ≈ 1.65 tiles). */
  cavePxUnit: 1 / 320,
  /** Cells (Chebyshev) around the cave that get natural dressing (rocks / hills / forest / grove). */
  caveDressRadius: 2,
  /** Weight boost for the dressing tiles within caveDressRadius (a varied, natural setting, not a wall). */
  caveDressBoost: 6,
};
