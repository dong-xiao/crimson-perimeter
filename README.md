# Crimson Perimeter — Five Fronts

**An original real-time base-building strategy game for the browser — now with fleets, air wings and a full visual-effects pass.** Build a base, run its economy and power grid, unlock advanced weapons and superweapons, take command of ships and aircraft, and break the Crimson Directorate across five iconic fronts. Keyboard + mouse and full touch controls. No installs, no accounts, no network calls, no dependencies.

**Play now:** https://dong-xiao.github.io/crimson-perimeter/  
**The Arcade:** https://dong-xiao.github.io/

![Field Command — five fronts](screenshots/hero.png)

![Combined ground and air assault on the Crimson High Command](screenshots/gameplay.png)

![Fleet and air battle off the Seine](screenshots/airsea.png)

![Orbital Lance strike](screenshots/superweapon.png)

![Crimson Perimeter on an iPad-sized touchscreen](screenshots/ipad.png)

> **Originality:** Crimson Perimeter is an original homage to the classic turn-of-the-millennium real-time-strategy era. Only the five most recognisable theatre settings are used as inspiration, and they are rebuilt as completely original missions with original factions, names, maps, units, buildings, superweapons, art, audio and code. No Command & Conquer / Red Alert 2 assets, maps, audio, code or trademarks are used, and this project is not affiliated with or endorsed by Electronic Arts. The factions are the **Meridian Alliance** (you) and the **Crimson Directorate** (opponent).

---

## The five fronts

Exactly five scenes are developed — no filler skirmish maps. Clear one front to unlock the next and set a best time.

| # | Front | Difficulty | Objective | What makes it different |
|---|-------|-----------|-----------|-------------------------|
| 01 | **Bay Dawn** — San Francisco Bay | ★☆☆☆☆ Opening | Destroy the Crimson forward HQ | First base has no War Factory; learn the economy, then face a small garrison and three light waves. Friendly reinforcements arrive at 1:10. The southern sea and bay are open for early naval experimentation. |
| 02 | **Liberty Mall** — Washington, D.C. | ★★☆☆☆ Standard | Destroy the Crimson staging HQ | Open the National Mall in the rain as a battlefield; Incinerators join the garrison and four waves must be survived while taking the staging base. |
| 03 | **Tinseltown** — Hollywood Hills | ★★★☆☆ Hard | Destroy all **three Crimson Relay Towers** | The HQ is not the objective. Three relay towers sit inside a guarded studio district; late waves bring Incinerators and a Juggernaut. |
| 04 | **City of Light** — Paris, Seine | ★★★★☆ Brutal | Destroy the Crimson citadel HQ | A pre-built Tech Lab, **Drydock, Airfield**, Siege Mortar, cutter and Kestrel let you fight long-range, at sea and in the air from the start. The base is ringed with Rocket Batteries, an Arc Pylon and a charging **Storm Array**; enemy air and naval waves join from 85s. |
| 05 | **Red Square** — Moscow, Kremlin | ★★★★★ Legendary | Destroy the Crimson High Command | Snow, a pre-built **Orbital Lance**, Arc Pylon, Drydock and Airfield, a starting destroyer and bomber, a reinforced HQ and a heavily guarded Storm Array. Enemy cutters, Kestrels, a destroyer and a bomber join the later waves. Race the storm — or drain its power. |

The five fronts were chosen as the most iconic Red Alert 2-era theatre settings — the bay and bridge, the National Mall, the Hollywood backlot, the Paris tower, and the Kremlin/Red Square — and each is an original mission layout built around its own landmark, map and challenge.

Every front now has a southern sea and an eastern gulf (plus the bay/river scenery), so naval units have real water to fight over in all five missions. Lose your **Command Post** and the operation ends; destroy the enemy HQ (or all relays in Tinseltown) and the front is cleared. Enemy waves are scripted, but enemy power actually matters: knock out Power Plants and their turrets slow and the Storm Array stops charging; if no Barracks, War Factory, Drydock or Airfield remains, the waves stop. Player reinforcements arrive automatically during longer fights. Clearing a front unlocks the next and saves a best time. Progress, best times, speed and mute settings live in `localStorage`.

---

## What the command edition adds

The first version had the core loop. The command edition adds the systems that make a classic RTS feel like a war machine — and the latest pass doubles down on presentation and gives both sides an air force and a navy.

### Command systems

- **Five-tab command deck:** Base, Defense, Infantry, Vehicles and **Air & Sea**, with up to six items per tab. The mixed Air & Sea tab holds the Drydock, Airfield and the four new warships/aircraft.
- **Base management:** every building can be **repaired** (24 HP/s, costing 0.5 credit per HP as it heals) or **sold** for a 50% refund. The Command Post is protected from selling. Selecting a Barracks, War Factory, Airfield or Drydock swaps the command buttons to Repair/Sell and lets you set its own **rally point** by right-clicking or tapping the map. A flag marks the selected producer's rally.
- **Control groups:** Shift+1–9 assigns/adds selected units, Ctrl/Alt+1–9 replaces a group, and 1–9 recalls it. Build hotkeys moved to Q–Y in the active tab, so digits are dedicated to groups like a proper command game.
- **A real tech tree:** Barracks → War Factory (Refinery + Barracks) → Tech Lab. Tech Lab unlocks Siege Mortars, Lancers, Arc Pylons, the **Airfield** and the player **Orbital Lance**. The **Drydock** branches from War Factory + Refinery and must be placed on open water.
- **Power matters more:** low power slows production and defences and **pauses superweapon charging** — for both sides. Cutting the enemy grid is a real counter to the Storm Array; losing your own plants can stall your Orbital Lance.
- **Superweapons:** the Orbital Lance charges in 75 seconds and is fired with **G** or the ready prompt, then a target click. The enemy Storm Array charges in 95 seconds, warns you through comms and the top-bar countdown, then delivers a lightning hammer to your Command Post area. Both have visible charge bars and one-per-side limits.
- **Veterancy:** units earn XP for kills. Veterans (120 XP) deal +15% damage; Elites (360 XP) deal +30% and move 10% faster. Gold chevrons mark rank, enemy units rank up too.
- **Set-piece missions:** scripted reinforcements, escalating waves with Incinerators and Juggernauts, enemy superweapons in the last two fronts, and pre-built advanced forces in Paris and Moscow.

### Air & Sea warfare

- **Drydock** ($1000, 40 power, requires War Factory + Refinery, must be placed on open water): builds the **Patrol Cutter** ($450) and **Destroyer** ($1100). New ships spawn beside the yard and pathfind through connected water only.
- **Airfield** ($900, 30 power, requires War Factory + Tech Lab): builds the **Kestrel** ($600) fighter and **Raven Bomber** ($900). Aircraft are built above the airfield and ignore terrain, buildings and water; their offset shadow shows where they are.
- **Anti-air is a real rule, not a stat:** only dedicated anti-air can target aircraft — Rocket Troopers, Lancers, Rocket Batteries, Arc Pylons, Destroyers and Kestrels. Tanks, Buggy guns, Siege Mortars, Autocannons and Bombers cannot hit aircraft; clicking an aircraft with a non-AA selection produces a warning instead of a wasted order. Enemy Rocket Troopers and Rocket Batteries will shoot at your aircraft too.
- **Bombers vs ships:** Kestrels dominate dogfights but only lightly strafe ground targets. Raven Bombers drop splash bombs that devastate ships, armour and structures, but cannot shoot back at fighters. Cutters screen Destroyers; Destroyer batteries have 280 range and anti-air missiles.
- **Enemy air and sea:** Paris (waves at 85s and 175s) and Moscow (75s, 160s and 255s) include enemy cutters, destroyers, Kestrels and bombers from pre-built enemy Drydocks and Airfields. Enemy ships sail real water routes; enemy aircraft fly straight to your base.
- **Rallies:** select an Airfield and right-click ground (aircraft fly to that spot) or a Drydock and right-click water (ships gather there). A newly built ship/aircraft spawns near its producer and moves to the rally.
- **Every front** has a southern sea (tiles x26–55, y33–39) and eastern gulf (x51–55, y19–32); Bay Dawn and Paris also keep their original bays/rivers. The map's shoreline foam, bank and wakes are animated.

### Visual-effects pass

- **Rendering pipeline:** half-resolution bloom pass (blur + contrast + additive composite) over the scene, plus per-scene colour grading, light pools, cloud shadows drifting over land and water, vignette and weather.
- **Animated water:** every mission now has moving specular bands, drifting ripples, glints, a shoreline bank, and live foam along the water's edge. Ships leave wakes; bombs and kills throw white water plumes.
- **New art:** detailed vector art for the Drydock (gantry crane, docked hull, ripples, beacon), Airfield (runway, hangar, rotating radar, animated windsock), Patrol Cutter, Destroyer (two turrets, missile pods, radar), Kestrel fighter and Raven Bomber. New unit shadows, engine glows, selection rings, health bars and rank chevrons.
- **Combat effects:** layered explosions with white flash, expanding shockwave, fireball core, smoke, debris and scorch decals; muzzle flashes; tracer improvements; flak bursts with sparks on aircraft hits; water splashes; fuel/water trails; drone/aircraft contrails; ship wakes; vehicle dust.
- **Living battlefield:** damaged units and buildings trail smoke and embers; damaged buildings still work but smoke while hurt; power plants, refineries, factories and drydocks emit light steam/dust plumes; bullets and bombs now throw flak/splash; air and sea units leave wakes/contrails; move orders place a ring ping; production completion flashes a ring at the producer; an animated rain track (with occasional lightning) replaced the Mall's leaves; snow and leaves remain elsewhere.
- **Audio:** all new weapons have synthesized sounds (naval gun, air autocannon, bomb whistle/drop, water splash, flak thud); the original procedural soundtrack and sound effects continue, all muteable with **M**.

### Aftermath, tracks and battlefield ambience (latest pass)

- **Wreckage instead of vanishing units:** destroyed tanks, buggies, harvesters, ships and every structure now leave a charred wreck for 11–20 game seconds. Vehicles leave a burnt hull, ships settle in a foam ring with a broken mast, structures collapse into scattered rubble, and water structures leave floating flotsam. Burning wrecks emit dense smoke columns, flames for the first five seconds and a pulsing ember glow; the last four seconds fade out.
- **Battlefield scars:** every explosion (not only the big ones) leaves a shrinking scorch decal; Vehicle and Support units lay dual tread prints as they move, using a 260-decal ring buffer that fades tracks after 7s and scorch after 26s. Naval units keep their animated wakes.
- **Things on fire:** units and buildings under 24% health now spit licking flame tongues alongside damage smoke and embers, so a losing base visibly burns.
- **Thunder in the rain:** Liberty Mall's lightning now draws a forked bolt as well as the sheet flash and triggers a camera-panned thunderclap (rate-limited so one strike does not stack).
- **Living sound mix:** a master compressor now protects the mix; spatial panning sends weapon fire, explosions and water bursts to the left or right according to where they happen on screen. A continuous ambience bed follows the scene and state — wind, sea, Mall rain, Moscow snow, plus a low battle rumble that rises with the number of units. It drops when paused or reading a guide, fades out on the result screen, and still respects the single **M** mute.

**Verification for this pass:** in Chromium, QA-staged kills of an enemy Battle Tank, Scout Buggy, Power Plant and Patrol Cutter produced four wrecks, scorch marks and live tread decals in Bay Dawn; a second staged Red Square battle and Paris fleet action exercised burning structure/ship wrecks, flames, smoke and track decals; all five fronts were then restarted and simulated without errors. The new snapshot fields `wrecks` and `decals` make the checks observable; no console or page errors were recorded. Screenshots `gameplay.png` (Red Square, with a smoking wreck and selected strike force) and `airsea.png` (Paris, with a sinking hull and foam rings) were refreshed from this build.

---

## Air & Sea reference

| Unit | Cost | Train | HP | Range | Weapons | Notes |
|------|-----:|------:|----:|------:|---------|-------|
| Patrol Cutter | $450 | 5.5s | 240 | 210 | 18 dmg / 0.7s | Fast skirmisher; 0.55× vs infantry, 0.65× vs buildings. No anti-air. |
| Destroyer | $1100 | 11s | 680 | 280 | 55 dmg / 1.8s, splash 24 | Fleet anchor; anti-air (1.05× vs aircraft, 1.3× vs vehicles, 1.15× vs buildings). |
| Kestrel | $600 | 8s | 160 | 170 | 24 dmg / 0.55s | Fighter; 1.6× vs aircraft, only 0.45× vs vehicles and 0.25× vs buildings. |
| Raven Bomber | $900 | 11s | 260 | 165 | 85 dmg / 2.9s, splash 55 | 1.9× vs buildings, 1.25× vs vehicles; cannot target aircraft. |

| Structure | Cost | Build | HP | Power | Requires | Notes |
|-----------|-----:|------:|----:|------:|----------|-------|
| Drydock | $1000 | 12s | 800 | −40 | War Factory + Refinery | Must be placed on open water within 14 tiles of your base; builds ships. |
| Airfield | $900 | 11s | 700 | −30 | War Factory + Tech Lab | Builds aircraft; can be given a ground rally. |

Anti-air capabilities added to existing units/defences: **Rocket Trooper** (1.15× vs aircraft), **Lancer** (1.0×), **Rocket Battery** (1.1×), **Arc Pylon** (1.0×, chains to aircraft). Only anti-air attackers acquire or accept aircraft targets. All aircraft are classed as **air** for damage multipliers; ships use the **veh** class.

---

## Speed control — set the tempo

Speed is a first-class control and **the current speed is always shown in the top bar**.

- Top-bar buttons: **½× · 1× · 1.5× · 2×**. The active button is highlighted.
- Keyboard: **−** (Minus / Numpad −) slows down; **=** (Equal / Numpad +) speeds up.
- **P** (or the Pause button) freezes the simulation completely. Speed buttons remain usable while paused.
- Speed scales the whole simulation — ground, air and naval movement, weapons, projectiles, harvesting, construction, production queues, **enemy wave timing and superweapon charge timers** — but never the interface, camera or dialogs.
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
| Move / attack | Right-click ground, water or an enemy unit/building. Mixed selections split: land units take land points, ships take water points, aircraft fly straight |
| Attack-move | **A**, then click the destination or enemy area — units stop to clear enemies on the way |
| Stop / centre base | **S** / **C** |
| Construction tabs | **Tab** cycles Base → Defense → Infantry → Vehicles → Air & Sea |
| Build item | **Q W E R T Y** build item 1–6 in the active tab (Air & Sea: Drydock, Airfield, Cutter, Destroyer, Kestrel, Bomber) |
| Place / cancel structure | Choose a structure, click a valid site; **Esc**, right-click or click the active item again cancels. The Drydock needs open water |
| Repair / sell building | **V** / **X** with one of your buildings selected (Command Post cannot be sold) |
| Set rally point | Select a Barracks, War Factory, Airfield or Drydock, then right-click the map; new units gather there instead of the base front |
| Control groups | **Shift+1–9** assigns/adds selected units; **Ctrl/Alt+1–9** replaces a group; **1–9** recalls it |
| Orbital Lance | **G** arms the ready superweapon; click the target (right-click/Esc cancels). The glowing prompt also appears on screen |
| Anti-air warning | Clicking an aircraft with only non-AA units selected shows a warning and issues no order |
| Speed / pause / guide / mute | **−** / **=**, **P**, **H**, **M** |
| Result screen | **Enter** = highlighted result button; **R** = retry |

**R** is a build hotkey (item 4 of the active tab, e.g. Destroyer in Air & Sea) during battle and means retry only on the result screen. Newly built ground units walk to their producer's rally point; ships sail to a water rally; aircraft fly to a ground rally or hover above their Airfield by default. Units fire at targets in range when idle and return fire on the move; attack-move makes them stop to engage enemies en route. Aircraft can be ordered anywhere and ignore pathfinding; ships use a water-only A* and auto-choose the nearest reachable water when sent toward land.

### Touch surface

The whole game is playable with one finger.

- **Select/command:** tap a friendly unit, then tap ground, water or an enemy. Tap your buildings for details.
- **Command deck:** All Army, Attack Move, Stop and Base View are finger-sized. Selecting one of your buildings swaps Attack Move/Stop for **Repair** and **Sell**; select a Barracks/War Factory/Airfield and tap ground (or a Drydock and tap water) to set its rally point.
- **Build:** tap Base / Defense / Infantry / Vehicles / Air & Sea, tap an item, then tap open ground (or open water for a Drydock) near your base. Tap the active item again to cancel placement.
- **Air & Sea tab:** sits at the right of the tab row. It shows Drydock/Airfield and the four new units; locked items show `NEED …` and every item is still finger-sized.
- **Superweapon:** when the Orbital Lance prompt appears, tap it, then tap the target; tapping the prompt again cancels.
- **Camera:** drag the battlefield, or tap/drag the tactical map. Drag never deselects.
- **Speed / pause / guide:** top-bar buttons are 40 px targets; speed buttons remain usable when paused.
- Safe-area insets, `viewport-fit=cover`, home-screen web-app metadata and an Apple touch icon are included. Mission select, the nine-card Field Guide and result panels all scroll by finger; dialogs are fully modal.

### First ten minutes

1. On load, **Field Command** opens. Pick a front and press **Deploy**.
2. Start with **Power Plant** and **War Factory** (Base tab). Switch to **Infantry** to queue Rocket Troopers, then **Vehicles** for Battle Tanks — and open **Air & Sea** to add a Drydock (on water) and/or an Airfield once the prerequisites are in place.
3. Press **F / All Army** to gather your force, jump via the tactical map, then right-click the enemy HQ or use **A / Attack Move**.
4. **Tab** to Defense for Autocannon, Rocket Battery or Arc Pylon. With a Tech Lab, add Lancers, Siege Mortars, Kestrels, Raven Bombers and an Orbital Lance. Place a Drydock on open water for ships. Keep Rocket Troopers or an Arc Pylon near the coast against air raids.
5. Select wounded buildings and repair them with **V**. If the Crimson Storm Array is charging, destroy the Array or its Power Plants.
6. Set speed with the top bar or **− / =**. Use **½×** to plan, **2×** to march.

---

## Economy, power and production

- **Credits** pay for everything. Each completed Refinery adds an automated Harvester that mines 250 credits and returns it. Harvesters are unarmed.
- **Power:** Power Plants supply +110 each; other buildings consume power. A deficit sets **LOW POWER**, slows production to 55%, slows defences, and pauses superweapon charging — for either side. In the latest build, M4's mainland base runs three Power Plants (330 supply) against 240 demand; Moscow runs four (440) against 375.
- **Placement:** land structures need open ground within 14 tiles of one of your completed buildings, clear of ore, water, props, buildings and non-flying units. The **Drydock** needs open water tiles within the same 14-tile radius and blocks those water tiles; finished structures block ground movement (and drydocks block ships).
- **Production:** four independent queues — infantry at a Barracks, vehicles at a War Factory, ships at a Drydock, aircraft at an Airfield. If a producer is destroyed or sold, its queue pauses until another of that type is available. Items show progress and ×n queue counts; the deck status line lists all active queues (INF/VEH/SEA/AIR).
- **Sell/repair:** sell refunds 50% of the structure cost. Repair heals 24 HP/s and drains credits at 0.5 credit per HP; it stops automatically when full or out of credits. Selling a Drydock clears its water tiles.
- **Tech requirements:** Factory = Refinery + Barracks; Drydock = Factory + Refinery; Tech Lab = Factory; Airfield = Factory + Tech Lab; Siege Mortar/Lancer/Arc Pylon/Airfield/Lance = Tech Lab.
- **Uniqueness:** one Orbital Lance per player and one superweapon structure per side; the base-item lock reads `LIMIT 1` when you already own one.

### Structures

| Structure | Cost | Build | HP | Power | Requires | Role |
|-----------|-----:|------:|----:|------:|----------|------|
| Power Plant | $350 | 5.5s | 550 | +110 | — | Power supply |
| Ore Refinery | $700 | 9s | 900 | −30 | — | Ore processing + free Harvester |
| Barracks | $400 | 6s | 700 | −20 | — | Trains Riflemen and Rocket Troopers |
| War Factory | $900 | 10s | 900 | −40 | Refinery + Barracks | Builds vehicles |
| Drydock | $1000 | 12s | 800 | −40 | Factory + Refinery | **On water.** Builds Patrol Cutters and Destroyers |
| Tech Lab | $1000 | 12s | 700 | −50 | Factory | Unlocks advanced units, defences, Airfield and Lance |
| Airfield | $900 | 11s | 700 | −30 | Factory + Tech Lab | Builds Kestrels and Raven Bombers |
| Orbital Lance | $1800 | 14s | 850 | −80 | Tech Lab, unique | Player superweapon |
| Autocannon | $350 | 5s | 520 | −15 | Barracks | Rapid anti-infantry/light-vehicle defence (no AA) |
| Rocket Battery | $600 | 7s | 560 | −25 | War Factory | Long-range anti-armour and anti-air defence |
| Arc Pylon | $1000 | 9s | 620 | −30 | Tech Lab | Chain-lightning defence (up to 3 targets, including aircraft) |
| Command Post | — | — | 1600 | 0 | — | Your HQ; losing it loses the battle |
| Crimson Relay | — | — | 700 | 0 | — | Tinseltown objective building |
| Crimson Storm Array | — | — | 1100 | 0 | — | Enemy superweapon (Paris and Moscow) |
| Crimson Drydock / Airfield | — | — | 800 / 700 | 0 | — | Enemy naval/air production buildings in Paris and Moscow |

### Army

| Unit | Cost | Train | HP | Role |
|------|-----:|------:|----:|------|
| Rifleman | $100 | 3.2s | 96 | Cheap line infantry; strong vs infantry, weak vs armour; cannot hit aircraft |
| Rocket Trooper | $180 | 5s | 88 | Anti-vehicle/anti-air infantry; deadly to tanks, structures, ships and aircraft |
| Scout Buggy | $250 | 5.5s | 172 | Fast raider; shreds infantry, fragile against tanks |
| Battle Tank | $400 | 7.5s | 345 | Balanced main battle tank |
| Siege Mortar | $650 | 10s | 262 | Long-range splash artillery (range 322) |
| Lancer | $800 | 11s | 300 | Tech Lab beam tank; strong vs armour/structures, can hit aircraft |
| Patrol Cutter | $450 | 5.5s | 240 | Fast warship; skirmisher vs ships and shore, no AA |
| Destroyer | $1100 | 11s | 680 | Capital ship; 280-range battery, splash and anti-air missiles |
| Kestrel | $600 | 8s | 160 | Air-superiority fighter; strong anti-air, light strafing |
| Raven Bomber | $900 | 11s | 260 | Heavy splash bomber; anti-ship/anti-armour/anti-building, cannot hit aircraft |
| Ore Harvester | included with Refinery | — | 450 | Automatic mining, cargo 250, unarmed |
| Crimson Incinerator | enemy only | — | 108 | Short-range flame infantry with splash (range 112) |
| Crimson Juggernaut | enemy only | — | 620 | Heavy assault tank (range 200, 60 damage) |

Damage is multiplied by target class (infantry / vehicle / air / building), so mixed forces matter. Turrets auto-target legal enemies in range; Rocket Batteries outrange most units, while Siege Mortars outrange Rocket Batteries. Lancer beams hit instantly; Arc Pylons chain up to two additional targets within 96 px. Destructible buildings block ground pathfinding and free their tiles when destroyed; drydocks block water tiles. Aircraft use a straight-line flight model and their own shadow; ships use water-only A*. Only anti-air attackers (Rocket Trooper, Lancer, Rocket Battery, Arc Pylon, Destroyer, Kestrel) can acquire or accept aircraft targets.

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

Tested in Chromium via Playwright on macOS with real pointer, keyboard and touch events; staged combat checks and screenshots use the QA hooks described below. Physical iPad hardware was not available; touch tests used Chromium touch emulation (`Emulation.setTouchEmulationEnabled`) with `Input.dispatchTouchEvent`.

**Full mouse + keyboard playthrough, Mission 1 (current build, clean save):**
- Deploy → 2× → Power Plant + War Factory → Infantry tab, two Rocket Troopers → Base tab, Tech Lab → Vehicles tab, three Battle Tanks → wait for rally → **F** → minimap jump → right-click the enemy HQ.
- Result: **VICTORY at 01:18.08** — 6 enemy targets destroyed, 1 unit lost, 5 units built, 3 structures built; Bay Dawn cleared and best time saved. No QA spawns or superweapon.

**Full touch-only playthrough, Mission 1 (current build, 1024×768, clean save):**
- All inputs were real touch events via CDP: tap Deploy, tap 2×, tap construction items and map sites, queue 2 Rocket Troopers + 3 Battle Tanks, tap **All Army**, tap the tactical map, tap the enemy HQ.
- Result: **VICTORY at 01:27.87** — 5 enemy targets destroyed, 6 units lost, 5 units built, 3 structures built.

**QA-assisted balance pass across all five fronts (current build; starting army plus an 8-unit test strike force; Red Square also used its pre-built Orbital Lance; all under live enemy waves):**
- Bay Dawn victory at **26.5s**; Liberty Mall at **27.7s**; Tinseltown at **45.6s** (relays only, HQ left standing); City of Light at **38.6s**; Red Square at **29.5s** after the Orbital Lance knocked out two enemy Power Plants and stalled the Storm. The balance pass is a probe that every front can be finished; it is not a claim about typical human pace.

**Air & sea checks (new in this pass):**
- **Production and gating:** in Liberty Mall, using the real deck and map clicks, a Power Plant and Tech Lab were built, then a Drydock on open water at tile (28,33) and an Airfield at tile (21,17); both Drydock and Airfield completed (Drydock 800 HP, Airfield 700 HP) with power at 330 produced / 225 used and all six Air & Sea locks cleared. Earlier gating checks in the same pass showed `NEED DRYDOCK`, `NEED AIRFIELD`, `NEED TECH LAB` as appropriate, and queued units spawned at the correct domain (Cutter/Destroyer near the Drydock at water tiles, Kestrel above the Airfield). Paris and Moscow start with pre-built Drydock/Airfield and finish units there.
- **Water pathfinding:** a Cutter ordered from the eastern gulf to the player base returned a 43-step water path ending at (848,1168) and sailed it; enemy cutters spawned at the gulf and moved into the southern sea. Ships cannot take land paths and land units cannot enter water.
- **Rallies:** a water rally for the Drydock at [1168,1104] was set with a real right-click; a newly built Cutter ended at (1168,1104). An Airfield rally at [912,688] was set with a real right-click. Default ships stay at the dock; aircraft hover above their Airfield unless given a rally.
- **Anti-air rule:** with a Kestrel targeted, a Rifleman's attack order was refused (order remained idle); a Rocket Trooper accepted the order and killed the Kestrel. A Kestrel strafed a tank from 345 to 226 HP and took 62 damage from a Rocket Trooper. An Arc Pylon's chain hit two player Buggies for 113 damage each. In the staged fleet battle, one enemy Kestrel and one player Kestrel were lost, an enemy Cutter was reduced to 28 HP, and both player Cutters and Kestrels traded fire.
- **Bomber splash:** one Raven Bomber killed three Riflemen and reduced a Battle Tank from 345 to 133 HP in a single 6-second engagement, taking no damage.
- **Enemy air/naval waves:** Paris spawned its 85s Cutter+Kestrel wave; the Kestrel moved from the enemy base to (756,705) by 90s and the Cutter sailed from the gulf to (1299,1136) by 95s. Moscow's 75s/160s/255s waves include cutters, Kestrels, a destroyer and a bomber. Enemy Storm Array still struck Paris at ~98s: HQ 1600 → 940, two Power Plants destroyed, `LOW POWER`, and the storm strike comms line; it then reset its charge.
- **Superweapon regression:** Moscow's pre-built Lance was set ready, prompt appeared, **G** + map click fired: enemy HQ 2080 → 1203 and two of four Power Plants destroyed, prompt hid, targeting cleared, charge reset. Earlier touch tests of the prompt fired via tap.

**Visual/rendering and layout checks:**
- Screenshots were regenerated from the current build: animated water/shore bank and foam, new Drydock/Airfield art, the fleet/air battle, snow, bloom/grade and new unit art are visible in `screenshots/`; `gameplay.png` and `airsea.png` now also show burning wrecks, smoke columns, scorch/tread decals and sinking hulls. Rain, raindrops, lightning bolts, thunder calls and splash rings were exercised in runtime captures of Liberty Mall. Flak bursts, water splashes, wakes and contrails were observed during staged air/sea tests.
- 1280×900 desktop: five tabs fit; Air & Sea shows six items; active SEA + AIR queue status fits beside the tabs. 1024×768 touch: screen 976×549 + deck 154 px, page fits 768 px, five tabs at 41–66 px wide and 44 px high, item buttons 100×60 px, page has no horizontal overflow. 390×844 phone: five tabs fit (38–61 px), no horizontal overflow; production status is hidden below 700 px as before. 820×1180 portrait was rechecked in the prior pass; the tab row/5-tab air-sea layout is covered by the 1024 and 390 checks.
- The Field Guide now has **nine cards** (air/sea card added); it opens from H/mission dialog and closes cleanly; guide content is 1734 px tall against a 648 px viewport at 1280×900, so it scrolls.
- The current build produced **zero console or page errors** across the mouse and touch playthroughs, balance loop, air/sea checks, superweapon regression, rain/snow scenes and layout captures.
- Performance smoke: the 1280×720 canvas with bloom, water, clouds, weather and effects ran in real time in headless Chromium during captures; no frame-time regression was measured against a baseline. Audio quality was not auditioned (synthesis smoke-checked only).
- **Not tested:** physical iPad/Surface hardware, long multi-minute soak on low-end mobile GPUs, audio quality, or human difficulty tuning beyond the automated pass.

---

## Files and running locally

```
index.html      page shell, HUD, five-tab command deck, mission select, field manual, 9-card guide
styles.css      desktop / iPad / portrait / phone layouts, HUD overlays, comms feed, super prompt
js/data.js      units, buildings, groups, superweapons and five scene definitions
js/audio.js     synthesized effects plus the small original procedural soundtrack (no audio files)
js/game.js      map generation, terrain/water/unit rendering, A* land and water pathfinding, economy,
                air/naval combat, AI, superweapons, veterancy, base management, effects, input, HUD
favicon.svg     favicon
apple-touch-icon.png
screenshots/    hero.png, missions.png, gameplay.png, airsea.png, superweapon.png, ipad.png, hub-hero.png
```

Serve the folder with any static server:

```bash
cd crimson-perimeter
python3 -m http.server 8774 --bind 127.0.0.1
# open http://127.0.0.1:8774/
```

No build step. After changing CSS/JS, bump the `?v=` query strings in `index.html` for cache busting. All gameplay is client-side; there are no runtime network requests.

For automated testing, `window.__crimson` exposes `snapshot()` plus helpers including `start(index)`, `setSpeed(v)`, `fastForward(seconds, {ignoreWaves})`, `spawnUnit(type, owner, x, y)`, `selectIds(ids)`, `selectAll()`, `issueMove`, `issueAttack(id)`, `setCharge(id, value)`, `fireLance(x, y)`, `setCamera(x, y)`, `pathInfo(x0, y0, x1, y1, mode)`, `addCredits`, `hurt`, `kill`, `finish('victory'|'defeat')`, `unlockAll()` and `clearSave()`. These are QA hooks, not part of the playable interface.

### Design notes

- Canvas at logical 1280×720; world 56×40 tiles at 1792×1280 px. Terrain is baked once per mission into an offscreen canvas; animated water, shoreline surf, cloud shadows, landmarks, units and effects are drawn each frame. DOM overlays provide the top HUD, comms feed, superweapon prompt and command deck.
- Two A* modes share one MinHeap: land (`isWalkable` with dynamic building blocking) and water (`isOpenWater`), each with nearest-passable snapping. For ships heading to a land target, a BFS over the starting water body selects the nearest reachable water goal, so disconnected rivers/bays do not trap the pathfinder. Aircraft bypass pathfinding and fly straight.
- Units move on fixed 60 Hz simulation steps scaled by speed; interface and camera use real time. Naval/air units are classified for combat by domain (`land`/`air`/`naval`) and target class (`air` for aircraft, `veh` for ships/vehicles, `bld` for structures).
- Enemy air/naval forces are **scripted waves** launched from their pre-built Drydock/Airfield in Paris and Moscow; they do not run a general production AI. Enemy power shortages still slow their defences and pause the Storm Array.
- Rendering order: terrain → animated water overlay → shoreline bank/surf → cloud shadows → scorch decals → ore → buildings → ground units → aircraft → projectiles → effects → placement/selection overlays. A 320×180 bloom pass is blended additively after the world pass, then atmosphere, color grade, vignette, weather and screen flash are composited.

**Known limitations:** no fog of war; fixed camera zoom (no pinch zoom); no skirmish generator or multiplayer; enemy air/naval forces come from scripted waves and a fixed base rather than a rebuilding economy; aircraft do not land/rearm at airfields; no submarines; buildings cannot be garrisoned; phone layouts are playable but cramped (production status hidden below 700 px). The soundtrack and audio are deliberately lightweight synthesis, not a recorded score.

---

*Crimson Perimeter — build the base, hold the line, command the fleet and the sky, break the crimson ring.*
