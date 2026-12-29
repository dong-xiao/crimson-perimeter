# Crimson Perimeter — Five Fronts

**An original real-time base-building strategy game for the browser.** Build a base, harvest ore, keep the power on, raise an army and break the Crimson Directorate across five iconic fronts. Keyboard + mouse and full touch controls. No installs, no accounts, no network calls, no dependencies.

**Play now:** https://dong-xiao.github.io/crimson-perimeter/  
**The Arcade:** https://dong-xiao.github.io/

![Field Command — five fronts](screenshots/hero.png)

![Tinseltown combat on desktop](screenshots/gameplay.png)

![Crimson Perimeter on an iPad-sized touchscreen](screenshots/ipad.png)

> **Originality:** Crimson Perimeter is an original homage to the classic turn-of-the-millennium real-time-strategy era. Only the five most recognisable theatre settings are used as inspiration, and they are rebuilt as full original operations with original factions, names, maps, units, buildings, art, audio and code. No Command & Conquer / Red Alert 2 assets, maps, audio, code or trademarks are used, and this project is not affiliated with or endorsed by Electronic Arts. The factions are the **Meridian Alliance** (you) and the **Crimson Directorate** (opponent).

---

## The top five scenes

Exactly five scenes are developed — no filler skirmish maps. Clear one front to unlock the next and set a best time.

| # | Front | Difficulty | Objective | What makes it different |
|---|-------|-----------|-----------|-------------------------|
| 01 | **Bay Dawn** — San Francisco Bay | ★☆☆☆☆ Opening | Destroy the Crimson forward HQ | First base has no War Factory; build one, learn the economy, face a small early garrison and three light waves. |
| 02 | **Liberty Mall** — Washington, D.C. | ★★☆☆☆ Standard | Destroy the Crimson staging HQ | Open the National Mall as a battlefield; hold a full base against four waves while taking the staging base. |
| 03 | **Tinseltown** — Hollywood Hills | ★★★☆☆ Hard | Destroy all **three Crimson Relay Towers** | The HQ is not the objective. The three relay towers are scattered through a heavily guarded studio district; destroy all three to win. |
| 04 | **City of Light** — Paris, Seine | ★★★★☆ Brutal | Destroy the Crimson citadel HQ | A pre-built Tech Lab and Siege Mortar let you fight long-range early, but the base is ringed with Rocket Batteries and armour. |
| 05 | **Red Square** — Moscow, Kremlin | ★★★★★ Legendary | Destroy the Crimson High Command | Snow, a reinforced HQ (140% HP), a Rocket Battery wall and six escalating waves — the final test. |

The five fronts were chosen as the most iconic Red Alert 2-era theatre settings — the bay and bridge, the National Mall, the Hollywood backlot, the Paris tower, and the Kremlin/Red Square — and each is an original mission layout built around its own landmark, map and challenge.

Every front uses the same core rules, so skills carry over. Lose your **Command Post** and the operation ends; lose the enemy HQ (or all relays in Tinseltown) and the front is cleared. The enemy sends scripted waves from its base; once it has no Barracks or War Factory left, later waves are cancelled, so raiding production is a real tactic (in Bay Dawn, knocking out the Barracks alone does it). Clearing a front unlocks the next and saves a best time. Progress, best times, speed and mute settings live in `localStorage`.

---

## Speed control — set the tempo

Speed is a first-class control, not an afterthought. **The current speed is always shown in the top bar.**

- Top-bar buttons: **½× · 1× · 1.5× · 2×**. The active button is highlighted.
- Keyboard: **−** (Minus / Numpad −) slows down; **=** (Equal / Numpad +) speeds up. Both step through the same four speeds.
- **P** (or the Pause button) freezes the simulation completely. Speed buttons remain usable while paused.
- Speed affects the whole simulation — unit movement, weapons cooldowns, projectiles, harvesting, construction, production queues and **enemy wave timing** — but never the interface, camera or dialogs.
- Recommended use: **½×** to learn your opening build, **1×** for a standard battle, **1.5×/2×** to move an army across the map or run a production push. Speed is remembered for your next session.

Measured in verification: at 2×, 3.0 real seconds advanced 6.0 game seconds; at 0.5×, 3.0 real seconds advanced 1.5 game seconds.

---

## Controls

### Keyboard + mouse

| Action | Input |
|--------|-------|
| Pan camera | **Arrow keys**, move mouse to a screen edge, **middle-mouse drag**, or click/drag the tactical map |
| Select one unit | Left-click it (click your building for details) |
| Box-select units | Left-drag on open ground; **Shift** adds to the selection |
| Select all combat units | **F** (includes infantry, vehicles and tanks; excludes harvesters) |
| Move | Right-click ground |
| Attack a target | Right-click an enemy unit or building |
| Attack-move | **A**, then left-click the destination/enemy area — units stop to clear enemies on the way |
| Stop | **S** |
| Centre on base | **C** |
| Shortcuts | **Tab** cycles Structures → Infantry → Vehicles; **1–7** builds the numbered item |
| Place/cancel structure | After choosing a structure, left-click a valid site; **Esc** or right-click cancels; click the item again to cancel |
| Speed / pause / guide / mute | **−** / **=**, **P**, **H**, **M** |
| Result screen | **Enter** = highlighted result button (Next Front, Retry or Mission Select); **R** = retry |

New units automatically walk to a **rally point at the front of your base**, so a freshly built army gathers before you press **F** and attack. Units fire at targets in range when idle and return fire on the move; attack-move makes them stop to engage.

### Touch surface

The whole game is playable with one finger; no keyboard or mouse is required.

- **Select:** tap a friendly unit (tap your buildings for details).
- **Command:** with units selected, tap open ground to move, or tap an enemy to attack. **All Army** selects every combat unit; **Attack Move** arms a tap-to-engage order; **Stop** and **Base View** sit next to it.
- **Pan:** drag anywhere on the battlefield, or tap/drag the tactical map.
- **Build:** tap Structures / Infantry / Vehicles, tap an item, then tap open ground near your base. Structures are placed directly; tap the active item again (or use Esc/right-click with a keyboard attached) to cancel placement.
- **Pause / Guide / Speed:** top-bar buttons are 40 px touch targets; HUD, command deck, mission cards, dialogs and result buttons are all sized for fingers.
- **Guide:** the in-game Field Guide is a scrollable modal; the game is frozen while it is open.
- Safe-area insets, `viewport-fit=cover`, home-screen web-app metadata, an Apple touch icon, no long-press callouts and no accidental selection/zoom on the battlefield are included.

### First-time walkthrough

1. On load the **Field Command** list opens. Pick a front and press **Deploy**.
2. Place a **Power Plant** (Structures tab) and a **War Factory** (Structures → War Factory, requires a Refinery and Barracks). On touch, tap the item then tap open ground near your base.
3. Switch to **Infantry** and queue **Rocket Troopers**; then **Vehicles** and queue **Battle Tanks**. New units rally at the base front.
4. Use **F / All Army**, jump the camera with the tactical map, then right-click or tap the enemy HQ to attack. Or press **A / Attack Move** and click the base.
5. Set **2×** if you want the army to march faster. Watch power: build Power Plants before adding heavy consumers. Build a second Refinery for a second automatic Harvester.

---

## Economy, power and production

- **Credits** buy everything. Your starting Refinery comes with a free, automatic Harvester. Every completed additional Refinery spawns another Harvester.
- **Harvesters** choose the nearest ore field, mine 250 credits of ore, return to your nearest Refinery and unload. They are automated and do not fight; they can be killed.
- **Power:** Power Plants supply +110 each; other buildings consume power. If demand exceeds supply, the **LOW POWER** warning lights up, production runs at **55%** and your defences fire slower. The same low-power penalty applies to the Crimson base when its Power Plants are destroyed.
- Structures must be placed on open ground (not water, props, buildings or ore) within **14 tiles** of one of your completed buildings. Structures take time to finish; an unfinished or finished building can be attacked.
- **Production** has two independent queues (infantry at a Barracks, vehicles at a War Factory). If the required producer is destroyed, the queue pauses until another is available or rebuilt. A full queue is allowed; the active item shows a progress bar and the queue count shows `×n`.
- Technology: **Barracks** (Rifleman, Rocket Trooper), **War Factory** (Scout Buggy, Battle Tank; requires Refinery + Barracks), **Tech Lab** (Siege Mortar; requires War Factory), **Autocannon** (requires Barracks), **Rocket Battery** (requires War Factory).

### Structures

| Structure | Cost | Build | HP | Power | Requires | Role |
|-----------|-----:|------:|----:|------:|----------|------|
| Power Plant | $350 | 5.5s | 550 | +110 | — | Power supply |
| Ore Refinery | $700 | 9s | 900 | −30 | — | Ore processing + free Harvester |
| Barracks | $400 | 6s | 700 | −20 | — | Trains Riflemen and Rocket Troopers |
| War Factory | $900 | 10s | 900 | −40 | Refinery + Barracks | Builds vehicles |
| Tech Lab | $1000 | 12s | 700 | −50 | War Factory | Unlocks Siege Mortar |
| Autocannon | $350 | 5s | 520 | −15 | Barracks | Rapid anti-infantry defence |
| Rocket Battery | $600 | 7s | 560 | −25 | War Factory | Long-range anti-armour defence |
| Command Post | — | — | 1600 | 0 | — | Your HQ; losing it loses the battle |
| Crimson Relay | — | — | 700 | 0 | — | Tinseltown objective building |

### Army

| Unit | Cost | Train | HP | Role |
|------|-----:|------:|----:|------|
| Rifleman | $100 | 3.2s | 96 | Cheap line infantry; strong vs infantry, weak vs armour |
| Rocket Trooper | $180 | 5s | 88 | Anti-vehicle infantry; deadly to tanks, structures and siege |
| Scout Buggy | $250 | 5.5s | 172 | Fast raider; shreds infantry, fragile against tanks |
| Battle Tank | $400 | 7.5s | 345 | Balanced main battle tank |
| Siege Mortar | $650 | 10s | 262 | Long-range splash artillery (range 322); slow and fragile |
| Ore Harvester | included with Refinery | — | 450 | Automatic mining, cargo 250, unarmed |

Damage is multiplied by target class (infantry / vehicle / building), so mixed forces matter. Turrets auto-target enemies in range; Rocket Batteries outrange most units but Siege Mortars outrange Rocket Batteries. Destructible buildings block pathfinding and free their tiles when destroyed.

---

## Verification

Tested in Chromium via Playwright on macOS, using real pointer, keyboard and touch events. Physical iPad hardware was not available; touch tests used Chromium's touch emulation (`Emulation.setTouchEmulationEnabled`) with real `Input.dispatchTouchEvent` events.

**Desktop mouse + keyboard real playthrough (Mission 1, clean save):**
- Used the actual UI to build a Power Plant, War Factory and Tech Lab; queued two Rocket Troopers and three Battle Tanks; set speed to 2×; pressed **F**; jumped via the tactical map; right-clicked the enemy HQ.
- Result: **VICTORY at 01:21.68 game time** — 5 enemy targets destroyed, 6 player units lost, 5 units and 3 structures built; Bay Dawn cleared and best time saved. The clean opening army plus 3 tanks / 3 rocket troopers gathered at the rally point is a viable, repeatable plan for the first front.

**Touch-only real playthrough (Mission 1, 1024×768, clean save):**
- No keyboard or mouse input. Tapped Deploy; tapped the speed 2× button; tapped production items and map sites to place Power Plant, War Factory and Tech Lab; tapped queue buttons for 2 Rocket Troopers and 3 Battle Tanks; waited for rally; tapped **All Army**; tapped the tactical map; tapped the enemy HQ to attack.
- Result: **VICTORY at 01:28.35** — 4 enemy targets destroyed, 7 units lost, 5 units and 3 structures built. All touch targets were 40 px or larger; the full HUD and command deck fit 1024×768 with no page scroll or horizontal overflow.

**Other automated and manual checks:**
- All five fronts were verified winnable under active waves using a mixed QA strike force plus each front's starting army (missions 2–5 in roughly 28–60 game seconds; Mission 1 also played end-to-end twice through real controls, as above). Objective paths were exercised individually: destroy HQ for missions 1/2/4/5; in mission 3 destroying only the three relay towers triggered victory while the enemy HQ was still alive.
- Real UI controls verified: left-click select, box select, Shift+click additive selection, right-click move/attack, **A** attack-move, **S** stop, **F** All Army, **C** base view, arrow-key and edge camera panning, middle-drag panning, minimap jump and drag, item/tab clicks, placement valid/invalid feedback, Esc cancel, guide open/close via H/buttons, pause/resume, speed while paused, and speed persistence across a page reload.
- Touch gestures verified: tap-select, tap-move, tap-enemy attack, tap ground to place, drag-pan, minimap tap/drag, Attack Move, Stop, Pause/Resume, speed buttons, mission dialog scroll (97 px drag), guide open/close and guide scroll (300 px drag).
- Economy checks: second Refinery completed and spawned a second Harvester; harvester unloaded credits; low power turned the HUD warning on and slowed rifle production to 55% (measured 24% progress in 1.4s of a 3.2s build); destroying all Power Plants correctly produced `0/95` power.
- Layout checks at 1280×900, 1024×768 (touch), 820×1180 portrait (touch) and 390×844 phone: no horizontal overflow, no clipped mission/footer buttons; the 1024×768 iPad landscape layout fits screen, HUD and command deck in one view (976×549 screen + 154 px deck, bottom at 737 px).
- Console/page errors: **zero** on load, in play, through dialog/pause/result flows, and after hot reloads.
- Not physically tested on an iPad or Surface; no audio hardware profiling beyond the in-browser WebAudio graph.

---

## Files and running locally

```
index.html      page shell, HUD, command deck, mission select, field guide
styles.css      desktops / iPad / portrait / phone layouts and game shell
js/data.js      unit, building and five-scene definitions
js/audio.js     tiny synthesized WebAudio effects (no audio files)
js/game.js      map generation, terrain & unit rendering, pathfinding, economy, AI, UI and controls
favicon.svg     favicon
apple-touch-icon.png
screenshots/    hub-hero.png, hero.png, missions.png, gameplay.png, ipad.png
```

Serve the folder with any static server:

```bash
cd crimson-perimeter
python3 -m http.server 8774 --bind 127.0.0.1
# open http://127.0.0.1:8774/
```

No build step. Updates to CSS/JS should bump the `?v=` query strings in `index.html` for cache busting. All game logic is client-side; there are no network requests at runtime.

For automated testing, `window.__crimson` exposes read-only `snapshot()` plus helpers such as `start(index)`, `setSpeed(v)`, `fastForward(seconds)`, `spawnUnit(...)`, `selectAll()`, `issueMove(x,y,attackMove)`, `issueAttack(id)`, `finish('victory'|'defeat')`, `unlockAll()` and `clearSave()`. These are QA hooks, not part of the playable interface.

### Design/tech notes

- Canvas at a logical 1280×720, world 56×40 tiles at 1792×1280 px; DOM HUD overlays the top of the screen and the command deck sits below it. Terrain is procedurally baked once per mission into an offscreen canvas; landmarks and city blocks are vector/procedural art drawn from the scene data.
- A* pathfinding on the tile grid, with dynamic building blocking and destination snapping; up to 12 emulated 60 Hz simulation steps per frame, scaled by the speed setting. The main loop is fixed-step so game speed does not change combat resolution.
- AI: guard units hold posts and chase within a leash; scripted waves attack-move toward your Command Post, acquiring targets along the way; turrets and Rocket Batteries auto-fire; enemy power shortfalls slow their turrets.
- Saves in `localStorage` under `crimson-perimeter.save.v1`.

**Known limitations:** no fog of war, no pinch zoom (fixed camera scale for clear touch play), no multiplayer; the five fronts are the entire campaign; phone layouts are playable but cramped compared with a tablet or desktop.

---

*Crimson Perimeter — build the base, hold the line, break the crimson ring.*
