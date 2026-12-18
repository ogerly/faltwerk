// OWNER: kraken agent (WP-2026-12-17-FEAT-KRAKEN). The KRAKEN field — where the fold-up water tiles
// are. All tunables here (no code changes needed to tune rarity / spread / clearance).
//
// The kraken (kraken_wasser) is the first WATER tile: it replaces the plain 'sea' tile at rare
// open-water cells the boat sails past. Placement is a pure function of the seed: the sea is divided
// into coarse grid BLOCKS; each block rolls once and, on a hit, places its kraken on the block's
// open-water cell with the smallest hash (deterministic argmin — order-independent, the streaming
// invariant). "Open water" = no land within clearRadius (Chebyshev), so the boat always has room to
// sail around it. No Math.random / Date — everything from hash2 like cavefield.js.
export const kraken = {
  enabled: true,

  /** Grid block size (cells): one roll per block decides whether the block holds a kraken. */
  blockSize: 24,
  /** Chance a block rolls a kraken — ~1 per 3-4 blocks of sailing (owner taste, tune live). */
  chance: 0.35,
  /** Open-water radius (cells, Chebyshev): no land within this distance of the kraken cell. */
  clearRadius: 2,
};
