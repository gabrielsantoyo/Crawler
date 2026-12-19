# Crawler: The Buried Dungeon — prototype 0.1.0

Mobile-first, offline-capable browser RPG prototype built around the agreed Crawler campaign blueprint.

## Run locally

This is a static ES-module app. It must be served over HTTP(S), not opened as a `file://` URL.

```bash
npm install
npm run dev
```

Or host the folder contents on any HTTPS static host. Open `index.html` in Safari and use **Share → Add to Home Screen**.

## Included in this prototype

- A 25×25 playable dungeon grid representing a small viewport of the larger conceptual 10,000×10,000 floor scale.
- Hand-authored landmark rooms connected by generated corridor branches.
- Fog-of-war discovery and persistent map knowledge.
- A starter safe room, party roster, party-size expedition assignment, and automatic travel simulation.
- Exploration, scavenging, mining, raw-water collection, hunting, and route securing actions.
- Permanent secured tiles with lantern/alarm flavor and safer route status.
- Basic resource processing: purify water, salvage scrap, cook meat.
- Local save persistence and up to 8 hours of capped offline expedition simulation.
- Responsive iPhone-first layout and PWA service worker.

## Prototype limitations / next implementation milestones

This is a systems prototype, not the finished game. The following are not implemented yet: true multi-safe-room fast-travel network, robust pathfinding around doors/locks, detailed combat encounters, enemy spawn population simulation, room-specific interactions, inventory capacity and container equipment, food/potion consumption policies, facility upgrades, procedural seed variation, save import/export, and full 15-floor content. The current combat/encounter and resource values are placeholders for balancing.

## Project structure

- `src/world.js` — grid, room landmarks, corridor links, map discovery and pathfinding.
- `src/engine.js` — save data, expedition simulation, gathering, processing and offline catch-up.
- `src/main.js` — UI rendering and interaction wiring.
- `src/style.css` — responsive visual system.
- `docs/GAME_BLUEPRINT.md` — current design decisions and implementation roadmap.

Saves are stored in browser localStorage under `crawler-save-v1`. Clearing Safari website data will remove the local save. Add import/export backup before treating this prototype as a long-term save.
