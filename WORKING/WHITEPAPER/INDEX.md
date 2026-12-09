# WHITEPAPER — table of contents

Stable architecture and system truth. Written once, updated on structural decisions only —
never moved. Author-free by convention (truth-in-time; who wrote it lives in the workpapers).

| ID | Whitepaper | One line |
|---|---|---|
| WH-001 | [Paperboat overview](WH-001-ARCH-paperboat-overview.md) | What the project is, stack, layout, how to run, invariants |
| WH-002 | [The boat and the sailing](WH-002-ARCH-boat-and-sailing.md) | Boat construction, shore-safe collision, sailing maths, helm, tunables |
| WH-003 | [The sea world](WH-003-ARCH-sea-world.md) | Island field as single source of truth, printed sea, paper-theatre waves, game pieces |
| WH-004 | [Performance and the loading page](WH-004-ARCH-performance-and-loading.md) | Quality governor, shader trims, honest boot, publishing, known debts |

## Conventions

- Naming: `WH-{NNN}-{TOPIC}-{description}.md` (TOPIC tags: see `topic_registry` in `.agent.json`).
- Knowledge chain: **WP → WH → LTM — never skip** (workpaper decides, whitepaper stabilizes,
  memory ingests).
- Secrets never land here (`.env` or external secret manager only).
