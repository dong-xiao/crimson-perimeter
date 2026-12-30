/* Crimson Perimeter — original RTS data. No third-party assets, names or code. */
(() => {
  'use strict';

  const TILE = 32;
  const MAP_W = 56;
  const MAP_H = 40;
  const WORLD_W = MAP_W * TILE;
  const WORLD_H = MAP_H * TILE;
  const VIEW_W = 1280;
  const VIEW_H = 720;
  const SAVE_KEY = 'crimson-perimeter.save.v1';
  const SPEEDS = [
    { value: 0.5, label: '½×' },
    { value: 1, label: '1×' },
    { value: 1.5, label: '1.5×' },
    { value: 2, label: '2×' },
  ];

  const PLAYER = 'player';
  const ENEMY = 'enemy';
  const TEAM = {
    player: { main: '#4ea8ff', light: '#c7ebff', dark: '#173c5c', glow: 'rgba(78,168,255,0.55)', rub: 'rgba(78,168,255,' },
    enemy: { main: '#ff5b4d', light: '#ffd0c8', dark: '#5a1714', glow: 'rgba(255,91,77,0.55)', rub: 'rgba(255,91,77,' },
  };

  // ---------------------------------------------------------------------------
  // Base layout — anchors give the top-left tile of the HQ; offsets are in tiles.
  // ---------------------------------------------------------------------------
  const BASE_ANCHOR = {
    player: { x: 10, y: 25 },
    enemy: { x: 41, y: 7 },
  };
  const BASE_CLEAR = {
    player: { x: 2, y: 18, w: 24, h: 21 }, // x 2..25, y 18..38
    enemy: { x: 33, y: 0, w: 23, h: 19 },  // x 33..55, y 0..18
  };
  const CORRIDOR = { x: 24, y: 0, w: 11, h: 40 };
  const BASE_LAYOUT = {
    hq: [{ x: 0, y: 0, w: 4, h: 4 }],
    power: [{ x: 5, y: 0, w: 2, h: 2 }, { x: 5, y: 3, w: 2, h: 2 }, { x: 8, y: 0, w: 2, h: 2 }, { x: 8, y: 3, w: 2, h: 2 }],
    refinery: [{ x: 0, y: 5, w: 3, h: 3 }],
    barracks: [{ x: -4, y: 2, w: 2, h: 2 }],
    factory: [{ x: 7, y: 6, w: 3, h: 3 }],
    tech: [{ x: -4, y: 5, w: 2, h: 2 }],
    turret: [{ x: 10, y: 2, w: 2, h: 2 }, { x: 10, y: 5, w: 2, h: 2 }, { x: -7, y: 2, w: 2, h: 2 }],
    rocket_turret: [{ x: -7, y: 0, w: 2, h: 2 }, { x: -7, y: 4, w: 2, h: 2 }, { x: -7, y: 6, w: 2, h: 2 }],
    arc: [{ x: -4, y: 7, w: 2, h: 2 }, { x: 0, y: 9, w: 2, h: 2 }],
    storm: [{ x: 12, y: 1, w: 3, h: 3 }],
    lance: [{ x: 0, y: 9, w: 3, h: 3 }],
    drydock: { player: [{ x: 16, y: 8, w: 3, h: 3 }], enemy: [{ x: 10, y: 12, w: 3, h: 3 }] },
    airbase: { player: [{ x: 11, y: -7, w: 3, h: 3 }], enemy: [{ x: -8, y: 8, w: 3, h: 3 }] },
  };

  // ---------------------------------------------------------------------------
  // Units
  // ---------------------------------------------------------------------------
  const UNITS = {
    rifle: {
      id: 'rifle', name: 'Rifleman', role: 'Infantry', icon: 'RFL',
      desc: 'Cheap line infantry. Strong against other infantry, weak against armour.',
      cost: 100, time: 3.2, hp: 96, speed: 62, radius: 7, range: 116, damage: 9, cooldown: 0.55,
      projSpeed: 760, aggro: 175, sx: 1.2, sy: 1.2, color: '#9fe3ff',
      mult: { inf: 1.5, veh: 0.55, bld: 0.35 }, req: ['barracks'], hotkey: 1,
    },
    rocket: {
      id: 'rocket', name: 'Rocket Trooper', role: 'Infantry', icon: 'RKT',
      desc: 'Anti-vehicle and anti-air infantry. Fragile, but deadly to armour, aircraft and structures.',
      cost: 180, time: 5.0, hp: 88, speed: 52, radius: 7, range: 170, damage: 27, cooldown: 1.45,
      projSpeed: 520, aggro: 220, sx: 1.2, sy: 1.2, color: '#ffd58a', antiAir: true,
      mult: { inf: 0.5, veh: 1.45, bld: 1.2, air: 1.15 }, req: ['barracks'], hotkey: 2,
    },
    buggy: {
      id: 'buggy', name: 'Scout Buggy', role: 'Vehicle', icon: 'BUG',
      desc: 'Fast raider. Shreds infantry; thin-skinned against tanks.',
      cost: 250, time: 5.5, hp: 172, speed: 118, radius: 11, range: 146, damage: 12, cooldown: 0.4,
      projSpeed: 720, aggro: 225, sx: 1.4, sy: 1.4, color: '#b7f0ff',
      mult: { inf: 1.35, veh: 0.45, bld: 0.25 }, req: ['factory'], hotkey: 2,
    },
    tank: {
      id: 'tank', name: 'Battle Tank', role: 'Vehicle', icon: 'TNK',
      desc: 'Balanced main battle tank. The backbone of every push.',
      cost: 400, time: 7.5, hp: 345, speed: 68, radius: 14, range: 176, damage: 34, cooldown: 1.2,
      projSpeed: 580, aggro: 245, sx: 1.4, sy: 1.4, color: '#d3e7f5',
      mult: { inf: 1.0, veh: 1.0, bld: 0.95 }, req: ['factory'], hotkey: 3,
    },
    siege: {
      id: 'siege', name: 'Siege Mortar', role: 'Vehicle', icon: 'MTR',
      desc: 'Long-range splash artillery. Crushes structures and clumps; protect it.',
      cost: 650, time: 10, hp: 262, speed: 40, radius: 15, range: 322, minRange: 70, damage: 95, cooldown: 3.1,
      projSpeed: 300, aggro: 320, splash: 40, sx: 1.6, sy: 1.6, color: '#ffc27d',
      mult: { inf: 0.55, veh: 1.25, bld: 1.9 }, req: ['factory', 'tech'], hotkey: 4,
    },
    lancer: {
      id: 'lancer', name: 'Lancer', role: 'Vehicle', icon: 'LNC',
      desc: 'Beam tank. An instant-hit particle lance shreds armour, structures and aircraft; requires a Tech Lab.',
      cost: 800, time: 11, hp: 300, speed: 62, radius: 14, range: 212, damage: 58, cooldown: 2.2,
      projSpeed: 0, beam: true, aggro: 270, sx: 1.45, sy: 1.45, color: '#9fe9ff', antiAir: true,
      mult: { inf: 0.75, veh: 1.25, bld: 1.2, air: 1.0 }, req: ['factory', 'tech'],
    },
    incinerator: {
      id: 'incinerator', name: 'Incinerator', role: 'Infantry', icon: 'FLM',
      desc: 'Crimson flame trooper. Torches infantry and clumps at short range; fragile.',
      cost: 240, time: 5, hp: 108, speed: 54, radius: 8, range: 112, damage: 12, cooldown: 0.4,
      projSpeed: 330, aggro: 195, splash: 28, sx: 1.25, sy: 1.25, color: '#ffb066',
      mult: { inf: 1.55, veh: 0.8, bld: 0.95 }, req: [],
    },
    juggernaut: {
      id: 'juggernaut', name: 'Juggernaut', role: 'Vehicle', icon: 'JGR',
      desc: 'Crimson heavy assault tank. Slow, thick-skinned and hard-hitting.',
      cost: 900, time: 10, hp: 620, speed: 42, radius: 17, range: 200, damage: 60, cooldown: 2.0,
      projSpeed: 520, aggro: 265, sx: 1.7, sy: 1.7, color: '#ffd0a0',
      mult: { inf: 1.0, veh: 1.15, bld: 1.15 }, req: [],
    },
    cutter: {
      id: 'cutter', name: 'Patrol Cutter', role: 'Navy', icon: 'CUT',
      desc: 'Fast river and coastal patrol boat. Strafes shore targets and skirmishes with enemy craft.',
      cost: 450, time: 5.5, hp: 240, speed: 92, radius: 16, range: 210, damage: 18, cooldown: 0.7,
      projSpeed: 620, aggro: 235, sx: 1.55, sy: 1.55, color: '#a8e6ff', naval: true,
      mult: { inf: 0.55, veh: 1.0, bld: 0.65 }, req: ['drydock'],
    },
    destroyer: {
      id: 'destroyer', name: 'Destroyer', role: 'Navy', icon: 'DSR',
      desc: 'Capital ship with a long-range main battery and anti-air missiles. The anchor of any fleet.',
      cost: 1100, time: 11, hp: 680, speed: 58, radius: 23, range: 280, damage: 55, cooldown: 1.8,
      projSpeed: 480, aggro: 300, splash: 24, sx: 2.0, sy: 2.0, color: '#b5edff', naval: true, antiAir: true,
      mult: { inf: 0.8, veh: 1.3, bld: 1.15, air: 1.05 }, req: ['drydock'],
    },
    kestrel: {
      id: 'kestrel', name: 'Kestrel', role: 'Air', icon: 'KST',
      desc: 'Air-superiority fighter. Fast and deadly against other aircraft; light strafing against ground targets.',
      cost: 600, time: 8, hp: 160, speed: 200, radius: 14, range: 170, damage: 24, cooldown: 0.55,
      projSpeed: 840, aggro: 235, sx: 1.3, sy: 1.3, color: '#d9f6ff', flying: true, antiAir: true,
      mult: { inf: 0.55, veh: 0.45, bld: 0.25, air: 1.6 }, req: ['airbase'],
    },
    bomber: {
      id: 'bomber', name: 'Raven Bomber', role: 'Air', icon: 'BMR',
      desc: 'Heavy bomber. Lays splash bombs on ships, armour and buildings; defenceless against fighters.',
      cost: 900, time: 11, hp: 260, speed: 120, radius: 19, range: 165, damage: 85, cooldown: 2.9,
      projSpeed: 330, aggro: 195, splash: 55, sx: 1.75, sy: 1.75, color: '#ffd9a0', flying: true, airToGround: true,
      mult: { inf: 1.1, veh: 1.25, bld: 1.9, air: 0 }, req: ['airbase'],
    },
    harvester: {
      id: 'harvester', name: 'Ore Harvester', role: 'Support', icon: 'HRV',
      desc: 'Automated. Mines ore and returns it to a Refinery; does not fight.',
      cost: 0, time: 0, hp: 450, speed: 54, radius: 16, range: 0, damage: 0, cooldown: 0,
      projSpeed: 0, aggro: 0, sx: 1.7, sy: 1.7, color: '#ffe6a8',
      mult: { inf: 0, veh: 0, bld: 0 }, req: [], hotkey: 0, support: true,
    },
  };
  const UNIT_ORDER = ['rifle', 'rocket', 'buggy', 'tank', 'siege', 'lancer', 'incinerator', 'juggernaut', 'cutter', 'destroyer', 'kestrel', 'bomber'];
  const UNIT_GROUPS = [
    { id: 'infantry', label: 'Infantry', items: ['rifle', 'rocket'] },
    { id: 'vehicles', label: 'Vehicles', items: ['buggy', 'tank', 'siege', 'lancer'] },
  ];

  // ---------------------------------------------------------------------------
  // Buildings
  // ---------------------------------------------------------------------------
  const BUILDINGS = {
    hq: {
      id: 'hq', name: 'Command Post', icon: 'HQ', desc: 'Your seat of command. If it is destroyed, the battle is lost.',
      cost: 0, time: 0, hp: 1600, power: 0, size: 4, req: [], buildable: false,
    },
    power: {
      id: 'power', name: 'Power Plant', icon: 'PWR', desc: 'Supplies +110 power. Keep output ahead of demand.',
      cost: 350, time: 5.5, hp: 550, power: 110, size: 2, req: [], buildable: true,
    },
    refinery: {
      id: 'refinery', name: 'Ore Refinery', icon: 'REF', desc: 'Processes ore into credits and comes with an automated Harvester. Uses 30 power.',
      cost: 700, time: 9, hp: 900, power: -30, size: 3, req: [], buildable: true, spawns: ['harvester'],
    },
    barracks: {
      id: 'barracks', name: 'Barracks', icon: 'BRK', desc: 'Trains Riflemen and Rocket Troopers. Uses 20 power.',
      cost: 400, time: 6, hp: 700, power: -20, size: 2, req: [], buildable: true,
    },
    factory: {
      id: 'factory', name: 'War Factory', icon: 'FAC', desc: 'Builds vehicles. Requires a Refinery and Barracks. Uses 40 power.',
      cost: 900, time: 10, hp: 900, power: -40, size: 3, req: ['refinery', 'barracks'], buildable: true,
    },
    tech: {
      id: 'tech', name: 'Tech Lab', icon: 'LAB', desc: 'Unlocks Siege Mortars, Lancers, Arc Pylons and the Orbital Lance. Requires a War Factory. Uses 50 power.',
      cost: 1000, time: 12, hp: 700, power: -50, size: 2, req: ['factory'], buildable: true,
    },
    turret: {
      id: 'turret', name: 'Autocannon', icon: 'GUN', desc: 'Rapid anti-infantry / light-vehicle defence. Requires Barracks. Uses 15 power.',
      cost: 350, time: 5, hp: 520, power: -15, size: 2, req: ['barracks'], buildable: true, defense: true,
      weapon: { range: 195, damage: 20, cooldown: 0.55, projSpeed: 680, mult: { inf: 1.35, veh: 0.75, bld: 0.35 } },
    },
    rocket_turret: {
      id: 'rocket_turret', name: 'Rocket Battery', icon: 'MSL', desc: 'Long-range anti-armour and anti-air defence. Requires War Factory. Uses 25 power.',
      cost: 600, time: 7, hp: 560, power: -25, size: 2, req: ['factory'], buildable: true, defense: true,
      weapon: { range: 270, damage: 55, cooldown: 2.3, projSpeed: 420, antiAir: true, mult: { inf: 0.35, veh: 1.55, bld: 1.05, air: 1.1 } },
    },
    relay: {
      id: 'relay', name: 'Crimson Relay', icon: 'RLY', desc: 'Broadcasts the Directorate command net. Destroy every relay to break their grip.',
      cost: 0, time: 0, hp: 700, power: 0, size: 2, req: [], buildable: false, special: true,
    },
    arc: {
      id: 'arc', name: 'Arc Pylon', icon: 'ARC', desc: 'Chain-lightning defence; arcs between up to three targets, including aircraft. Requires a Tech Lab. Uses 30 power.',
      cost: 1000, time: 9, hp: 620, power: -30, size: 2, req: ['tech'], buildable: true, defense: true,
      weapon: { range: 230, damage: 42, cooldown: 1.7, antiAir: true, mult: { inf: 1.15, veh: 1.35, bld: 0.65, air: 1.0 }, chain: 3, chainRange: 96 },
    },
    drydock: {
      id: 'drydock', name: 'Drydock', icon: 'DRY', desc: 'Naval yard. Builds Patrol Cutters and Destroyers; must be placed on open water within range of your base. Uses 40 power.',
      cost: 1000, time: 12, hp: 800, power: -40, size: 3, req: ['factory', 'refinery'], buildable: true, waterOnly: true, roleLabel: 'NAVAL YARD',
    },
    airbase: {
      id: 'airbase', name: 'Airfield', icon: 'AIR', desc: 'Builds Kestrel fighters and Raven bombers. Requires a Tech Lab. Uses 30 power.',
      cost: 900, time: 11, hp: 700, power: -30, size: 3, req: ['factory', 'tech'], buildable: true, roleLabel: 'AIR BASE',
    },
    lance: {
      id: 'lance', name: 'Orbital Lance', icon: 'ION', desc: 'Superweapon. Charges 75s while powered, then fire it from the ready prompt (G). Uses 80 power. One only.',
      cost: 1800, time: 14, hp: 850, power: -80, size: 3, req: ['tech'], buildable: true, unique: true,
      superweapon: { kind: 'orbital', charge: 75, radius: 165, damage: 650, mult: { inf: 1.0, veh: 1.0, bld: 1.35 }, name: 'Orbital Lance' },
    },
    storm: {
      id: 'storm', name: 'Crimson Storm Array', icon: 'STM', desc: 'Crimson superweapon. Charges for 95s while powered, then hammers your base with lightning. Destroy it or drain its power.',
      cost: 0, time: 0, hp: 1100, power: 0, size: 3, req: [], buildable: false, unique: true, special: true,
      superweapon: { kind: 'storm', charge: 95, radius: 150, damage: 550, mult: { inf: 1.0, veh: 1.0, bld: 1.2 }, name: 'Storm Array' },
    },
  };
  const BUILD_GROUPS = [
    { id: 'base', label: 'Base', items: ['power', 'refinery', 'barracks', 'factory', 'tech', 'lance'] },
    { id: 'defense', label: 'Defense', items: ['turret', 'rocket_turret', 'arc'] },
    { id: 'infantry', label: 'Infantry', items: ['rifle', 'rocket'] },
    { id: 'vehicles', label: 'Vehicles', items: ['buggy', 'tank', 'siege', 'lancer'] },
    { id: 'airsea', label: 'Air & Sea', items: ['drydock', 'airbase', 'cutter', 'destroyer', 'kestrel', 'bomber'] },
  ];
  const BUILD_ORDER = BUILD_GROUPS.flatMap((g) => g.items);
  const BUILD_KEYS = ['Q', 'W', 'E', 'R', 'T', 'Y'];

  const POWER_RATE_LOW = 0.55;      // production speed multiplier when power is short
  const LOW_POWER_TURRET_MUL = 1.8; // cooldown multiplier when power is short
  const BUILD_RADIUS = 14;          // tiles from any owned building for placement
  const HARVEST_RATE = 22;          // ore per second
  const HARVEST_CARGO = 250;
  const UNLOAD_RATE = 180;          // credits per second
  const ORE_RADIUS = 2;             // tiles

  // ---------------------------------------------------------------------------
  // Five fronts — iconic theatre homages, original mission design.
  // ---------------------------------------------------------------------------
  const SCENES = [
    {
      id: 'bay', n: 1, name: 'Bay Dawn', place: 'San Francisco Bay', region: 'Pacific coast · Dawn',
      stars: 1, difficulty: 'Opening', accent: '#ffb35c', emblem: 'bridge',
      tagline: 'A foothold on the bay.',
      desc: 'The Crimson Directorate has seized the docks across the bay. Establish a base, build a War Factory and dismantle their forward command post before reinforcements dig in.',
      objectiveType: 'hq', objective: 'Destroy the Crimson forward HQ',
      brief: 'Commander, the Crimson forward command post sits east of the bay. Build a War Factory, mass armour and level it. Keep your own Command Post standing.',
      hints: ['Turn credits into an army, then push east. New units rally at the base front automatically.', 'Build a War Factory (Refinery + Barracks) for vehicles; a Tech Lab unlocks Lancers, Arc Pylons and the Orbital Lance.', 'Rocket Troopers crack armour. Select one of your buildings to repair (V) or sell (X). Control groups: Shift+1–9 assign/add, 1–9 recall.', 'The enemy never repairs. Hit power plants to slow their defences.'],
      startCredits: 4200, startTab: 'base',
      playerBuildings: ['hq', 'power', 'refinery', 'barracks', 'turret'],
      playerUnits: ['rifle', 'rifle', 'rifle', 'rocket'],
      enemyBuildings: ['hq', 'power', 'refinery', 'barracks', 'turret'],
      enemyUnits: ['rifle', 'rifle', 'rocket', 'buggy'],
      enemyHqScale: 0.9,
      enemyWaves: [
        { at: 55, units: { rifle: 2, buggy: 1 } },
        { at: 105, units: { rifle: 1, rocket: 1, tank: 1 } },
        { at: 160, units: { buggy: 1, tank: 1 } },
      ],
      reinforcements: [{ at: 70, units: { rifle: 2, tank: 1 } }],
      relayPositions: [],
      ore: [[16, 20, 2500], [6, 20, 2200], [29, 16, 3000], [27, 25, 2500], [48, 16, 2600]],
      water: [[0, 0, 24, 5], [26, 31, 30, 9], [51, 19, 5, 12]],
      landmark: { type: 'bridge', x: 31, y: 29, w: 9, h: 8 },
      road: [[18, 20, 10, 2], [26, 12, 2, 10], [26, 12, 18, 2]],
      theme: {
        ground: '#5c6a52', groundAlt: '#4e5c47', groundDark: '#3f4c3b', road: '#56595c', roadLine: '#cfc18f',
        plaza: '#777a76', water: '#2f6f8c', waterDeep: '#214f66', waterLight: '#62a7bc',
        roof: ['#8b6f5a', '#b08a63', '#5f6b78', '#7c5c4a'], foliage: '#3e5d3d', foliage2: '#50724a',
        accent: '#ffb35c', weather: 'none', light: 'dawn', haze: 'rgba(255,180,110,0.08)',
      },
    },
    {
      id: 'mall', n: 2, name: 'Liberty Mall', place: 'Washington, D.C.', region: 'Capital district · Overcast',
      stars: 2, difficulty: 'Standard', accent: '#8fd0ff', emblem: 'obelisk',
      tagline: 'Hold the capital line.',
      desc: 'Crimson columns are pushing across the National Mall toward your Command Post. Hold the Reflecting Pool line while you build armour and take their staging base apart.',
      objectiveType: 'hq', objective: 'Destroy the Crimson staging HQ',
      brief: 'They want the capital and they are coming through you. Hold the line at the mall, keep your Command Post alive, then break their staging HQ to the east.',
      hints: ['The central corridor is open ground — flank through it.', 'Crimson Incinerators burn clumped infantry; keep your squads spread or hit them from range.', 'Use A + click (or Attack Move on touch) so your army fights on the way; reinforcements arrive as the battle lengthens.'],
      startCredits: 4600, startTab: 'base',
      playerBuildings: ['hq', 'power', 'power', 'refinery', 'barracks', 'factory', 'turret'],
      playerUnits: ['rifle', 'rifle', 'rifle', 'rocket', 'rocket', 'tank'],
      enemyBuildings: ['hq', 'power', 'power', 'refinery', 'barracks', 'factory', 'turret', 'turret', 'rocket_turret'],
      enemyUnits: ['rifle', 'rifle', 'rifle', 'rocket', 'rocket', 'buggy', 'buggy', 'tank', 'tank', 'incinerator', 'incinerator'],
      enemyHqScale: 1.0,
      enemyWaves: [
        { at: 35, units: { rifle: 3, buggy: 2 } },
        { at: 75, units: { rifle: 2, rocket: 2, tank: 1 } },
        { at: 115, units: { buggy: 2, tank: 2 } },
        { at: 160, units: { rifle: 3, rocket: 2, tank: 2, incinerator: 2 } },
      ],
      reinforcements: [{ at: 55, units: { rifle: 2, rocket: 2 } }, { at: 120, units: { tank: 2 } }],
      relayPositions: [],
      ore: [[17, 20, 2500], [6, 20, 2200], [29, 16, 3000], [27, 25, 2500], [48, 16, 2800]],
      water: [[26, 33, 30, 7], [51, 19, 5, 14]],
      landmark: { type: 'mall', x: 29, y: 20, w: 11, h: 9 },
      road: [[22, 26, 8, 2], [27, 14, 2, 12], [27, 14, 14, 2]],
      theme: {
        ground: '#6c7857', groundAlt: '#5f6d4e', groundDark: '#4c5a3f', road: '#5a5c5e', roadLine: '#d0c8ae',
        plaza: '#c2bca8', water: '#3a7895', waterDeep: '#285870', waterLight: '#7fb4c7',
        roof: ['#d8d2c1', '#bfc2b7', '#8e9a8c', '#a6a08f'], foliage: '#44653f', foliage2: '#587c4b',
        accent: '#8fd0ff', weather: 'rain', light: 'day', haze: 'rgba(160,200,220,0.04)',
      },
    },
    {
      id: 'tinsel', n: 3, name: 'Tinseltown', place: 'Hollywood Hills', region: 'Studio district · Sunset',
      stars: 3, difficulty: 'Hard', accent: '#ffc56b', emblem: 'reel',
      tagline: 'Cut the broadcast.',
      desc: 'Three Crimson Relay Towers are jamming the free networks from the old studio lots. Their HQ is too dug in to storm directly — destroy all three relays to break the signal.',
      objectiveType: 'relays', objective: 'Destroy all Crimson Relay Towers',
      brief: 'Those relays are jamming every free channel on the coast. Smoke all three. Expect armour on the boulevard — get your own tanks and Rocket Troopers into the fight.',
      hints: ['The objective is the three red relay towers, not the HQ.', 'Late waves bring Incinerators and Juggernauts — meet them with Rocket Troopers, Lancers or Battle Tanks, not clumped infantry.', 'Enemy power plants feed their defences — hitting them can blunt the base. A Tech Lab unlocks Lancers and Siege Mortars.', 'Relays sit on the north, east and south edges of the Crimson quarter. Sweep them one at a time with reinforcements.'],
      startCredits: 5000, startTab: 'vehicles',
      playerBuildings: ['hq', 'power', 'power', 'refinery', 'barracks', 'factory', 'turret', 'turret'],
      playerUnits: ['rifle', 'rifle', 'rifle', 'rocket', 'rocket', 'buggy', 'buggy', 'tank', 'tank'],
      enemyBuildings: ['hq', 'power', 'power', 'refinery', 'barracks', 'factory', 'tech', 'turret', 'turret', 'rocket_turret'],
      enemyUnits: ['rifle', 'rifle', 'rifle', 'rocket', 'rocket', 'rocket', 'buggy', 'buggy', 'tank', 'tank'],
      enemyHqScale: 1.0,
      enemyWaves: [
        { at: 35, units: { buggy: 2, rifle: 2 } },
        { at: 75, units: { rocket: 2, tank: 1 } },
        { at: 115, units: { buggy: 2, tank: 2 } },
        { at: 160, units: { rifle: 3, rocket: 2, tank: 2, incinerator: 2 } },
        { at: 205, units: { tank: 2, siege: 1, juggernaut: 1 } },
      ],
      reinforcements: [{ at: 50, units: { buggy: 2, tank: 1 } }, { at: 110, units: { rocket: 2, tank: 1 } }],
      relayPositions: [[36, 16], [47, 16], [43, 2]],
      ore: [[18, 20, 2500], [6, 20, 2200], [29, 16, 3000], [27, 25, 2500], [52, 16, 3000]],
      water: [[26, 33, 30, 7], [51, 19, 5, 14]],
      landmark: { type: 'studio', x: 28, y: 20, w: 12, h: 9 },
      road: [[22, 27, 8, 2], [27, 13, 2, 14], [27, 13, 14, 2]],
      theme: {
        ground: '#b1976d', groundAlt: '#a1865c', groundDark: '#836c4b', road: '#6b635a', roadLine: '#e5c98f',
        plaza: '#c8b08a', water: '#3f7e93', waterDeep: '#2d5d70', waterLight: '#8bc3cf',
        roof: ['#c08f62', '#a97654', '#d9b382', '#8d6a52'], foliage: '#6b8040', foliage2: '#8a9c50',
        accent: '#ffc56b', weather: 'leaves', light: 'sunset', haze: 'rgba(255,150,90,0.1)',
      },
    },
    {
      id: 'paris', n: 4, name: 'City of Light', place: 'Paris, Seine', region: 'Île-de-France · Dusk',
      stars: 4, difficulty: 'Brutal', accent: '#ffd28a', emblem: 'tower',
      tagline: 'Break the iron ring.',
      desc: 'The Directorate has turned the Left Bank into a fortress. Their HQ is ringed by Rocket Batteries and armour. Crack the ring and drop their command post by the river.',
      objectiveType: 'hq', objective: 'Destroy the Crimson citadel HQ',
      brief: 'The Seine is their moat and the tower is their signal mast. Their HQ is behind layered Rocket Batteries — mass armour, bring mortar support and knock out the power grid first.',
      hints: ['Rocket Batteries shred tanks — bait them with cheap units or outrange them with Siege Mortars.', 'Your Drydock and Airfield are already standing: launch cutters, destroyers, Kestrels and Ravens to fight for the Seine and the sky.', 'The Crimson Storm Array charges beside their HQ. Destroy it or knock out enough power to stall it.', 'Crimson Rocket Troopers and Rocket Batteries hit aircraft — escort bombers with Kestrels and keep AA near your fleet.'],
      startCredits: 5200, startTab: 'airsea',
      playerBuildings: ['hq', 'power', 'power', 'power', 'refinery', 'barracks', 'factory', 'tech', 'drydock', 'airbase', 'turret', 'turret'],
      playerUnits: ['rifle', 'rifle', 'rifle', 'rocket', 'rocket', 'tank', 'tank', 'siege', 'cutter', 'kestrel'],
      enemyBuildings: ['hq', 'power', 'power', 'power', 'power', 'refinery', 'barracks', 'factory', 'tech', 'arc', 'storm', 'drydock', 'airbase', 'turret', 'turret', 'turret', 'rocket_turret', 'rocket_turret'],
      enemyUnits: ['rifle', 'rifle', 'rifle', 'rocket', 'rocket', 'buggy', 'buggy', 'tank', 'tank', 'tank', 'siege', 'incinerator', 'incinerator', 'juggernaut'],
      enemyHqScale: 1.15,
      enemyWaves: [
        { at: 40, units: { rifle: 2, buggy: 2, tank: 1 } },
        { at: 85, units: { rocket: 2, tank: 2, cutter: 1, kestrel: 1 } },
        { at: 130, units: { buggy: 3, tank: 2, incinerator: 2 } },
        { at: 175, units: { rifle: 3, rocket: 2, tank: 2, juggernaut: 1, destroyer: 1, bomber: 1 } },
        { at: 225, units: { tank: 2, siege: 1, juggernaut: 1 } },
      ],
      reinforcements: [{ at: 60, units: { tank: 2, rocket: 2 } }, { at: 130, units: { tank: 2, siege: 1 } }],
      relayPositions: [],
      ore: [[18, 20, 2500], [6, 20, 2200], [29, 16, 3000], [27, 25, 2500], [48, 16, 2800], [6, 13, 2000]],
      water: [[0, 9, 24, 3], [26, 33, 30, 7], [51, 19, 5, 14]],
      landmark: { type: 'tower', x: 30, y: 19, w: 7, h: 11 },
      road: [[22, 26, 8, 2], [27, 13, 2, 13], [27, 13, 14, 2]],
      theme: {
        ground: '#7e8a6c', groundAlt: '#717d60', groundDark: '#5e6a50', road: '#636260', roadLine: '#d6c9ac',
        plaza: '#c9bea9', water: '#3a6f88', waterDeep: '#28566e', waterLight: '#7eb1c4',
        roof: ['#c8c1b2', '#aab0b4', '#9c8b7d', '#d8cfbc'], foliage: '#547043', foliage2: '#667f50',
        accent: '#ffd28a', weather: 'leaves', light: 'dusk', haze: 'rgba(180,160,210,0.07)',
      },
    },
    {
      id: 'moscow', n: 5, name: 'Red Square', place: 'Moscow, Kremlin', region: 'Winter front · Snowfall',
      stars: 5, difficulty: 'Legendary', accent: '#ff8f8f', emblem: 'dome',
      tagline: 'End the Directorate.',
      desc: 'The Crimson High Command is dug in behind the Kremlin wall. Every road is mined with firepower and the snow hides their columns. Bring everything you have and finish this.',
      objectiveType: 'hq', objective: 'Destroy the Crimson High Command',
      brief: 'This is the last door. Their High Command is reinforced and the perimeter bristles with Rocket Batteries. Build heavy, shield your Siege Mortars and break the wall before their armour rolls over you.',
      hints: ['Build extra Power Plants early — a low-power base loses fights and stalls your Orbital Lance.', 'Your Orbital Lance starts charging at once. Fire it with G or the ready prompt when the enemy deathball gathers.', 'Your Drydock and Airfield start ready: use destroyers and Ravens against Crimson cutters, Kestrels and late air raids.', 'Their Storm Array charges beside the High Command; destroy it or hit power to stall the countdown.'],
      startCredits: 5000, startTab: 'airsea',
      playerBuildings: ['hq', 'power', 'power', 'power', 'power', 'refinery', 'barracks', 'factory', 'tech', 'arc', 'lance', 'drydock', 'airbase', 'turret', 'turret', 'rocket_turret'],
      playerUnits: ['rifle', 'rifle', 'rifle', 'rifle', 'rocket', 'rocket', 'rocket', 'tank', 'tank', 'tank', 'siege', 'destroyer', 'bomber'],
      enemyBuildings: ['hq', 'power', 'power', 'power', 'power', 'refinery', 'barracks', 'factory', 'tech', 'arc', 'storm', 'drydock', 'airbase', 'turret', 'turret', 'turret', 'rocket_turret', 'rocket_turret', 'rocket_turret'],
      enemyUnits: ['rifle', 'rifle', 'rifle', 'rifle', 'rocket', 'rocket', 'rocket', 'buggy', 'buggy', 'tank', 'tank', 'tank', 'tank', 'siege', 'siege', 'incinerator', 'juggernaut'],
      enemyHqScale: 1.3,
      enemyWaves: [
        { at: 35, units: { rifle: 3, buggy: 2, tank: 1 } },
        { at: 75, units: { rocket: 2, tank: 2, cutter: 1, kestrel: 1 } },
        { at: 115, units: { rifle: 3, rocket: 2, tank: 2, incinerator: 2 } },
        { at: 160, units: { buggy: 2, tank: 3, juggernaut: 1, destroyer: 1, bomber: 1 } },
        { at: 205, units: { rocket: 2, tank: 2, siege: 1, juggernaut: 1 } },
        { at: 255, units: { tank: 3, siege: 1, juggernaut: 1, cutter: 2, kestrel: 1 } },
      ],
      reinforcements: [{ at: 55, units: { tank: 2, rocket: 2 } }, { at: 120, units: { tank: 2, siege: 1 } }, { at: 190, units: { tank: 2, rocket: 2 } }],
      relayPositions: [],
      ore: [[18, 20, 2500], [6, 20, 2200], [29, 16, 3000], [27, 25, 2500], [48, 17, 2800], [6, 13, 2000]],
      water: [[26, 33, 30, 7], [51, 19, 5, 14]],
      landmark: { type: 'kremlin', x: 29, y: 20, w: 11, h: 9 },
      road: [[22, 26, 8, 2], [27, 12, 2, 14], [27, 12, 14, 2]],
      theme: {
        ground: '#d9dfe6', groundAlt: '#cbd4dd', groundDark: '#b6c2ce', road: '#6e757d', roadLine: '#e8eef2',
        plaza: '#aeb6bf', water: '#7fa7ba', waterDeep: '#5f889c', waterLight: '#c9e2ea',
        roof: ['#8d99a4', '#a5b0ba', '#7b8792', '#bcc5cc'], foliage: '#3f5a51', foliage2: '#547065',
        accent: '#ff8f8f', weather: 'snow', light: 'night', haze: 'rgba(200,220,240,0.1)',
      },
    },
  ];

  const SAVE_DEFAULT = {
    version: 1, missionsCleared: [false, false, false, false, false],
    bestTimes: {}, muted: false, speed: 1, lastScene: 0,
  };

  window.CP = window.CP || {};
  window.CP.data = {
    TILE, MAP_W, MAP_H, WORLD_W, WORLD_H, VIEW_W, VIEW_H, SAVE_KEY, SPEEDS,
    PLAYER, ENEMY, TEAM, BASE_ANCHOR, BASE_CLEAR, CORRIDOR, BASE_LAYOUT,
    UNITS, UNIT_ORDER, UNIT_GROUPS, BUILDINGS, BUILD_GROUPS, BUILD_ORDER, BUILD_KEYS,
    POWER_RATE_LOW, LOW_POWER_TURRET_MUL, BUILD_RADIUS, HARVEST_RATE, HARVEST_CARGO,
    UNLOAD_RATE, ORE_RADIUS, SCENES, SAVE_DEFAULT,
  };
})();
