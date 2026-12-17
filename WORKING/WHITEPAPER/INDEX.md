# WHITEPAPER — table of contents

Stable architecture and system truth. Written once, updated on structural decisions only —
never moved. Author-free by convention (truth-in-time; who wrote it lives in the workpapers).

| ID | Whitepaper | One line |
|---|---|---|
| WH-001 | [Faltwerk overview](WH-001-ARCH-faltwerk-overview.md) | What the project is, stack, layout, how to run, invariants |
| WH-002 | [The boat and the sailing](WH-002-ARCH-boat-and-sailing.md) | Boat construction, shore-safe collision, sailing maths, helm, tunables |
| WH-003 | [The sea world](WH-003-ARCH-sea-world.md) | Island field as single source of truth, printed sea, paper-theatre waves, game pieces |
| WH-004 | [Performance and the loading page](WH-004-ARCH-performance-and-loading.md) | Quality governor, shader trims, honest boot, publishing, known debts |
| WH-005 | [The dungeon realm](WH-005-ARCH-dungeon-realm.md) | The second endless realm: cave entrance, endless generator, paper cards, light, creatures, realm switch (D25) |
| WH-006 | [Controls: keys, handling, functions](WH-006-CONTROLS-keys-and-handling.md) | The stable key reference: Tab = the chart (always), E = use (board/leave), I = Invantar (planned), run/stroll, the walk game's upstream keys, URL params, where the key lists live |
| WH-007 | [The tile GLB pipeline](WH-007-ASSETS-tile-glb-pipeline.md) | How tiles.glb works: naming + hinge-extras conventions, the loader's adoption, the villa round trip (add a tile), Blender/MCP-for-Blender editing, the 128-bit solver domain, the planned cave-entrance tile |

## Conventions

- Naming: `WH-{NNN}-{TOPIC}-{description}.md` (TOPIC tags: see `topic_registry` in `.agent.json`).
- Knowledge chain: **WP → WH → LTM — never skip** (workpaper decides, whitepaper stabilizes,
  memory ingests).
- Secrets never land here (`.env` or external secret manager only).
