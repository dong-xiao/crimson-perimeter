# Crimson Perimeter — Five Fronts

**An original real-time base-building strategy game for the browser.** Build a base, run its economy and power grid, unlock advanced weapons and superweapons, and break the Crimson Directorate across five iconic fronts. Keyboard + mouse and full touch controls. No installs, no accounts, no network calls, no dependencies.

**Play now:** https://dong-xiao.github.io/crimson-perimeter/  
**The Arcade:** https://dong-xiao.github.io/

![Field Command — five fronts](screenshots/hero.png)

![Red Square assault on desktop](screenshots/gameplay.png)

![Orbital Lance strike](screenshots/superweapon.png)

![Crimson Perimeter on an iPad-sized touchscreen](screenshots/ipad.png)

> **Originality:** Crimson Perimeter is an original homage to the classic turn-of-the-millennium real-time-strategy era. Only the five most recognisable theatre settings are used as inspiration, and they are rebuilt as completely original missions with original factions, names, maps, units, buildings, superweapons, art, audio and code. No Command & Conquer / Red Alert 2 assets, maps, audio, code or trademarks are used, and this project is not affiliated with or endorsed by Electronic Arts. The factions are the **Meridian Alliance** (you) and the **Crimson Directorate** (opponent).

---

## The five fronts

Exactly five scenes are developed — no filler skirmish maps. Clear one front to unlock the next and set a best time.

| # | Front | Difficulty | Objective | What makes it different |
|---|-------|-----------|-----------|-------------------------|
| 01 | **Bay Dawn** — San Francisco Bay | ★☆☆☆☆ Opening | Destroy the Crimson forward HQ | First base has no War Factory; learn the economy, then face a small garrison and three light waves. Friendly reinforcements arrive at 1:10. |
| 02 | **Liberty Mall** — Washington, D.C. | ★★☆☆☆ Standard | Destroy the Crimson staging HQ | Open the National Mall as a battlefield; Incinerators join the garrison and four waves must be survived while taking the staging base. |
| 03 | **Tinseltown** — Hollywood Hills | ★★★☆☆ Hard | Destroy all **three Crimson Relay Towers** | The HQ is not the objective. Three relay towers sit inside a guarded studio district; late waves bring Incinerators and a Juggernaut. |
| 04 | **City of Light** — Paris, Seine | ★★★★☆ Brutal | Destroy the Crimson citadel HQ | A pre-built Tech Lab and Siege Mortar let you fight long-range early, but the base is ringed with Rocket Batteries, an Arc Pylon and a charging **Storm Array**. |
| 05 | **Red Square** — Moscow, Kremlin | ★★★★★ Legendary | Destroy the Crimson High Command | Snow, your own pre-built **Orbital Lance** and Arc Pylon, a reinforced HQ and a heavily guarded Storm Array. Race the storm — or drain its power. |

The five fronts were chosen as the most iconic Red Alert 2-era theatre settings — the bay and bridge, the National Mall, the Hollywood backlot, the Paris tower, and the Kremlin/Red Square — and each is an original mission layout built around its own landmark, map and challenge.

Lose your **Command Post** and the operation ends; destroy the enemy HQ (or all relays in Tinseltown) and the front is cleared. Enemy waves are scripted, but enemy power actually matters: knock out Power Plants and their turrets slow, the Storm Array stops charging, and if no Barracks or War Factory remains the waves stop. Player reinforcements arrive automatically during longer fights. Clearing a front unlocks the next and saves a best time. Progress, best times, speed and mute settings live in `localStorage`.

---

## The sophistication pass — what the command edition adds

The first version had the core loop. This edition adds the systems that make a classic RTS feel like a war machine:

- **Four-tab command deck:** Base, Defense, Infantry and Vehicles, with up to six items per tab. Dedicated Base and Defense tabs make room for high-tech structures without cramming a single sidebar.
- **Base management:** every building can be **repaired** (24 HP/s, costing 0.5 credit per HP as it heals) or **sold** for a 50% refund. The Command Post is protected from selling. Selecting a Barracks or War Factory swaps the command buttons to Repair/Sell and lets you set its own **rally point** by right-clicking or tapping ground. A flag marks the selected producer's rally.
- **Control groups:** Shift+1–9 assigns/adds selected units, Ctrl/Alt+1–9 replaces a group, and 1–9 recalls it. Build hotkeys moved to Q–Y in the active tab, so digits are dedicated to groups like a proper command game.
- **Tech tree expansion:** the **Lancer** beam tank, **Arc Pylon** chain-lightning defence and player **Orbital Lance** superweapon, plus a Tech Lab that finally unlocks a real advanced tier. The Crimson gets its own **Incinerator** flame infantry, **Juggernaut** heavy assault tank, **Arc Pylon** and **Storm Array**.
- **Power matters more:** low power not only slows production and defences, it **pauses superweapon charging**. Cutting the enemy grid is now a real counter to the Storm Array; losing your own plants can stall your Orbital Lance.
- **Superweapons:** the Orbital Lance charges in 75 seconds and is fired by pressing **G** or tapping the ready prompt then selecting any target. The enemy Storm Array charges in 95 seconds, warns you through the comms feed and the top-bar countdown, then delivers a lightning hammer to your Command Post area. Both have visible charge bars on the building and one-per-side limits.
- **Veterancy:** units earn XP for kills. Veterans (120 XP) deal +15% damage; Elites (360 XP) deal +30% and move 10% faster. Gold chevrons appear over ranked units, and enemy units rank up too.
- **Set-piece missions:** scripted friendly reinforcements, escalating enemy waves with new unit types, enemy superweapons in the last two fronts, and pre-built advanced toys in the final mission.
- **Field comms & soundtrack:** a radio-style comms feed reports construction, low power, base attacks, reinforcements, relay losses, superweapon milestones and storm strikes. A small original procedural soundtrack (bass pulse, snare, minor motif) runs from the first deployment; audio remains fully synthesized — no audio files.
- **Combat presentation:** layered explosions with flash, shockwave, smoke, debris and scorch decals; camera shake and screen flash; tracer and rocket smoke trails; beam, chain-lightning and superweapon strikes; building charge bars, repair markers and veterancy chevrons; animated snow and leaf weather.

---

## Speed control — set the tempo

Speed is a first-class control and **the current speed is always shown in the top bar**.

- Top-bar buttons: **½× · 1× · 1.5× · 2×**. The active button is highlighted.
- Keyboard: **−** (Minus / Numpad −) slows down; **=** (Equal / Numpad +) speeds up.
- **P** (or the Pause button) freezes the simulation completely. Speed buttons remain usable while paused.
- Speed scales the whole simulation — movement, weapons cooldowns, projectiles, harvesting, construction, production queues, **enemy wave timing and superweapon charge timers** — but never the interface, camera or dialogs.
- Recommended: **½×** to learn your opening, **1×** for a standard battle, **1.5×/2×** to move an army across the map or run a production push. Speed is remembered for your next session.

Measured: at 2×, 3.0 real seconds advanced 6.0 game seconds; at 0.5×, 3.0 real seconds advanced 1.5 game seconds.

---

## Controls

### Keyboard + mouse

| Action | Input |
|--------|-------|
| Pan camera | **Arrow keys**, move the mouse to a screen edge, **middle-mouse drag**, or click/drag the tactical map |
| Select one unit / building | Left-click (Shift adds units to the selection); click your building for details |
| Box-select units | Left-drag on open ground |
| Select all combat units | **F** (excludes harvesters) |
| Move / attack | Right-click ground / right-click an enemy unit or building |
| Attack-move | **A**, then left-click the destination or enemy area — units stop to clear enemies on the way |
| Stop / centre base | **S** / **C** |
| Construction tabs | **Tab** cycles Base → Defense → Infantry → Vehicles |
| Build item | **Q W E R T Y** build item 1–6 in the active tab |
| Place / cancel structure | Choose a structure, click a valid site; **Esc**, right-click or click the active item again cancels |
| Repair / sell building | **V** / **X** with one of your buildings selected (Command Post cannot be sold) |
| Set rally point | Select a Barracks or War Factory, then right-click ground; new units gather there instead of the base front |
| Control groups | **Shift+1–9** assigns/adds selected units; **Ctrl/Alt+1–9** replaces a group; **1–9** recalls it |
| Orbital Lance | **G** arms the ready superweapon; click the target (right-click/Esc cancels). The glowing prompt also appears on screen |
| Speed / pause / guide / mute | **−** / **=**, **P**, **H**, **M** |
| Result screen | **Enter** = highlighted result button; **R** = retry |

**R** is a build hotkey (item 4 of the active tab) during battle and only means retry on the result screen. Newly built units automatically walk to their producer's rally point, defaulting to the front of your base, so pressing **F** gives you a gathered army. Units fire at targets in range when idle and return fire on the move; attack-move makes them stop to engage enemies en route.

### Touch surface

The whole game is playable with one finger.

- **Select/command:** tap a friendly unit, then tap open ground to move or an enemy to attack. Tap your buildings for details.
- **Command deck:** All Army, Attack Move, Stop and Base View are finger-sized. Selecting one of your buildings swaps Attack Move/Stop for **Repair** and **Sell**; select a Barracks or Factory and tap ground to set its rally point.
- **Build:** tap Base / Defense / Infantry / Vehicles, tap an item, then tap open ground near your base. Tap the active item again to cancel placement.
- **Superweapon:** when the Orbital Lance prompt appears, tap it, then tap the target; tapping the prompt again cancels.
- **Camera:** drag the battlefield, or tap/drag the tactical map. Tap a unit and enemy to issue attack orders; drag never deselects.
- **Speed / pause / guide:** top-bar buttons are 40 px targets; speed buttons remain usable when paused.
- Safe-area insets, `viewport-fit=cover`, home-screen web-app metadata and an Apple touch icon are included. Mission select, the eight-card Field Guide and result panels all scroll by finger; dialogs are fully modal.

### First ten minutes

1. On load, **Field Command** opens. Pick a front and press **Deploy**.
2. Start with **Power Plant** and **War Factory** (Base tab). Switch to **Infantry** to queue Rocket Troopers, then **Vehicles** for Battle Tanks.
3. Press **F / All Army** to gather your force (new units already rally at the base front), jump via the tactical map, then right-click the enemy HQ or use **A / Attack Move**.
4. **Tab** to Base → Defense for **Autocannon**, **Rocket Battery** or **Arc Pylon** as the fight escalates. With a Tech Lab, add **Lancers**, **Siege Mortars** and an **Orbital Lance**.
5. Select wounded buildings and repair them with **V**. If the Crimson Storm Array is charging, destroy the Array or its Power Plants.
6. Set speed with the top bar or **− / =**. Use **½×** to plan, **2×** to march.

---

## Economy, power and production

- **Credits** pay for everything. Each completed Refinery adds an automated Harvester that mines 250 credits and returns it. Harvesters are unarmed.
- **Power:** Power Plants supply +110 each; other buildings consume power. A deficit sets **LOW POWER**, slows production to 55%, slows defences, and pauses superweapon charging — for either side.
- **Placement:** structures need open ground within 14 tiles of one of your completed buildings, clear of ore, water, props, other buildings and units. Construction takes time; finished structures block movement.
- **Production:** two independent queues (infantry at a Barracks, vehicles at a War Factory). If a producer is destroyed, the queue pauses until another is available. The active item shows a progress bar; queued counts show ×n.
- **Sell/repair:** sell refunds 50% of the structure cost. Repair heals 24 HP/s and drains credits at 0.5 credit per HP; it stops automatically when full or out of credits.
- **Superweapon uniqueness:** one Orbital Lance per player; each side one superweapon structure. The base-item lock reads `LIMIT 1` when you already own one.
- **Tech path:** Barracks → War Factory (needs Refinery + Barracks) → Tech Lab. Tech Lab unlocks Siege Mortar, Lancer, Arc Pylon and Orbital Lance.

### Structures

| Structure | Cost | Build | HP | Power | Requires | Role |
|-----------|-----:|------:|----:|------:|----------|------|
| Power Plant | $350 | 5.5s | 550 | +110 | — | Power supply |
| Ore Refinery | $700 | 9s | 900 | −30 | — | Ore processing + free Harvester |
| Barracks | $400 | 6s | 700 | −20 | — | Trains Riflemen and Rocket Troopers |
| War Factory | $900 | 10s | 900 | −40 | Refinery + Barracks | Builds vehicles |
| Tech Lab | $1000 | 12s | 700 | −50 | War Factory | Unlocks advanced units and defences |
| Orbital Lance | $1800 | 14s | 850 | −80 | Tech Lab, unique | Player superweapon |
| Autocannon | $350 | 5s | 520 | −15 | Barracks | Rapid anti-infantry/light-vehicle defence |
| Rocket Battery | $600 | 7s | 560 | −25 | War Factory | Long-range anti-armour defence |
| Arc Pylon | $1000 | 9s | 620 | −30 | Tech Lab | Chain-lightning defence (up to 3 targets) |
| Command Post | — | — | 1600 | 0 | — | Your HQ; losing it loses the battle |
| Crimson Relay | — | — | 700 | 0 | — | Tinseltown objective building |
| Crimson Storm Array | — | — | 1100 | 0 | — | Enemy superweapon (Paris and Moscow) |

### Army

| Unit | Cost | Train | HP | Role |
|------|-----:|------:|----:|------|
| Rifleman | $100 | 3.2s | 96 | Cheap line infantry; strong vs infantry, weak vs armour |
| Rocket Trooper | $180 | 5s | 88 | Anti-vehicle infantry; deadly to tanks, structures and siege |
| Scout Buggy | $250 | 5.5s | 172 | Fast raider; shreds infantry, fragile against tanks |
| Battle Tank | $400 | 7.5s | 345 | Balanced main battle tank |
| Siege Mortar | $650 | 10s | 262 | Long-range splash artillery (range 322) |
| Lancer | $800 | 11s | 300 | Tech Lab beam tank; instant-hit lance, strong vs armour/structures |
| Ore Harvester | included with Refinery | — | 450 | Automatic mining, cargo 250, unarmed |
| Crimson Incinerator | enemy only | — | 108 | Short-range flame infantry with splash (range 112) |
| Crimson Juggernaut | enemy only | — | 620 | Heavy assault tank (range 200, 60 damage) |

Damage is multiplied by target class (infantry / vehicle / building), so mixed forces matter. Turrets auto-target enemies in range; Rocket Batteries outrange most units, while Siege Mortars outrange Rocket Batteries. Lancer beams hit instantly; Arc Pylons chain up to two additional targets within 96 px. Destructible buildings block pathfinding and free their tiles when destroyed.

### Superweapons

| | Orbital Lance (Meridian) | Storm Array (Crimson) |
|---|---|---|
| Structure | $1800, 80 power, Tech Lab required, one only | Pre-built in Paris and Moscow, 1100 HP, one per base |
| Charge | 75 game seconds while powered | 95 game seconds while powered |
| Fire control | **G** or the on-screen prompt, then choose any target | Automatic at the end of a 3.2s warning; targets the Command Post area |
| Effect | 650 damage, radius 165, ×1.35 vs buildings; screen flash, shake, decal | 550 damage, radius 150, ×1.2 vs buildings; four lightning strikes |
| Counterplay | Destroy the Lance, sell it, or cut power | Destroy the Array, or knock out enough Power Plants to stall the charge |

Each building shows a charge bar; the top bar shows the enemy Storm countdown once it is charging. When the Orbital Lance is ready, a glowing bottom-centre prompt appears (keyboard **G** also works).

### Veterancy

Kills by a unit award XP: 35 for infantry, 80 for vehicles, 110 for buildings. At 120 XP a unit becomes **Veteran** (+15% damage); at 360 XP it becomes **Elite** (+30% damage, +10% speed). Gold chevrons mark rank over the unit; the selection details show the rank. Enemy units earn veterancy too.

---

## Verification

Tested in Chromium via Playwright on macOS with real pointer, keyboard and touch events. Physical iPad hardware was not available; touch tests used Chromium touch emulation (`Emulation.setTouchEmulationEnabled`) with `Input.dispatchTouchEvent`.

**Full mouse + keyboard playthrough, Mission 1 (new command edition, clean save):**
- Deploy → 2× → click Power Plant and War Factory into open slots → Infantry tab, queue two Rocket Troopers → Base tab, place Tech Lab → Vehicles tab, queue three Battle Tanks → wait for them to rally → **F** → minimap jump → right-click the enemy HQ.
- Result: **VICTORY at 01:24.50** — 5 enemy targets destroyed, 5 units lost, 5 units built, 3 structures built; Bay Dawn cleared and best time saved. No superweapon, no QA spawns.

**Full touch-only playthrough, Mission 1 (new command edition, 1024×768, clean save):**
- All inputs were real touch events via CDP: tap Deploy, tap 2×, tap Base items and map sites to place Power Plant, War Factory and Tech Lab, tap Infantry and Vehicles items to queue 2 Rocket Troopers + 3 Battle Tanks, tap **All Army**, tap the tactical map, tap the enemy HQ.
- Result: **VICTORY at 01:22.87** — 5 enemy targets destroyed, 1 unit lost, 5 units built, 3 structures built.

**QA-assisted balance pass across all five fronts** (starting army plus an 8-unit test strike force; Red Square also used its pre-built Orbital Lance; all under live enemy waves):
- Bay Dawn victory at 27s; Liberty Mall victory at 31s; Tinseltown victory at 55s (relays only, HQ left standing); City of Light victory at 33s before the Storm Array completed; Red Square victory at 34s after the Orbital Lance knocked out two enemy Power Plants and stalled the Storm.

**New systems exercised:**
- **Superweapons:** Orbital Lance reached ready at 75s in Red Square; prompt appeared; **G** + click fired; enemy HQ went 2240 → 1363, two Power Plants were destroyed, Storm Array comms reported “offline — power grid failing”; charge reset and prompt hid. Touch test: prompt appeared at 1024×768, tap armed it (`superTargeting=10`), tap on the map fired, HQ 2240 → 1203. Storm Array in Paris charged, warned, and struck at ~98s: Command Post 1600 → 940, two Power Plants destroyed, barracks/refinery damaged, low power triggered.
- **Arc Pylon:** two player buggies in range of an enemy Arc Pylon took 113 damage each from chain arcs; the Arc returned fire while both targets were hit.
- **Lancer & veterancy:** a Lancer killed two Scout Buggies; XP 80 → 160, rank 0 → 1 (Veteran), chevrons shown; HP dropped from 300 to 95 in the exchange.
- **Repair/sell/rally:** a 310/550 HP Power Plant repaired to 343 HP in about 1.4s of simulated time while credits dropped 4600 → 4583; toggling V stopped repair; selling it removed it and added $175; the Command Post refused sale. Barracks rally point set to the tile centre [656, 1008]; a newly trained Rifleman moved there. Arc Pylon and Orbital Lance were placed and completed through the real UI; the Orbital Lance item then read `LIMIT 1`.
- **Controls:** Q in Base started Power Plant placement; R in Base started War Factory; R in Vehicles refused Lancer until Tech Lab; Tab cycled Base → Defense → Infantry → Vehicles; Shift+1 assigned 7 units, Escape cleared selection, 1 recalled all 7. Shift-click added a second tank to a selection, box-select picked up both, middle-drag panned x 0→125, minimap jump moved the camera to (512,0), edge pan pushed x 100→512, C re-centred at (0,490), F selected 8 units, S returned every selected unit to idle, and A armed attack-move.
- **Touch additions:** selecting a building swapped Attack Move/Stop for Repair/Sell; touch Repair toggled; tapping a Barracks then ground set its rally; tabs, items, minimap, All Army, move/attack, Attack Move, Stop, pause/resume, superweapon prompt and target all worked by finger.
- **Economy/power:** a second Refinery placed through the real UI completed and produced a second Harvester (2 refineries, 2 harvesters). Destroying two of three player Power Plants produced 110 against 305 used, lit `LOW POWER`, and a Rifleman queue advanced 25% in 1.4 game seconds of a 3.2s build (55% production multiplier).
- **Layout & scrolling:** 1024×768 landscape touch — screen 976×549 + command deck 154 px, page fits in 768 px with four tabs and 40–60 px touch targets; 820×1180 portrait fits with no horizontal overflow; 390×844 phone has no horizontal overflow. The mission dialog scrolled 130 px on a finger drag and the eight-card guide scrolled 321 px (content 1210 px, viewport 525 px) at 1024×768.
- **Speed:** over 3.0 real seconds, 2× advanced 6.02 game seconds and 0.5× advanced 1.5 game seconds; speed persisted across reload.
- **Stability:** zero console or page errors across load, drafting, hotkeys, combat, repairs, sales, dialogs, superweapons, storm strikes and reloads.
- **Not tested:** physical iPad/Surface hardware; audio quality was only smoke-checked for thrown errors. No multiplayer or fog-of-war behaviour exists.

---

## Files and running locally

```
index.html      page shell, HUD, four-tab command deck, mission select, field manual, 8-card guide
styles.css      desktop / iPad / portrait / phone layouts, HUD overlays, comms feed, super prompt
js/data.js      units, buildings, groups, superweapons and five scene definitions
js/audio.js     synthesized effects plus the small original procedural soundtrack (no audio files)
js/game.js      map generation, terrain/unit rendering, A* pathfinding, economy, AI, superweapons,
                veterancy, base management, input, HUD and the render/effect loop
favicon.svg     favicon
apple-touch-icon.png
screenshots/    hero.png, missions.png, gameplay.png, superweapon.png, ipad.png, hub-hero.png
```

Serve the folder with any static server:

```bash
cd crimson-perimeter
python3 -m http.server 8774 --bind 127.0.0.1
# open http://127.0.0.1:8774/
```

No build step. After changing CSS/JS, bump the `?v=` query strings in `index.html` for cache busting. All gameplay is client-side; there are no runtime network requests.

For automated testing, `window.__crimson` exposes `snapshot()` plus helpers including `start(index)`, `setSpeed(v)`, `fastForward(seconds, {ignoreWaves})`, `spawnUnit(type, owner, x, y)`, `selectIds(ids)`, `selectAll()`, `issueMove`, `issueAttack(id)`, `setCharge(id, value)`, `fireLance(x, y)`, `addCredits`, `hurt`, `kill`, `finish('victory'|'defeat')`, `unlockAll()` and `clearSave()`. These are QA hooks, not part of the playable interface.

### Design notes

- Canvas at logical 1280×720; world 56×40 tiles at 1792×1280 px. Terrain is baked once per mission into an offscreen canvas; landmarks, city blocks and base pads are procedural vector art. DOM overlays provide the top HUD, comms feed, superweapon prompt and command deck.
- A* on the tile grid, with dynamic building blocking and nearest-walkable snapping. Units move on fixed 60 Hz simulation steps scaled by speed; interface and camera use real time.
- AI: guard units hold a post, acquire targets within aggro, chase within a leash and rank up from kills; waves attack-move toward your Command Post and engage on the way; turrets auto-fire; enemy power shortages slow their defences and pause their superweapon. Destroying both enemy production buildings cancels unspawned waves.
- Enemy superweapon targeting, player superweapon aiming, base alerts, superweapon charge pausing and reinforcement timing are all deterministic per simulated step and visible in the QA snapshot.

**Known limitations:** no fog of war; fixed camera zoom (no pinch zoom); no skirmish generator or multiplayer; enemies use scripted waves and a fixed base rather than rebuilding a full economy; phone layouts are playable but cramped. The soundtrack and audio are deliberately lightweight synthesis, not a recorded score.

---

*Crimson Perimeter — build the base, hold the line, break the crimson ring.*
