// OWNER: world agent (WP-2026-12-13-ARCH-WORLD). The CAVE field — where caves are, how many, and what
// the entrance looks like. This is the SURFACE side (the door). The realm BELOW (rooms, corridors,
// palettes, creatures, the exit room, the look) stays in config/dungeon.js.
//
// A cave is a property of a WHOLE land mass (island): each mass rolls one cave, the probability falling
// as the mass grows (owner 2026-12-13: "5-10 % pro landmasse/insel … bei größer landmasse unter 5 %").
// Each cave rolls its own entrance SIZE (a step) and its own DUNGEON seed (a distinct dungeon below).
// Deterministic: everything derives from (seed, land mass) — order-independent, the streaming invariant.
export const caves = {
  enabled: true,

  // ---- per-mass probability (the owner's band model) ----------------------------------------------------
  /** Small island: chance the mass rolls a cave. */
  chanceSmall: 0.10,
  /** A mass with at most this many land cells is "small". */
  smallMaxCells: 200,
  /** Medium island: chance the mass rolls a cave. */
  chanceMedium: 0.07,
  /** A mass with at most this many land cells is "medium" (else "large"). */
  mediumMaxCells: 2000,
  /** Large landmass: chance the mass rolls a cave (under 5 %). */
  chanceLarge: 0.04,
  /** Flood-fill cap: a mass this big is "large"; a true continent stops growing here. */
  maxMassCells: 20000,

  // ---- the entrance (rolled per cave) -------------------------------------------------------------------
  /** 'auto' (roll per cave) | 'stone' | 'mine' — force one entrance type for the whole world. */
  variant: 'auto',
  /** Chance a cave rolls the RARE mine shaft (owner: 10–20 %, not always / not everywhere). */
  mineChance: 0.15,
  /** World units per art pixel of the cave sheet (the base entrance size; 1056 px ≈ 3.3 u wide). */
  pxUnit: 1 / 320,
  /** Entrance SIZE steps (C1): multipliers on pxUnit, small / base / large. Each cave rolls one. */
  scaleSteps: [0.85, 1.0, 1.2],

  // ---- the natural setting around the entrance (per mass) ------------------------------------------------
  /** Cells (Chebyshev) around the cave that get natural dressing (rocks / hills / forest / grove). */
  dressRadius: 2,
  /** Weight boost for the dressing tiles within dressRadius (a varied setting, not a wall). */
  dressBoost: 6,
};
