# Crawler: The Buried Dungeon

A reconstructed, mobile-first browser RPG prototype based on the supplied visual reference and game blueprint. This is a new foundation because the original v0.1/v0.2 source code was not supplied.

## Run locally
Open `index.html` in a modern browser, or serve this directory over HTTP for service-worker/PWA testing.

## Current prototype features
- Responsive dark-fantasy interface with desktop navigation and iPhone bottom navigation.
- Character sheet, stats, equipment slots, inventory, skills, crafting, quests, party placeholder, and save settings.
- Grid dungeon with fog of war, adjacent tile movement, directional controls, enemy/treasure/safe-room markers.
- Basic encounters, XP/leveling, gold, loot, resting, simple crafting, local persistence, save export/import.
- PWA manifest and service worker cache.

## Known limitations
- This is a reconstructed prototype, not recovered original Crawler v0.2 code.
- Only the three class identities named in the blueprint (Soldier, Engineer, Medic) are known. The other three original classes and their exact mechanics are intentionally not invented or represented.
- Combat is currently a lightweight map encounter resolution, not the full dedicated phased combat system.
- Party recruitment, expeditions, production chains, full 15-floor campaign, and offline simulation remain future work.
- Gameplay has received a source-level smoke check only; it has not undergone full iPhone Safari gameplay testing.

## Save data
Local save key: `crawler-buried-dungeon-save-v1`. Export a JSON backup before testing reset/import behavior.

