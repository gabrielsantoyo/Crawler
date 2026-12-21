# Crawler: The Buried Dungeon

A single-crawler idle RPG for modern browsers. Open `index.html` to play. For the installable app shell, serve the folder over localhost or HTTPS.

## Dashboard

The Character screen uses a bronze-framed dark fantasy layout with a portrait, equipment and backpack tiles, an interactive room map, current activity controls and recent events. Select a map marker and press Fight to start that encounter. On smaller screens, the Hero, Map, Activity and Events buttons switch dashboard panels without page scrolling.

The portrait and several item textures are cropped from the supplied visual reference. The map and frame ornaments are drawn by the project. Artwork is stored in `assets/`.

## Getting started

New games begin paused. Choose a room and press **Fight**, or choose a recipe under **Skills** and press **Train**. Returning games resume their saved activity. **Pause** stops it from any tab.

The Dungeon screen shows HP, MP and separate attack countdowns. Combat styles determine which combat skills receive XP. Select food in Inventory for automatic healing.

## Spellbook

Open Spells during combat to cast Empower for a bonus on the next successful hit, Arcane Ward for 12 combat seconds of increased Defence, Mend to restore HP, or Ember Spark for a smaller next-hit bonus. Empower and Spark do not stack. Mana regenerates at 0.75 MP per second in combat and 0.5 outside combat. Effects pause outside combat and clear on death.

Each spell can be enabled for automatic casting. At most one casts per combat action, in the order Mend, Ward, Empower, Spark. Mend triggers at 55% HP or less. Earlier saves with Ember Strike enabled migrate to automatic Ember Spark.

## Campaign

Five floors each contain three regular rooms, a floor boss and a mini-boss. Defeats in any combination of a floor's rooms count toward its boss challenge. Defeat the boss to unlock the next floor. Live viewers rise during combat and fall during other activities. Viewer milestones award mini-boss challenges. Challenges are spent when entered, including if the player leaves early.

The eight skills are Attack, Strength, Defence, Hitpoints, Mining, Fishing, Cooking and Smithing. Gathering and production run one action at a time. Production stops when materials or backpack space run out. Equipment is available from drops, the shop and Smithing. Food and materials can also be bought with gold.

## Inventory and economy

Inventory and storage use square item grids. Select an item for actions, or hover or focus it to see its description and stats. The equipment screen places slots around a character outline, with type silhouettes for empty slots. Select an empty slot to filter compatible backpack items. Ten ring slots appear beneath the character.

## Quests

Progress includes nine achievements with one-time gold rewards, a journal that reveals each floor's background, and a player guide. Settings lets you toggle item tooltips and interface motion. These preferences are saved with the game. Workshop achievement progress for older saves starts with the actions recorded by the previous quest update.

The Quests tab tracks starter objectives and floor challenges. Select completed quests to claim their gold rewards. Gathering and crafting counts for older saves begin tracking when this update is opened.

The backpack holds 18 slots and storage starts at 24. Resources stack up to 9,999 per slot. Equipment occupies one slot per piece. Transfers are manual, and excess drops are discarded when the backpack is full. The Inventory detail screen supports equipping, storage transfers, selling, food selection and recharging enchanted items. Ten ring slots are available. Standard gear has no durability.

The separate Shop tab contains general supplies, equipment and three sponsors with randomized, limited offers. Refreshing a sponsor costs 25 gold. Permanent upgrades include healing thresholds, health, gathering and production speed, storage, resale value and charging costs.

## Offline progress and saves

Progress autosaves locally. On return, the selected activity advances for up to 24 hours using the same event-based simulation as active play. The Recap tab reports rewards, losses, levels and unlocks. Closed-tab progress stops if a production activity runs out of inputs or space.

Progress > Saves supports JSON export, import and reset. Previous idle prototype saves migrate locally on opening this build. Their current encounter restarts during migration. The older map prototype remains in `legacy.html` with its separate save.

## Design choices

Balance values are provisional. The data and recipes live in `js/data.js`, while the simulation is in `js/simulation.js`. Boss thresholds, viewer rates, inventory limits and offline rules can be tuned there. Inventory overflow currently discards drops, storage transfers are manual, and a crawler without food fights until death. Death causes a five-second respawn and a 10% chance of losing one equipped item.

## Tests

With Node.js installed, run `node --test tests/*.test.js` from this folder. Tests cover campaign progression, skills, equipment, storage, shops, death, offline simulation, migration and simulated interface navigation.
