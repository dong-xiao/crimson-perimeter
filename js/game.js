/* Crimson Perimeter — original real-time command game.
   Procedural terrain, units and UI. No third-party assets, names or code. */
(() => {
  'use strict';
  const D = window.CP.data;
  const A = window.CP.audio;
  const {
    TILE, MAP_W, MAP_H, WORLD_W, WORLD_H, VIEW_W, VIEW_H, SAVE_KEY, SPEEDS,
    PLAYER, ENEMY, TEAM, BASE_ANCHOR, BASE_CLEAR, CORRIDOR, BASE_LAYOUT,
    UNITS, UNIT_GROUPS, BUILDINGS, BUILD_GROUPS, BUILD_ORDER, BUILD_KEYS,
    POWER_RATE_LOW, LOW_POWER_TURRET_MUL, BUILD_RADIUS, HARVEST_RATE, HARVEST_CARGO,
    UNLOAD_RATE, ORE_RADIUS, SCENES, SAVE_DEFAULT,
  } = D;

  const $id = (id) => document.getElementById(id);
  const canvas = $id('game');
  const ctx = canvas.getContext('2d');
  let bloomCanvas = null, bloomCtx = null;
  const minimap = $id('minimap');
  const mctx = minimap.getContext('2d');
  const missionDialog = $id('missionDialog');
  const guideDialog = $id('guideDialog');
  const commandDeck = $id('commandDeck');
  const hudTop = $id('hudTop');
  const pauseOverlay = $id('pauseOverlay');
  const resultOverlay = $id('resultOverlay');
  const titlePrompt = $id('titlePrompt');
  const toastEl = $id('toast');
  const MONO = 'ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace';
  const UI = '"Avenir Next", "Segoe UI", "Helvetica Neue", Helvetica, Arial, sans-serif';
  const DISP = 'Baskerville, "Palatino Linotype", Palatino, Georgia, serif';
  const COARSE = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  const TAU = Math.PI * 2;

  // -------------------------------------------------------------------------
  // Small utilities
  // -------------------------------------------------------------------------
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function dist(x1, y1, x2, y2) { return Math.hypot(x2 - x1, y2 - y1); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const FONT = {
    mono: (px, w) => `${w || 700} ${px}px ${MONO}`,
    ui: (px, w) => `${w || 700} ${px}px ${UI}`,
    disp: (px, w) => `${w || 700} ${px}px ${DISP}`,
  };
  function fmtTime(sec) {
    sec = Math.max(0, Math.round(sec || 0));
    const m = Math.floor(sec / 60), s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  function fmtNum(n) { return Math.floor(n || 0).toLocaleString('en-US'); }
  function fmtDuration(sec) { return `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`; }
  function idFor() { return ++G.nextId; }

  // -------------------------------------------------------------------------
  // Save
  // -------------------------------------------------------------------------
  function loadSave() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (_e) { s = null; }
    const out = { ...SAVE_DEFAULT, ...(s || {}) };
    out.missionsCleared = Array.isArray(out.missionsCleared) && out.missionsCleared.length === SCENES.length
      ? out.missionsCleared.map(Boolean) : [false, false, false, false, false];
    out.bestTimes = out.bestTimes && typeof out.bestTimes === 'object' ? out.bestTimes : {};
    out.lastScene = clamp(Number(out.lastScene) || 0, 0, SCENES.length - 1);
    out.speed = SPEEDS.some((sp) => sp.value === Number(out.speed)) ? Number(out.speed) : 1;
    out.muted = !!out.muted;
    out.version = 1;
    return out;
  }
  function persist() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (_e) { /* storage may be unavailable */ }
  }
  function unlockedScene(index) { return index === 0 || !!SAVE.missionsCleared[index - 1] || !!SAVE.missionsCleared[index]; }

  // -------------------------------------------------------------------------
  // State
  // -------------------------------------------------------------------------
  let G = null;
  let SAVE = null;
  function createState() {
    return {
      state: 'title', sceneIndex: 0, scene: null, time: 0, speed: SAVE.speed || 1, paused: false,
      credits: 0, camera: { x: 0, y: 0 }, units: [], buildings: [], projectiles: [], effects: [],
      ore: [], nextId: 0, selection: { unitIds: new Set(), buildingId: null },
      placing: null, attackMove: false, hover: { x: 0, y: 0, active: false, valid: false, tx: 0, ty: 0 },
      pointer: { x: 0, y: 0, inside: false, type: 'mouse' },
      drag: null, keys: new Set(), prod: { infantry: { queue: [], progress: 0 }, vehicles: { queue: [], progress: 0 }, naval: { queue: [], progress: 0 }, air: { queue: [], progress: 0 } },
      tab: 'base', waves: [], waveIndex: 0, stats: { kills: 0, lost: 0, bldLost: 0, built: 0, structures: 0, ore: 0 },
      result: null, toastUntil: 0, ui: {}, dialogOpen: false, autoPause: true, started: false,
      weather: [], attackMoveMode: false, buildBlock: new Int16Array(MAP_W * MAP_H), pathRng: 1,
      groups: {}, superTargeting: null, screenFlash: 0, screenFlashColor: '#d9f7ff', shake: 0, decals: [], wrecks: [], lastThunder: -99,
      reinforcementsQueue: [], lastBaseAlert: -99, lastHarvesterAlert: -99, lowPowerPrev: false, commsSerial: 0,
    };
  }

  let MAP = null;
  let toastTimer = null;
  let pointerClient = { x: 0, y: 0, sx: 0, sy: 0, inside: false };
  let cameraDrag = null; // { type: 'pan'|'box'|'touch'|'edge', ... }
  let uiAccum = 0;
  let ambAccum = 0;
  let clock = performance.now();
  let autoPauseOnHide = true;
  let uiCache = {};
  let lastFocus = null;
  let guideOrigin = null;
  let missionStarting = false;
  let suppressMissionCloseUntil = 0;
  let currentSceneSelection = 0;

  // -------------------------------------------------------------------------
  // Coordinates / tiles
  // -------------------------------------------------------------------------
  const idx = (tx, ty) => ty * MAP_W + tx;
  const inMap = (tx, ty) => tx >= 0 && ty >= 0 && tx < MAP_W && ty < MAP_H;
  function tileOf(x, y) { return { tx: Math.floor(x / TILE), ty: Math.floor(y / TILE) }; }
  function tileCenter(tx, ty) { return { x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 }; }
  function isStaticBlocked(tx, ty) { return !inMap(tx, ty) || !!(MAP && MAP.blocked[idx(tx, ty)]); }
  function isWalkable(tx, ty) { return inMap(tx, ty) && MAP && !MAP.blocked[idx(tx, ty)] && G.buildBlock[idx(tx, ty)] === 0; }
  function isWalkableWorld(x, y) { return isWalkable(Math.floor(x / TILE), Math.floor(y / TILE)); }
  function isWaterTile(tx, ty) { return inMap(tx, ty) && !!(MAP && MAP.water && MAP.water[idx(tx, ty)]); }
  function isOpenWater(tx, ty) { return isWaterTile(tx, ty) && G.buildBlock[idx(tx, ty)] === 0; }
  function isOpenWaterWorld(x, y) { return isOpenWater(Math.floor(x / TILE), Math.floor(y / TILE)); }
  function isWaterWorld(x, y) { return isWaterTile(Math.floor(x / TILE), Math.floor(y / TILE)); }
  function markBuildingTiles(b, value) {
    for (let y = b.ty; y < b.ty + b.size; y++) for (let x = b.tx; x < b.tx + b.size; x++) {
      if (inMap(x, y)) G.buildBlock[idx(x, y)] = value ? b.id : 0;
    }
  }
  function clampCamera() {
    G.camera.x = clamp(G.camera.x, 0, WORLD_W - VIEW_W);
    G.camera.y = clamp(G.camera.y, 0, WORLD_H - VIEW_H);
  }
  function centerCamera(x, y, bias = 0.56) {
    G.camera.x = clamp(x - VIEW_W / 2, 0, WORLD_W - VIEW_W);
    G.camera.y = clamp(y - VIEW_H * bias, 0, WORLD_H - VIEW_H);
  }
  function centerBase() {
    if (!G.scene) return;
    const hq = G.buildings.find((b) => b.owner === PLAYER && b.type === 'hq' && !b.dead);
    if (hq) centerCamera(hq.x, hq.y, 0.52);
  }
  function nearBaseClear(tx, ty, pad = 0) {
    const c = BASE_CLEAR.player, e = BASE_CLEAR.enemy;
    const inRect = (r) => tx >= r.x - pad && tx < r.x + r.w + pad && ty >= r.y - pad && ty < r.y + r.h + pad;
    return inRect(c) || inRect(e);
  }
  function inRect(x, y, r) { return x >= r.x && y >= r.y && x <= r.x + r.w && y <= r.y + r.h; }
  function rectsOverlap(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
  function pointToRectDist(px, py, r) {
    const dx = Math.max(r.x - px, 0, px - (r.x + r.w));
    const dy = Math.max(r.y - py, 0, py - (r.y + r.h));
    return Math.hypot(dx, dy);
  }

  // -------------------------------------------------------------------------
  // Colour helpers / terrain
  // -------------------------------------------------------------------------
  function hexRgb(hex) {
    if (!hex || hex[0] !== '#') return [128, 128, 128];
    let h = hex.slice(1); if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgba(hex, a) { const [r, g, b] = hexRgb(hex); return `rgba(${r},${g},${b},${a})`; }
  function mix(hexA, hexB, t) {
    const a = hexRgb(hexA), b = hexRgb(hexB);
    return `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;
  }
  function rr(c, x, y, w, h, r) {
    const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    c.beginPath();
    c.moveTo(x + rad, y); c.arcTo(x + w, y, x + w, y + h, rad); c.arcTo(x + w, y + h, x, y + h, rad);
    c.arcTo(x, y + h, x, y, rad); c.arcTo(x, y, x + w, y, rad); c.closePath();
  }
  function fillRR(c, x, y, w, h, r, fill) { rr(c, x, y, w, h, r); c.fillStyle = fill; c.fill(); }
  function strokeRR(c, x, y, w, h, r, stroke, lw) { rr(c, x, y, w, h, r); c.strokeStyle = stroke; c.lineWidth = lw || 1; c.stroke(); }

  function treePositions(scene, blocked, props, rng, roadRects, oreAreas) {
    const list = [];
    for (let i = 0; i < 140; i++) {
      const tx = 1 + Math.floor(rng() * (MAP_W - 2)), ty = 1 + Math.floor(rng() * (MAP_H - 2));
      if (isBaseClearTile(tx, ty, 0) || blocked[idx(tx, ty)]) continue;
      if (tx >= CORRIDOR.x - 1 && tx < CORRIDOR.x + CORRIDOR.w + 1 && ty > 19) continue;
      if (roadRects.some((r) => tx >= r.x - 1 && tx < r.x + r.w + 1 && ty >= r.y - 1 && ty < r.y + r.h + 1)) continue;
      if (oreAreas.some((o) => Math.hypot(tx - o.x, ty - o.y) < ORE_RADIUS + 2)) continue;
      if (props.some((p) => tx >= p.x - 1 && tx < p.x + p.w + 1 && ty >= p.y - 1 && ty < p.y + p.h + 1)) continue;
      list.push({ x: tx * TILE + TILE / 2 + (rng() - 0.5) * 18, y: ty * TILE + TILE / 2 + (rng() - 0.5) * 18, r: 8 + rng() * 8, seed: rng(), snow: scene.id === 'moscow', palm: scene.id === 'tinsel' && rng() < 0.55 });
    }
    return list;
  }
  function isBaseClearTile(tx, ty, pad = 0) {
    return [BASE_CLEAR.player, BASE_CLEAR.enemy].some((r) => tx >= r.x - pad && tx < r.x + r.w + pad && ty >= r.y - pad && ty < r.y + r.h + pad);
  }
  function makeMap(scene) {
    const rng = mulberry32(hashStr(scene.id) ^ 0x5bd1e995);
    const blocked = new Uint8Array(MAP_W * MAP_H);
    const waterRects = (scene.water || []).map(([x, y, w, h]) => ({ x, y, w, h }));
    const water = new Uint8Array(MAP_W * MAP_H);
    for (const r of waterRects) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (inMap(x, y)) water[idx(x, y)] = 1;
    const roadRects = (scene.road || []).map(([x, y, w, h]) => ({ x, y, w, h }));
    const landmark = scene.landmark;
    const oreAreas = scene.ore.map(([x, y]) => ({ x, y }));
    // water blocks tiles
    for (const r of waterRects) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (inMap(x, y) && !isBaseClearTile(x, y)) blocked[idx(x, y)] = 1;
    // landmark blocks its footprint
    if (landmark) for (let y = landmark.y; y < landmark.y + landmark.h; y++) for (let x = landmark.x; x < landmark.x + landmark.w; x++) if (inMap(x, y) && !isBaseClearTile(x, y)) blocked[idx(x, y)] = 1;
    // city blocks in the two open flank regions
    const props = [];
    const regions = [{ x: 0, y: 0, w: 24, h: 17 }, { x: 35, y: 19, w: 20, h: 20 }];
    function canPlace(x, y, w, h) {
      if (x < 1 || y < 1 || x + w > MAP_W - 1 || y + h > MAP_H - 1) return false;
      const rect = { x, y, w, h };
      if (isBaseClearTile(x, y, 1) || isBaseClearTile(x + w - 1, y + h - 1, 1)) return false;
      for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) {
        if (blocked[idx(xx, yy)]) return false;
        if (xx >= CORRIDOR.x - 1 && xx < CORRIDOR.x + CORRIDOR.w + 1) return false;
      }
      if (props.some((p) => rectsOverlap(rect, { x: p.x - 1, y: p.y - 1, w: p.w + 2, h: p.h + 2 }))) return false;
      if (waterRects.some((r) => rectsOverlap(rect, { x: r.x - 1, y: r.y - 1, w: r.w + 2, h: r.h + 2 }))) return false;
      if (landmark && rectsOverlap(rect, { x: landmark.x - 1, y: landmark.y - 1, w: landmark.w + 2, h: landmark.h + 2 })) return false;
      if (roadRects.some((r) => rectsOverlap(rect, { x: r.x - 1, y: r.y - 1, w: r.w + 2, h: r.h + 2 }))) return false;
      if (oreAreas.some((o) => x < o.x + ORE_RADIUS + 3 && x + w > o.x - ORE_RADIUS - 3 && y < o.y + ORE_RADIUS + 3 && y + h > o.y - ORE_RADIUS - 3)) return false;
      return true;
    }
    const roofColors = scene.theme.roof;
    for (const reg of regions) {
      const target = reg.x === 0 ? 14 : 12;
      for (let i = 0; i < target; i++) {
        for (let tries = 0; tries < 18; tries++) {
          const w = 2 + Math.floor(rng() * 3), h = 2 + Math.floor(rng() * 3);
          const x = reg.x + 1 + Math.floor(rng() * Math.max(1, reg.w - w - 2));
          const y = reg.y + 1 + Math.floor(rng() * Math.max(1, reg.h - h - 2));
          if (!canPlace(x, y, w, h)) continue;
          const prop = { x, y, w, h, seed: Math.floor(rng() * 1e9), roof: roofColors[Math.floor(rng() * roofColors.length)], detail: Math.floor(rng() * 4), style: rng() < 0.28 ? 'courtyard' : 'block' };
          props.push(prop);
          for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) blocked[idx(xx, yy)] = 1;
          break;
        }
      }
    }
    const trees = treePositions(scene, blocked, props, rng, roadRects, oreAreas);
    // Base clear relaxation (in case a scene rect ever collides): keep base pads buildable.
    for (const r of [BASE_CLEAR.player, BASE_CLEAR.enemy]) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (inMap(x, y)) blocked[idx(x, y)] = 0;

    // ---- bake terrain ----
    const cv = document.createElement('canvas'); cv.width = WORLD_W; cv.height = WORLD_H;
    const c = cv.getContext('2d');
    const th = scene.theme;
    c.fillStyle = th.ground; c.fillRect(0, 0, WORLD_W, WORLD_H);
    // subtle mottled ground + soft terrain patches
    for (let i = 0; i < 46; i++) {
      const gx = rng() * WORLD_W, gy = rng() * WORLD_H, gr0 = 70 + rng() * 170;
      const pg = c.createRadialGradient(gx, gy, 0, gx, gy, gr0);
      pg.addColorStop(0, rgba(rng() < 0.5 ? th.groundAlt : th.groundDark, 0.16)); pg.addColorStop(1, rgba(th.ground, 0));
      c.fillStyle = pg; c.fillRect(gx - gr0, gy - gr0, gr0 * 2, gr0 * 2);
    }
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
      const n = rng();
      if (n < 0.22) { c.fillStyle = n < 0.09 ? rgba(th.groundAlt, 0.24) : rgba(th.groundDark, 0.12 + n * 0.12); c.fillRect(x * TILE, y * TILE, TILE, TILE); }
      if (n > 0.78) { c.fillStyle = rgba(th.groundDark, 0.16); c.fillRect(x * TILE + Math.floor(rng() * 20) + 4, y * TILE + Math.floor(rng() * 20) + 4, 3 + Math.floor(rng() * 5), 2 + Math.floor(rng() * 4)); }
      if (n < 0.06) { c.fillStyle = rgba(th.foliage, 0.16); c.beginPath(); c.arc(x * TILE + rng() * TILE, y * TILE + rng() * TILE, 2 + rng() * 3, 0, TAU); c.fill(); }
    }
    drawBasePads(c, th, scene);
    // soft light pools
    const gr = c.createRadialGradient(WORLD_W * 0.3, WORLD_H * 0.35, 80, WORLD_W * 0.3, WORLD_H * 0.35, 700);
    gr.addColorStop(0, 'rgba(255,236,190,0.07)'); gr.addColorStop(1, 'rgba(255,236,190,0)'); c.fillStyle = gr; c.fillRect(0, 0, WORLD_W, WORLD_H);
    // roads
    for (const r of roadRects) {
      const px = r.x * TILE, py = r.y * TILE, pw = r.w * TILE, ph = r.h * TILE;
      c.fillStyle = 'rgba(20,24,26,0.32)'; c.fillRect(px - 4, py - 4, pw + 8, ph + 8);
      const rg = c.createLinearGradient(px, py, px + (r.w > r.h ? pw : 0), py + (r.h >= r.w ? ph : 0));
      rg.addColorStop(0, th.road); rg.addColorStop(1, mix(th.road, '#000000', 0.18));
      c.fillStyle = rg; c.fillRect(px, py, pw, ph);
      c.strokeStyle = 'rgba(230,220,196,0.22)'; c.lineWidth = 2;
      if (r.w >= r.h) { c.setLineDash([18, 16]); c.beginPath(); c.moveTo(px + 10, py + ph / 2); c.lineTo(px + pw - 10, py + ph / 2); c.stroke(); c.setLineDash([]); }
      else { c.setLineDash([18, 16]); c.beginPath(); c.moveTo(px + pw / 2, py + 10); c.lineTo(px + pw / 2, py + ph - 10); c.stroke(); c.setLineDash([]); }
      c.strokeStyle = 'rgba(240,230,200,0.18)'; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(px + 3, py + 3); c.lineTo(px + pw - 3, py + 3); c.moveTo(px + 3, py + ph - 3); c.lineTo(px + pw - 3, py + ph - 3); c.stroke();
    }
    // water
    for (const r of waterRects) drawWater(c, r, th, rng);
    // city blocks
    for (const p of props.sort((a, b) => a.y - b.y)) drawCityBlock(c, p, th, scene);
    // landmark
    if (landmark) drawLandmark(c, landmark, scene, rng);
    // trees
    for (const t of trees) drawTree(c, t, scene);
    // weather-melt / snow highlights on edges
    if (scene.id === 'moscow') drawSnowDust(c, rng);
    if (scene.id === 'bay' || scene.id === 'paris') drawHarborHaze(c, scene);

    // minimap base
    const mm = document.createElement('canvas'); mm.width = 176; mm.height = 126;
    const mc = mm.getContext('2d'); mc.drawImage(cv, 0, 0, 176, 126);
    mc.fillStyle = 'rgba(4,10,12,0.18)'; mc.fillRect(0, 0, 176, 126);
    // shoreline segments for animated surf
    const shore = [];
    for (let ty = 0; ty < MAP_H; ty++) for (let tx = 0; tx < MAP_W; tx++) {
      if (!water[idx(tx, ty)]) continue;
      const px = tx * TILE, py = ty * TILE;
      if (!isWaterTile(tx, ty - 1)) shore.push([px, py, px + TILE, py]);
      if (!isWaterTile(tx, ty + 1)) shore.push([px, py + TILE, px + TILE, py + TILE]);
      if (!isWaterTile(tx - 1, ty)) shore.push([px, py, px, py + TILE]);
      if (!isWaterTile(tx + 1, ty)) shore.push([px + TILE, py, px + TILE, py + TILE]);
    }
    return { blocked, props, trees, terrain: cv, minimapBase: mm, waterRects, roadRects, landmark, water, shore };
  }

  function drawBasePads(c, th, scene) {
    const pads = [
      { x: 4, y: 22, w: 20, h: 16, accent: '#7fb8dd' },
      { x: 34, y: 4, w: 20, h: 14, accent: '#e08477' },
    ];
    for (const p of pads) {
      const x = p.x * TILE, y = p.y * TILE, w = p.w * TILE, h = p.h * TILE;
      c.save();
      c.fillStyle = scene.id === 'moscow' ? 'rgba(148,158,166,0.30)' : 'rgba(78,82,76,0.34)';
      fillRR(c, x, y, w, h, 18, c.fillStyle);
      c.strokeStyle = 'rgba(255,238,200,0.13)'; c.lineWidth = 2; c.setLineDash([16, 12]); rr(c, x + 8, y + 8, w - 16, h - 16, 12); c.stroke(); c.setLineDash([]);
      c.strokeStyle = 'rgba(255,238,200,0.06)'; c.lineWidth = 1;
      for (let gx = x + 64; gx < x + w; gx += 64) { c.beginPath(); c.moveTo(gx, y + 10); c.lineTo(gx, y + h - 10); c.stroke(); }
      for (let gy = y + 64; gy < y + h; gy += 64) { c.beginPath(); c.moveTo(x + 10, gy); c.lineTo(x + w - 10, gy); c.stroke(); }
      // corner brackets
      c.strokeStyle = p.accent; c.globalAlpha = 0.5; c.lineWidth = 3; c.lineCap = 'square';
      for (const [cx, cy, dx, dy] of [[x + 16, y + 16, 1, 1], [x + w - 16, y + 16, -1, 1], [x + 16, y + h - 16, 1, -1], [x + w - 16, y + h - 16, -1, -1]]) {
        c.beginPath(); c.moveTo(cx + dx * 26, cy); c.lineTo(cx, cy); c.lineTo(cx, cy + dy * 26); c.stroke();
      }
      c.globalAlpha = 1;
      // landing strip marks near the front gate
      c.fillStyle = 'rgba(240,214,160,0.14)';
      for (let i = 0; i < 7; i++) c.fillRect(x + 34 + i * 54, y + h - 34, 28, 5);
      c.restore();
    }
  }
  function drawWater(c, r, th, rng) {
    const px = r.x * TILE, py = r.y * TILE, pw = r.w * TILE, ph = r.h * TILE;
    c.save();
    const g = c.createLinearGradient(px, py, px + pw, py + ph);
    g.addColorStop(0, th.waterLight); g.addColorStop(0.28, th.water); g.addColorStop(1, th.waterDeep); c.fillStyle = g; c.fillRect(px, py, pw, ph);
    c.strokeStyle = rgba(th.waterLight, 0.36); c.lineWidth = 2; c.strokeRect(px + 1, py + 1, pw - 2, ph - 2);
    c.strokeStyle = rgba(th.waterLight, 0.28); c.lineWidth = 1.2;
    const count = Math.max(6, Math.floor((pw * ph) / 9000));
    for (let i = 0; i < count; i++) {
      const wx = px + 20 + rng() * (pw - 40), wy = py + 16 + rng() * (ph - 32), len = 14 + rng() * 34;
      c.beginPath(); c.moveTo(wx, wy); c.quadraticCurveTo(wx + len * 0.5, wy - 4, wx + len, wy); c.stroke();
      c.beginPath(); c.moveTo(wx + 8, wy + 5); c.quadraticCurveTo(wx + 8 + len * 0.4, wy + 2, wx + 8 + len * 0.8, wy + 5); c.stroke();
    }
    c.restore();
  }
  function drawCityBlock(c, p, th, scene) {
    const x = p.x * TILE, y = p.y * TILE, w = p.w * TILE, h = p.h * TILE;
    const rng = mulberry32(p.seed);
    c.save();
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(x + 7, y + 9, w, h);
    fillRR(c, x + 2, y + 2, w - 4, h - 4, 3, mix(p.roof, '#1d2224', 0.3));
    fillRR(c, x + 6, y + 6, w - 12, h - 12, 2, p.roof);
    // roof edge light
    c.strokeStyle = 'rgba(255,255,255,0.18)'; c.lineWidth = 1.4; rr(c, x + 6, y + 6, w - 12, h - 12, 2); c.stroke();
    if (scene.id === 'moscow') { c.fillStyle = 'rgba(245,250,255,0.78)'; fillRR(c, x + 8, y + 8, w - 16, h - 18, 2, 'rgba(242,248,255,0.65)'); }
    // roof patterns by scene / style
    if (p.style === 'courtyard') {
      fillRR(c, x + w * 0.28, y + h * 0.28, w * 0.44, h * 0.44, 3, mix(th.ground, '#1c2424', 0.45));
      c.fillStyle = rgba(th.foliage, 0.9);
      for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(x + w * (0.35 + i * 0.13), y + h * 0.42 + (i % 2) * 12, 8, 0, TAU); c.fill(); }
    }
    if (scene.id === 'paris') {
      c.strokeStyle = 'rgba(70,80,95,0.55)'; c.lineWidth = 2;
      for (let i = 1; i < p.w * 2; i++) { c.beginPath(); c.moveTo(x + 8 + i * (w - 16) / (p.w * 2), y + 8); c.lineTo(x + 8 + i * (w - 16) / (p.w * 2), y + h - 8); c.stroke(); }
    } else if (scene.id === 'tinsel' && p.style === 'block') {
      c.fillStyle = rgba('#fff0c8', 0.25); c.fillRect(x + 10, y + 10, w - 20, 5);
      c.fillStyle = rgba('#ffd27a', 0.3); c.fillRect(x + 12, y + 19, (w - 24) * (0.35 + rng() * 0.4), 3);
    } else {
      const cols = Math.max(2, Math.floor(w / 28)), rows = Math.max(2, Math.floor(h / 28));
      for (let i = 0; i < cols * rows; i++) {
        if (rng() > 0.55) continue;
        const cx = x + 12 + (i % cols) * ((w - 24) / cols) + rng() * 6, cy = y + 12 + Math.floor(i / cols) * ((h - 24) / rows) + rng() * 6;
        c.fillStyle = rng() < 0.22 ? 'rgba(255,224,160,0.55)' : 'rgba(20,28,30,0.34)';
        c.fillRect(cx, cy, 6 + rng() * 4, 4 + rng() * 3);
      }
      fillRR(c, x + 12, y + 10, 20, 12, 2, mix(p.roof, '#ffffff', 0.12));
      c.fillStyle = 'rgba(28,32,34,0.5)'; c.fillRect(x + 15, y + 13, 14, 6);
      if (scene.id === 'mall') { c.fillStyle = 'rgba(207,216,203,0.55)'; c.beginPath(); c.arc(x + w - 22, y + h - 20, 7, 0, TAU); c.fill(); c.strokeStyle = 'rgba(60,72,66,0.6)'; c.stroke(); }
    }
    if (scene.id === 'bay' && rng() < 0.5) { c.fillStyle = 'rgba(244,204,144,0.4)'; c.fillRect(x + w - 34, y + 8, 16, 9); }
    c.restore();
  }
  function drawLandmark(c, lm, scene, rng) {
    const x = lm.x * TILE, y = lm.y * TILE, w = lm.w * TILE, h = lm.h * TILE;
    const th = scene.theme;
    c.save();
    if (lm.type === 'bridge') drawBridge(c, x, y, w, h, th);
    else if (lm.type === 'mall') drawMall(c, x, y, w, h, th, rng);
    else if (lm.type === 'studio') drawStudio(c, x, y, w, h, th, rng);
    else if (lm.type === 'tower') drawTower(c, x, y, w, h, th, rng);
    else if (lm.type === 'kremlin') drawKremlin(c, x, y, w, h, th, rng);
    c.restore();
  }
  function drawBridge(c, x, y, w, h, th) {
    const cx = x + w / 2;
    // concrete approaches
    fillRR(c, cx - 62, y, 124, h, 3, '#5f6669');
    c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(cx - 62, y + h - 4, 124, 6);
    // deck
    fillRR(c, cx - 52, y + 2, 104, h - 2, 2, '#b4573d');
    c.fillStyle = '#c96b4e'; c.fillRect(cx - 44, y + 2, 88, h - 2);
    // cables
    c.strokeStyle = 'rgba(58,32,26,0.8)'; c.lineWidth = 3; c.lineCap = 'round';
    for (const ty of [y + h * 0.25, y + h * 0.7]) {
      for (const sx of [-44, 44]) {
        c.beginPath(); c.moveTo(cx + sx, ty); c.quadraticCurveTo(cx + sx * 0.45, ty - 34, cx - sx * 0.7, y + h * 0.04); c.stroke();
        c.beginPath(); c.moveTo(cx + sx, ty); c.quadraticCurveTo(cx + sx * 0.45, ty + 34, cx - sx * 0.7, y + h * 0.96); c.stroke();
      }
      // tower pylons
      for (const sx of [-58, 56]) {
        fillRR(c, cx + sx - 5, ty - 24, 12, 48, 3, '#822f24');
        fillRR(c, cx + sx - 2, ty - 15, 6, 30, 2, '#e16c4c');
        c.fillStyle = 'rgba(255,220,170,0.55)'; c.fillRect(cx + sx - 4, ty - 27, 10, 4);
      }
    }
    // center dashes
    c.strokeStyle = 'rgba(250,232,196,0.8)'; c.lineWidth = 2; c.setLineDash([12, 12]); c.beginPath(); c.moveTo(cx, y + 6); c.lineTo(cx, y + h - 6); c.stroke(); c.setLineDash([]);
    // deck edge highlights
    c.strokeStyle = 'rgba(255,220,180,0.5)'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx - 50, y + 2); c.lineTo(cx - 50, y + h); c.moveTo(cx + 50, y + 2); c.lineTo(cx + 50, y + h); c.stroke();
  }
  function drawMall(c, x, y, w, h, th, rng) {
    fillRR(c, x, y, w, h, 5, th.plaza);
    c.strokeStyle = 'rgba(255,255,255,0.18)'; c.lineWidth = 2; rr(c, x + 3, y + 3, w - 6, h - 6, 4); c.stroke();
    // tree-lined promenade
    for (let i = 0; i < 8; i++) { c.fillStyle = rgba(th.foliage, 0.5 + rng() * 0.4); c.beginPath(); c.arc(x + 24 + i * 40, y + 22 + (i % 2) * 10, 8 + rng() * 4, 0, TAU); c.fill(); c.fillStyle = 'rgba(40,30,22,0.4)'; c.beginPath(); c.arc(x + 24 + i * 40, y + 27 + (i % 2) * 10, 4, 0, TAU); c.fill(); }
    // reflecting pool
    const px = x + w * 0.2, py = y + h * 0.25, pw = w * 0.46, ph = h * 0.3;
    fillRR(c, px - 8, py - 8, pw + 16, ph + 16, 8, 'rgba(90,92,88,0.85)');
    const g = c.createLinearGradient(px, py, px, py + ph); g.addColorStop(0, th.waterLight); g.addColorStop(1, th.waterDeep); fillRR(c, px, py, pw, ph, 5, g);
    c.strokeStyle = 'rgba(255,255,255,0.28)'; c.lineWidth = 1.4;
    for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(px + 20 + i * 22, py + 12 + (i % 2) * 12); c.quadraticCurveTo(px + 40 + i * 22, py + 8 + (i % 2) * 12, px + 62 + i * 22, py + 12 + (i % 2) * 12); c.stroke(); }
    // obelisk with shadow
    const ox = x + w * 0.46, oy = y + h * 0.7;
    fillRR(c, ox - 34, oy - 24, 68, 48, 6, '#b8b5a8');
    c.fillStyle = 'rgba(20,26,28,0.35)'; c.beginPath(); c.ellipse(ox + 54, oy + 30, 62, 15, -0.4, 0, TAU); c.fill();
    c.save(); c.translate(ox, oy); c.rotate(-0.4);
    c.fillStyle = 'rgba(0,0,0,0.27)'; c.fillRect(6, -6, 132, 12);
    c.fillStyle = '#d7d4c6'; fillRR(c, -9, -9, 18, 18, 2, '#d7d4c6');
    c.fillStyle = '#f2efe2'; c.beginPath(); c.moveTo(0, -9); c.lineTo(5, 0); c.lineTo(0, 9); c.lineTo(-5, 0); c.closePath(); c.fill();
    c.fillStyle = '#ffe6a2'; c.beginPath(); c.moveTo(0, -12); c.lineTo(4, -7); c.lineTo(-4, -7); c.closePath(); c.fill(); c.restore();
    // capitol-like domed building
    const bx = x + w * 0.72, by = y + h * 0.22, bw = w * 0.25, bh = h * 0.42;
    fillRR(c, bx, by + 18, bw, bh - 18, 3, '#a8a291'); fillRR(c, bx + 8, by + 26, bw - 16, bh - 34, 4, '#c5beab');
    c.fillStyle = '#8e8a7b'; for (let i = 0; i < 6; i++) c.fillRect(bx + 10 + i * ((bw - 20) / 6) + 4, by + 34, 4, 18);
    c.beginPath(); c.arc(bx + bw / 2, by + 18, 22, Math.PI, 0); c.fillStyle = '#d6d0be'; c.fill();
    c.strokeStyle = 'rgba(120,118,105,0.6)'; c.lineWidth = 1; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(bx + bw / 2, by + 18, 22 - i * 5, Math.PI, 0); c.stroke(); }
    c.fillStyle = '#a6a085'; c.fillRect(bx + bw / 2 - 2, by - 22, 4, 32);
    c.fillStyle = '#8c9b8a'; c.beginPath(); c.moveTo(bx + bw / 2 + 2, by - 22); c.lineTo(bx + bw / 2 + 14, by - 17); c.lineTo(bx + bw / 2 + 2, by - 12); c.closePath(); c.fill();
    c.fillStyle = '#e0d8c2'; c.fillRect(bx + bw / 2 - 18, by + 8, 36, 4);
  }
  function drawStudio(c, x, y, w, h, th, rng) {
    fillRR(c, x, y, w, h, 5, th.plaza);
    c.fillStyle = 'rgba(255,225,170,0.14)'; c.fillRect(x + 6, y + 6, w - 12, h - 12);
    c.strokeStyle = 'rgba(255,232,190,0.2)'; c.lineWidth = 2; rr(c, x + 3, y + 3, w - 6, h - 6, 4); c.stroke();
    // soundstages
    const stages = [{ x: x + 26, y: y + 26, w: 150, h: 92 }, { x: x + 196, y: y + 18, w: 142, h: 76 }, { x: x + 36, y: y + 142, w: 126, h: 86 }];
    for (let si = 0; si < stages.length; si++) {
      const s = stages[si];
      c.fillStyle = 'rgba(0,0,0,0.3)'; fillRR(c, s.x + 6, s.y + 8, s.w, s.h, 10, 'rgba(0,0,0,0.3)');
      fillRR(c, s.x, s.y, s.w, s.h, 11, si === 1 ? '#c8ad86' : '#d7be95');
      fillRR(c, s.x + 6, s.y + 6, s.w - 12, s.h - 12, 9, si === 1 ? '#a58a66' : '#b99e77');
      c.strokeStyle = 'rgba(60,48,34,0.45)'; c.lineWidth = 2;
      for (let i = 1; i < 5; i++) { const yy = s.y + 12 + i * ((s.h - 24) / 5); c.beginPath(); c.moveTo(s.x + 12, yy); c.quadraticCurveTo(s.x + s.w / 2, yy - 8, s.x + s.w - 12, yy); c.stroke(); }
      c.fillStyle = '#e8d6b2'; c.fillRect(s.x + s.w / 2 - 20, s.y + s.h - 30, 40, 22);
      c.fillStyle = 'rgba(50,38,28,0.6)'; c.fillRect(s.x + s.w / 2 - 14, s.y + s.h - 26, 28, 14);
    }
    // giant film reel
    const rx = x + w * 0.72, ry = y + h * 0.68;
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.arc(rx + 5, ry + 6, 47, 0, TAU); c.fill();
    c.fillStyle = '#2d2c2c'; c.beginPath(); c.arc(rx, ry, 44, 0, TAU); c.fill();
    c.fillStyle = '#d9ae63'; c.beginPath(); c.arc(rx, ry, 38, 0, TAU); c.fill();
    c.fillStyle = '#2d2c2c'; for (let i = 0; i < 6; i++) { const a = i * TAU / 6; c.beginPath(); c.arc(rx + Math.cos(a) * 23, ry + Math.sin(a) * 23, 8, 0, TAU); c.fill(); }
    c.fillStyle = '#6a4b26'; c.beginPath(); c.arc(rx, ry, 8, 0, TAU); c.fill();
    // water tower
    const wx = x + w - 58, wy = y + h - 44;
    c.strokeStyle = '#665a4b'; c.lineWidth = 3; for (const a of [0, 2.1, 4.2]) { c.beginPath(); c.moveTo(wx + Math.cos(a) * 18, wy + Math.sin(a) * 18); c.lineTo(wx, wy); c.stroke(); }
    c.fillStyle = '#7f8f92'; c.beginPath(); c.arc(wx, wy, 17, 0, TAU); c.fill(); c.strokeStyle = '#d4d0c1'; c.lineWidth = 2; c.beginPath(); c.arc(wx, wy, 9, 0, TAU); c.stroke();
    // palms
    for (const [px, py] of [[x + w - 34, y + 28], [x + 220, y + h - 28], [x + 24, y + h - 30]]) drawPalm(c, px, py);
    // stars
    c.fillStyle = 'rgba(240,195,122,0.35)'; for (let i = 0; i < 7; i++) { const px = x + 60 + rng() * (w - 210), py = y + h - 22 + rng() * 8; c.beginPath(); for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * TAU / 5; c.lineTo(px + Math.cos(a) * 4, py + Math.sin(a) * 4); const b = a + TAU / 10; c.lineTo(px + Math.cos(b) * 2, py + Math.sin(b) * 2); } c.fill(); }
  }
  function drawPalm(c, x, y) {
    c.save(); c.strokeStyle = '#6b5638'; c.lineWidth = 4; c.beginPath(); c.moveTo(x, y + 16); c.quadraticCurveTo(x - 5, y - 4, x - 1, y - 20); c.stroke();
    c.strokeStyle = '#5b7e43'; c.lineWidth = 4; c.lineCap = 'round';
    for (let i = 0; i < 7; i++) { const a = -Math.PI + i * Math.PI / 6 - 0.1; c.beginPath(); c.moveTo(x - 1, y - 20); c.quadraticCurveTo(x - 1 + Math.cos(a) * 22, y - 20 + Math.sin(a) * 14 - 6, x - 1 + Math.cos(a) * 36, y - 20 + Math.sin(a) * 18 + 2); c.stroke(); }
    c.restore();
  }
  function drawTower(c, x, y, w, h, th, rng) {
    fillRR(c, x, y, w, h, 5, th.plaza);
    c.fillStyle = 'rgba(70,75,80,0.35)'; c.fillRect(x + 10, y + 10, w - 20, h - 20);
    // lawns
    for (const [lx, ly, lw, lh] of [[x + 8, y + h - 50, 78, 38], [x + w - 86, y + h - 56, 76, 40], [x + 8, y + 12, 54, 40]]) { fillRR(c, lx, ly, lw, lh, 8, rgba(th.foliage, 0.75)); }
    const cx = x + w / 2, cy = y + h / 2;
    // long shadow
    c.save(); c.translate(cx + 34, cy + 38); c.rotate(-0.45); c.fillStyle = 'rgba(15,20,24,0.3)'; c.fillRect(-12, -8, 210, 20); c.restore();
    const span = Math.min(w, h) * 0.4;
    // four legs
    c.strokeStyle = '#3b3532'; c.lineWidth = 7; c.lineCap = 'round';
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.beginPath(); c.moveTo(cx + sx * span, cy + sy * span); c.lineTo(cx + sx * 16, cy + sy * 16); c.stroke(); }
    // cross braces
    c.strokeStyle = 'rgba(70,56,48,0.9)'; c.lineWidth = 3;
    for (let t = 0.35; t < 1; t += 0.22) {
      const r = span * (1 - t);
      c.strokeRect(cx - r, cy - r, r * 2, r * 2);
      c.beginPath(); c.moveTo(cx - r, cy - r); c.lineTo(cx + r * 0.6, cy + r * 0.6); c.moveTo(cx + r, cy - r); c.lineTo(cx - r * 0.6, cy + r * 0.6); c.stroke();
    }
    // observation decks
    for (const [r, col] of [[span * 0.78, '#5a4a40'], [span * 0.58, '#6a5646']]) { c.fillStyle = col; c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.fill(); c.strokeStyle = rgba('#ffe0a8', 0.55); c.lineWidth = 3; c.stroke(); }
    c.fillStyle = '#d6b277'; c.beginPath(); c.arc(cx, cy, span * 0.62, 0, TAU); c.fill();
    c.fillStyle = '#4e3f35'; for (let i = 0; i < 12; i++) { const a = i * TAU / 12; c.beginPath(); c.arc(cx + Math.cos(a) * span * 0.7, cy + Math.sin(a) * span * 0.7, 4.5, 0, TAU); c.fill(); }
    // top spire
    c.fillStyle = '#332c2a'; c.beginPath(); c.arc(cx, cy, 22, 0, TAU); c.fill();
    c.strokeStyle = '#c9a572'; c.lineWidth = 4; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx, cy - span * 0.58); c.stroke();
    c.fillStyle = '#ffd58d'; c.beginPath(); c.arc(cx, cy - span * 0.58, 4, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(255,224,170,0.55)'; c.lineWidth = 1.4; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(i * TAU / 4 + 0.78) * span * 0.9, cy + Math.sin(i * TAU / 4 + 0.78) * span * 0.9); c.stroke(); }
    // lamps / garden dots
    c.fillStyle = 'rgba(255,224,160,0.8)'; for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + 0.3; c.beginPath(); c.arc(cx + Math.cos(a) * (span * 1.05), cy + Math.sin(a) * (span * 1.05), 3.5, 0, TAU); c.fill(); }
  }
  function drawKremlin(c, x, y, w, h, th, rng) {
    fillRR(c, x, y, w, h, 5, th.plaza);
    // snow field base
    c.fillStyle = 'rgba(238,246,252,0.55)'; rr(c, x + 8, y + 8, w - 16, h - 16, 4); c.fill();
    // red wall sections
    const wall = '#7e2622';
    c.fillStyle = wall; c.fillRect(x + 8, y + 8, w - 16, 22); c.fillRect(x + 8, y + h - 34, w - 16, 22); c.fillRect(x + 8, y + 30, 20, h - 64); c.fillRect(x + w - 28, y + 30, 20, h - 64);
    // crenellations
    c.fillStyle = '#9f3a2e';
    for (let i = 0; i < Math.floor((w - 30) / 22); i++) { c.fillRect(x + 16 + i * 22, y + 4, 11, 9); c.fillRect(x + 16 + i * 22, y + h - 31, 11, 9); }
    // corner towers
    for (const [tx, ty] of [[x + 18, y + 18], [x + w - 18, y + 18], [x + 18, y + h - 18], [x + w - 18, y + h - 18]]) {
      c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.arc(tx + 4, ty + 5, 19, 0, TAU); c.fill();
      c.fillStyle = '#8e3128'; c.beginPath(); c.arc(tx, ty, 18, 0, TAU); c.fill();
      c.fillStyle = '#b14a38'; c.beginPath(); c.arc(tx, ty, 10, 0, TAU); c.fill();
      c.fillStyle = '#e5b76f'; c.beginPath(); c.moveTo(tx, ty - 15); c.lineTo(tx + 4, ty - 7); c.lineTo(tx - 4, ty - 7); c.closePath(); c.fill();
    }
    // cathedral base
    const bx = x + w * 0.36, by = y + h * 0.56;
    c.fillStyle = 'rgba(0,0,0,0.32)'; fillRR(c, bx - 92, by - 48, 196, 104, 10, 'rgba(0,0,0,0.28)');
    fillRR(c, bx - 96, by - 54, 192, 98, 9, '#b9a78c');
    fillRR(c, bx - 84, by - 42, 168, 76, 7, '#d6c5a9');
    // onion domes
    const domes = [
      { x: bx - 56, y: by - 6, r: 24, c1: '#d2a64d', c2: '#b6832e' },
      { x: bx - 18, y: by - 20, r: 30, c1: '#6aa5a2', c2: '#3f7e82' },
      { x: bx + 28, y: by - 24, r: 31, c1: '#b85a4a', c2: '#8b362b' },
      { x: bx + 68, y: by - 2, r: 22, c1: '#7e9d5e', c2: '#577341' },
      { x: bx + 4, y: by + 22, r: 25, c1: '#d2a64d', c2: '#9d7726' },
    ];
    for (const d of domes) {
      c.fillStyle = 'rgba(0,0,0,0.28)'; c.beginPath(); c.arc(d.x + 5, d.y + 6, d.r, 0, TAU); c.fill();
      c.fillStyle = d.c1; c.beginPath(); c.arc(d.x, d.y, d.r, 0, TAU); c.fill();
      c.fillStyle = d.c2; for (let k = 0; k < 8; k++) { c.beginPath(); c.moveTo(d.x, d.y); c.arc(d.x, d.y, d.r, k * TAU / 8, k * TAU / 8 + 0.16); c.closePath(); c.fill(); }
      c.strokeStyle = 'rgba(255,240,200,0.35)'; c.lineWidth = 1.5; c.beginPath(); c.arc(d.x, d.y, d.r * 0.55, 0, TAU); c.stroke();
      c.fillStyle = '#ffe0a0'; c.beginPath(); c.arc(d.x, d.y, d.r * 0.2, 0, TAU); c.fill();
      c.strokeStyle = '#e5b15e'; c.lineWidth = 3; c.beginPath(); c.moveTo(d.x, d.y); c.lineTo(d.x, d.y - d.r - 14); c.stroke();
      c.fillStyle = '#ffd986'; c.beginPath(); c.arc(d.x, d.y - d.r - 15, 4.5, 0, TAU); c.fill();
    }
    // snow on wall
    c.fillStyle = 'rgba(245,251,255,0.75)'; c.fillRect(x + 8, y + 4, w - 16, 5); c.fillRect(x + 8, y + h - 37, w - 16, 5);
    // lamps
    c.fillStyle = 'rgba(255,225,160,0.8)'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(x + 40 + i * ((w - 80) / 5), y + 8, 3, 0, TAU); c.fill(); }
  }
  function drawTree(c, t, scene) {
    c.save();
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(t.x + 5, t.y + 5, t.r, t.r * 0.62, 0, 0, TAU); c.fill();
    if (t.palm) { drawPalm(c, t.x, t.y); c.restore(); return; }
    if (t.snow) {
      c.fillStyle = '#324a45'; c.beginPath(); for (let i = 0; i < 3; i++) { const w = t.r * (1 - i * 0.22); c.moveTo(t.x, t.y - t.r * 1.2 + i * 7); c.lineTo(t.x - w, t.y + 6 - i * 6); c.lineTo(t.x + w, t.y + 6 - i * 6); } c.fill();
      c.fillStyle = 'rgba(244,250,255,0.8)'; c.beginPath(); c.ellipse(t.x, t.y - t.r * 0.7, t.r * 0.55, 3, 0, 0, TAU); c.fill();
    } else {
      c.fillStyle = rgba(scene.theme.foliage, 0.95); c.beginPath(); c.arc(t.x - t.r * 0.35, t.y + 2, t.r * 0.72, 0, TAU); c.fill();
      c.fillStyle = rgba(scene.theme.foliage2, 0.95); c.beginPath(); c.arc(t.x + t.r * 0.35, t.y - 2, t.r * 0.75, 0, TAU); c.fill();
      c.fillStyle = rgba(scene.theme.foliage, 0.8); c.beginPath(); c.arc(t.x, t.y - t.r * 0.5, t.r * 0.62, 0, TAU); c.fill();
      c.fillStyle = 'rgba(52,40,26,0.55)'; c.beginPath(); c.arc(t.x, t.y + 2, 3, 0, TAU); c.fill();
    }
    c.restore();
  }
  function drawSnowDust(c, rng) {
    c.save(); c.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 220; i++) { c.beginPath(); c.arc(rng() * WORLD_W, rng() * WORLD_H, 1 + rng() * 2.4, 0, TAU); c.fill(); }
    c.restore();
  }
  function drawHarborHaze(c, scene) {
    c.save(); const g = c.createLinearGradient(0, 0, 0, WORLD_H * 0.55);
    g.addColorStop(0, scene.id === 'bay' ? 'rgba(255,170,110,0.10)' : 'rgba(180,170,210,0.08)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, WORLD_W, WORLD_H * 0.55); c.restore();
  }

  // -------------------------------------------------------------------------
  // Pathfinding (A* on the tile grid)
  // -------------------------------------------------------------------------
  class MinHeap {
    constructor() { this.a = []; }
    push(node) { const a = this.a; a.push(node); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (a[p].f <= a[i].f) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
    pop() { const a = this.a; const top = a[0]; const last = a.pop(); if (a.length) { a[0] = last; let i = 0; for (;;) { let l = i * 2 + 1, r = l + 1, m = i; if (l < a.length && a[l].f < a[m].f) m = l; if (r < a.length && a[r].f < a[m].f) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } } return top; }
    get length() { return this.a.length; }
  }
  function nearestWalkable(tx, ty, maxR = 10) {
    if (isWalkable(tx, ty)) return { tx, ty };
    for (let r = 1; r <= maxR; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const nx = tx + dx, ny = ty + dy;
        if (isWalkable(nx, ny)) return { tx: nx, ty: ny };
      }
    }
    return null;
  }
  function nearestWater(tx, ty, maxR = 14) {
    if (isOpenWater(tx, ty)) return { tx, ty };
    for (let r = 1; r <= maxR; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const nx = tx + dx, ny = ty + dy;
        if (isOpenWater(nx, ny)) return { tx: nx, ty: ny };
      }
    }
    return null;
  }
  function nearestWaterWorld(x, y, maxR = 30) {
    const t = nearestWater(Math.floor(x / TILE), Math.floor(y / TILE), maxR);
    return t ? { x: t.tx * TILE + TILE / 2, y: t.ty * TILE + TILE / 2 } : null;
  }
  function reachableWaterGoal(stx, sty, gtx, gty) {
    if (!isOpenWater(stx, sty)) return null;
    const seen = new Uint8Array(MAP_W * MAP_H);
    const q = [idx(stx, sty)]; seen[idx(stx, sty)] = 1;
    const gx = gtx * TILE + TILE / 2, gy = gty * TILE + TILE / 2;
    let best = { tx: stx, ty: sty }, bestD = Math.hypot(stx * TILE + TILE / 2 - gx, sty * TILE + TILE / 2 - gy);
    let head = 0;
    while (head < q.length) {
      const cur = q[head++];
      const cx = cur % MAP_W, cy = (cur / MAP_W) | 0;
      const d = Math.hypot(cx * TILE + TILE / 2 - gx, cy * TILE + TILE / 2 - gy);
      if (d < bestD - 0.001) { bestD = d; best = { tx: cx, ty: cy }; }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy, ni = idx(nx, ny);
        if (!inMap(nx, ny) || seen[ni] || !isOpenWater(nx, ny)) continue;
        seen[ni] = 1; q.push(ni);
      }
    }
    return best;
  }
  function findPath(x0, y0, x1, y1, mode = 'land') {
    x0 = clamp(x0, 2, WORLD_W - 2); y0 = clamp(y0, 2, WORLD_H - 2); x1 = clamp(x1, 2, WORLD_W - 2); y1 = clamp(y1, 2, WORLD_H - 2);
    const isPass = mode === 'water' ? isOpenWater : isWalkable;
    const nearPass = mode === 'water' ? nearestWater : nearestWalkable;
    let s = { tx: Math.floor(x0 / TILE), ty: Math.floor(y0 / TILE) };
    const e = { tx: Math.floor(x1 / TILE), ty: Math.floor(y1 / TILE) };
    let goalIsOpen = isPass(e.tx, e.ty);
    if (!isPass(s.tx, s.ty)) s = nearPass(s.tx, s.ty, mode === 'water' ? 20 : 6) || s;
    let goal;
    if (mode === 'water') {
      const g2 = reachableWaterGoal(s.tx, s.ty, e.tx, e.ty);
      if (!g2) return [];
      goal = { tx: g2.tx, ty: g2.ty };
      goalIsOpen = isPass(e.tx, e.ty) && g2.tx === e.tx && g2.ty === e.ty;
    } else {
      goal = goalIsOpen ? e : (nearPass(e.tx, e.ty, 10) || null);
    }
    if (!goal) return [];
    const start = s, target = goal;
    if (start.tx === target.tx && start.ty === target.ty) {
      return [{ x: goalIsOpen ? clamp(x1, 2, WORLD_W - 2) : target.tx * TILE + TILE / 2, y: goalIsOpen ? clamp(y1, 2, WORLD_H - 2) : target.ty * TILE + TILE / 2 }];
    }
    const size = MAP_W * MAP_H;
    const gScore = new Float32Array(size).fill(Infinity);
    const came = new Int32Array(size).fill(-1);
    const closed = new Uint8Array(size);
    const open = new MinHeap();
    const si = idx(start.tx, start.ty), ti = idx(target.tx, target.ty);
    gScore[si] = 0;
    open.push({ i: si, f: Math.hypot(target.tx - start.tx, target.ty - start.ty) });
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    let found = false;
    while (open.length) {
      const cur = open.pop();
      if (closed[cur.i]) continue;
      closed[cur.i] = 1;
      if (cur.i === ti) { found = true; break; }
      const cx = cur.i % MAP_W, cy = (cur.i / MAP_W) | 0;
      for (const [dx, dy] of dirs) {
        const nx = cx + dx, ny = cy + dy;
        if (!isPass(nx, ny)) continue;
        const ni = idx(nx, ny);
        if (closed[ni]) continue;
        const ng = gScore[cur.i] + 1;
        if (ng < gScore[ni]) {
          gScore[ni] = ng; came[ni] = cur.i;
          open.push({ i: ni, f: ng + Math.abs(target.tx - nx) + Math.abs(target.ty - ny) });
        }
      }
    }
    if (!found) return [];
    const path = [];
    let cur = ti;
    while (cur !== si && cur >= 0) {
      const tx = cur % MAP_W, ty = (cur / MAP_W) | 0;
      path.push({ x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 });
      cur = came[cur];
    }
    path.reverse();
    if (goalIsOpen) {
      const last = path[path.length - 1];
      if (last) { last.x = clamp(x1, 2, WORLD_W - 2); last.y = clamp(y1, 2, WORLD_H - 2); }
      else path.push({ x: clamp(x1, 2, WORLD_W - 2), y: clamp(y1, 2, WORLD_H - 2) });
    }
    return path;
  }

  // -------------------------------------------------------------------------
  // Entity creation
  // -------------------------------------------------------------------------
  function baseRectFor(owner) { return BASE_ANCHOR[owner]; }
  function layoutFor(owner, type, index) {
    const anchor = BASE_ANCHOR[owner];
    const raw = BASE_LAYOUT[type];
    if (!raw) return null;
    const list = Array.isArray(raw) ? raw : (raw[owner] || []);
    if (!list.length) return null;
    const off = list[index % list.length];
    return { tx: anchor.x + off.x, ty: anchor.y + off.y, w: off.w, h: off.h };
  }
  function spawnBuilding(type, owner, tx, ty, opts = {}) {
    const def = BUILDINGS[type];
    const size = def.size;
    const completed = opts.completed !== false;
    let hp = def.hp;
    if (type === 'hq' && owner === ENEMY) hp = Math.round(hp * (G.scene.enemyHqScale || 1));
    const b = {
      kind: 'building', id: idFor(), owner, type, def, tx, ty, size,
      x: (tx + size / 2) * TILE, y: (ty + size / 2) * TILE,
      left: tx * TILE, top: ty * TILE, w: size * TILE, h: size * TILE,
      rect: { x: tx * TILE, y: ty * TILE, w: size * TILE, h: size * TILE },
      hp, maxHp: hp, buildLeft: completed ? 0 : def.time, cd: 0, angle: -Math.PI / 2, flash: 0, dead: false, target: null,
      selected: false, muzzle: 0, hitTime: 0, rallyX: null, rallyY: null, repairing: false, lastHitBy: null,
      charge: 0, chargeReady: false, strikeTimer: 0, lastMilestone: 0, superNotified: false, lowWarned: false,
    };
    b.completed = completed;
    G.buildings.push(b);
    markBuildingTiles(b, true);
    return b;
  }
  function spawnUnit(type, owner, x, y, opts = {}) {
    const def = UNITS[type];
    if (!def) return null;
    const u = {
      kind: 'unit', id: idFor(), owner, type, def, x, y, radius: def.radius, hp: def.hp, maxHp: def.hp, dead: false,
      selected: false, cd: opts.cd || 0, flash: 0, angle: opts.angle == null ? -Math.PI / 2 : opts.angle, muzzle: 0,
      order: { type: 'idle' }, engage: null, path: null, pathGoalX: undefined, pathGoalY: undefined, pathIndex: 0, needsRepath: false, repathTimer: 0,
      cargo: 0, phase: 'seek', oreTarget: null, refineryTarget: null, unloadAcc: 0, harvestPulse: 0, spawnedAt: G.time,
      xp: 0, rank: 0, lastHitBy: null, rallyX: null, rallyY: null,
    };
    if (def.support) { u.maxCargo = HARVEST_CARGO; }
    if (opts.order) u.order = opts.order;
    G.units.push(u);
    return u;
  }
  function findFreeSpotNear(x, y, radius = 12, extra = 4, maxR = 12, ignore = null) {
    const tx0 = Math.floor(x / TILE), ty0 = Math.floor(y / TILE);
    for (let r = 0; r <= maxR; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const tx = tx0 + dx, ty = ty0 + dy;
        if (!isWalkable(tx, ty)) continue;
        const cx = tx * TILE + TILE / 2, cy = ty * TILE + TILE / 2;
        let blocked = false;
        for (const u of G.units) { if (u.dead || u === ignore) continue; if (dist(cx, cy, u.x, u.y) < radius + u.radius + extra) { blocked = true; break; } }
        if (blocked) continue;
        // keep clear of walls/buildings in the immediate tile; unit can stand on ore
        return { x: cx, y: cy };
      }
    }
    return null;
  }
  function findFreeSpotOnFootprint(x, y, radius = 12, extra = 4, maxR = 12) {
    // used to place units around structures where the center tile itself is blocked
    const tx0 = Math.floor(x / TILE), ty0 = Math.floor(y / TILE);
    for (let r = 1; r <= maxR; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const tx = tx0 + dx, ty = ty0 + dy;
        if (!isWalkable(tx, ty)) continue;
        const cx = tx * TILE + TILE / 2, cy = ty * TILE + TILE / 2;
        let blocked = false;
        for (const u of G.units) { if (!u.dead && dist(cx, cy, u.x, u.y) < radius + u.radius + extra) { blocked = true; break; } }
        if (!blocked) return { x: cx, y: cy };
      }
    }
    return null;
  }
  function spawnHarvesterFor(refinery) {
    const isPlayer = refinery.owner === PLAYER;
    if (!isPlayer) return null;
    const spot = findFreeSpotOnFootprint(refinery.x, refinery.y + refinery.h / 2, 16, 5, 10);
    if (!spot) return null;
    const u = spawnUnit('harvester', PLAYER, spot.x, spot.y);
    u.phase = 'seek'; u.angle = 0;
    return u;
  }

  // -------------------------------------------------------------------------
  // Damage / destruction
  // -------------------------------------------------------------------------
  function addEffect(type, x, y, opts = {}) {
    const e = {
      type, x, y, life: opts.life == null ? 0.4 : opts.life, maxLife: opts.life == null ? 0.4 : opts.life,
      r: opts.r || 0, r1: opts.r1 || 0, color: opts.color || '#ffcf8a', text: opts.text || '',
      vx: opts.vx || 0, vy: opts.vy || 0, x2: opts.x2, y2: opts.y2, width: opts.width || 2, pts: opts.pts || null,
      angle: opts.angle || 0, seed: Math.random(),
    };
    G.effects.push(e);
    if (G.effects.length > 460) G.effects.splice(0, G.effects.length - 460);
    return e;
  }
  function addDecal(x, y, r, type = 'scorch', angle = 0) {
    const life = type === 'track' ? 7 : 26;
    G.decals.push({ x, y, r, type, angle, life, maxLife: life, seed: Math.random() });
    if (G.decals.length > 260) G.decals.shift();
  }
  function addWreck(x, y, kind, angle, size) {
    G.wrecks.push({ x, y, kind, angle: angle || 0, size: Math.max(7, size || 14), life: kind === 'structure' ? 20 : kind === 'waterRuin' ? 16 : 11, maxLife: kind === 'structure' ? 20 : kind === 'waterRuin' ? 16 : 11, smokeT: rand(0.1, 0.5), seed: Math.random() });
    if (G.wrecks.length > 70) G.wrecks.shift();
  }
  function addBoom(x, y, r, big) {
    addEffect('boom', x, y, { r: r * 0.25, r1: r, life: big ? 0.78 : 0.46, maxLife: big ? 0.78 : 0.46, color: big ? '#ffd08a' : '#ffc47a' });
    addEffect('glow', x, y, { r: r * (big ? 0.95 : 0.6), life: big ? 0.42 : 0.26, maxLife: big ? 0.42 : 0.26, color: big ? '#fff0c8' : '#ffe3ae' });
    addEffect('flash', x, y, { r: r * (big ? 0.85 : 0.55), life: 0.14, maxLife: 0.14, color: '#fff4d6' });
    addEffect('shockwave', x, y, { r: r * 0.3, r1: r * (big ? 1.75 : 1.35), life: 0.34, maxLife: 0.34, color: big ? '#ffe1aa' : '#ffd49a' });
    if (big) addEffect('boom', x + rand(-r * 0.4, r * 0.4), y + rand(-r * 0.4, r * 0.4), { r: r * 0.2, r1: r * 0.7, life: 0.65, maxLife: 0.65, color: '#ff9a5a' });
    if (big) addEffect('glow', x + rand(-r * 0.35, r * 0.35), y + rand(-r * 0.35, r * 0.35), { r: r * 0.55, life: 0.34, maxLife: 0.34, color: '#ffb066' });
    const puffs = big ? 6 : 2;
    for (let i = 0; i < puffs; i++) addEffect('smoke', x + rand(-r * 0.5, r * 0.5), y + rand(-r * 0.5, r * 0.4), { r: r * rand(0.18, 0.36), life: rand(0.8, 1.5), maxLife: 1.5, color: i % 3 === 0 ? '#54483a' : '#383732', vx: rand(-9, 9), vy: rand(-26, -7) });
    const bits = big ? 11 : 4;
    for (let i = 0; i < bits; i++) addEffect('debris', x, y, { life: rand(0.35, 0.9), maxLife: 0.9, color: i % 2 ? '#ffcf8a' : '#ff9060', vx: rand(-110, 110), vy: rand(-110, -10), r: rand(1.2, 3) });
    addDecal(x, y, big ? r * 0.78 : r * 0.42, 'scorch');
    if (G.state === 'playing') G.shake = Math.max(G.shake || 0, big ? 7 : 2.4);
    A.sfx(big ? 'bigboom' : 'boom', { pan: soundPan(x) });
  }
  function addWaterBurst(x, y, r, big) {
    addEffect('splash', x, y, { r, life: big ? 0.95 : 0.55, maxLife: big ? 0.95 : 0.55, color: '#cdeffc', seed: Math.random() });
    addEffect('ring', x, y, { r: r * 0.25, r1: r * (big ? 1.65 : 1.2), life: big ? 0.8 : 0.5, maxLife: big ? 0.8 : 0.5, color: '#d9f5ff' });
    addEffect('glow', x, y, { r: r * 0.7, life: 0.3, maxLife: 0.3, color: '#d8f5ff' });
    for (let i = 0; i < (big ? 4 : 2); i++) addEffect('smoke', x + rand(-r * 0.3, r * 0.3), y + rand(-r * 0.3, r * 0.3), { r: r * rand(0.16, 0.3), life: rand(0.7, 1.2), maxLife: 1.2, color: '#d5e6ec', vx: rand(-6, 6), vy: rand(-24, -10) });
    if (G.state === 'playing') G.shake = Math.max(G.shake || 0, big ? 4.5 : 1.6);
    A.sfx('splash', { vol: big ? 0.9 : 0.5, pan: soundPan(x) });
  }
  function addFloatText(text, x, y, color) { addEffect('float', x, y, { text, color, life: 1.1, maxLife: 1.1, vy: -24 }); }
  function rankName(rank) { return rank >= 2 ? 'Elite' : rank >= 1 ? 'Veteran' : 'Rookie'; }
  function unitDamage(u) { return u.def.damage * (1 + 0.15 * (u.rank || 0)); }
  function awardKillXp(killer, target) {
    if (!killer || killer.kind !== 'unit' || killer.dead || !target || killer.owner === target.owner) return;
    const xp = target.kind === 'building' ? 110 : (target.def.role === 'Infantry' ? 35 : 80);
    killer.xp = (killer.xp || 0) + xp;
    let newRank = killer.rank || 0;
    if (killer.xp >= 360) newRank = 2; else if (killer.xp >= 120) newRank = 1;
    if (newRank > (killer.rank || 0)) {
      killer.rank = newRank;
      addFloatText(newRank >= 2 ? 'ELITE' : 'VETERAN', killer.x, killer.y - killer.radius - 14, '#ffe2a0');
      addEffect('rank', killer.x, killer.y, { life: 0.8, maxLife: 0.8, color: '#ffe2a0' });
      A.sfx('promote');
      if (killer.owner === PLAYER) pushComms(`${killer.def.name} promoted to ${rankName(newRank)}`, 'good', { tag: 'FIELD', sfx: false, ms: 4200 });
    }
  }
  function pushComms(text, tone, opts = {}) {
    const box = $id('comms');
    if (!box || !G) return;
    const now = performance.now();
    if (G._lastCommsText === text && now - (G._lastCommsAt || 0) < 1100) return;
    G._lastCommsText = text; G._lastCommsAt = now;
    const el = document.createElement('div');
    el.className = 'comms-line ' + (tone || 'info');
    el.innerHTML = `<span class="comms-tag">${opts.tag || 'FIELD'}</span><span class="comms-text">${text}</span>`;
    box.appendChild(el);
    while (box.children.length > 4) box.removeChild(box.firstChild);
    requestAnimationFrame(() => { el.classList.add('show'); });
    const life = opts.ms || 8000;
    setTimeout(() => { el.classList.remove('show'); setTimeout(() => { if (el.parentNode === box) box.removeChild(el); }, 380); }, life);
    if (opts.sfx !== false) {
      if (tone === 'alert') A.sfx('alarm', { vol: 0.75 });
      else A.sfx('comms', { vol: 0.5 });
    }
  }
  function clearComms() { const box = $id('comms'); if (box) box.innerHTML = ''; }
  function classOf(entity) {
    if (entity.kind === 'building') return 'bld';
    if (entity.def.flying) return 'air';
    return entity.def.role === 'Infantry' ? 'inf' : 'veh';
  }
  function isAntiAir(def) { return !!(def && (def.antiAir || (def.weapon && def.weapon.antiAir))); }
  function canAttackTarget(attackerDef, target) {
    if (!attackerDef || !target) return true;
    if (target.kind === 'building') return attackerDef.airToGround !== false;
    if (target.def.flying) return isAntiAir(attackerDef);
    return attackerDef.airToGround !== false;
  }
  function unitDomain(def) { return def.flying ? 'air' : def.naval ? 'naval' : 'land'; }
  function entityCenter(e) { return e.kind === 'building' ? { x: e.x, y: e.y } : { x: e.x, y: e.y }; }
  function edgeDist(unit, target) {
    if (target.kind === 'building') return pointToRectDist(unit.x, unit.y, target.rect);
    return Math.max(0, dist(unit.x, unit.y, target.x, target.y) - target.radius - unit.radius);
  }
  function buildingEdgeDistToPoint(b, x, y) { return pointToRectDist(x, y, b.rect); }

  function dealDamage(target, amount, attackerOwner, opts = {}) {
    if (!target || target.dead || amount <= 0) return;
    const mult = opts.mult;
    let dmg = amount * (mult ? (mult[classOf(target)] == null ? 1 : mult[classOf(target)]) : 1);
    target.hp -= dmg;
    target.flash = 0.12;
    if (opts.attacker && opts.attacker.owner !== target.owner) target.lastHitBy = opts.attacker;
    if (target.kind === 'unit') {
      addEffect('spark', target.x + rand(-4, 4), target.y + rand(-4, 4), { life: 0.18, color: '#ffe0a8', r: 3, r1: 9 });
    }
    if (target.owner === PLAYER && G.state === 'playing') {
      if (target.kind === 'building') {
        if (G.time - (G.lastBaseAlert == null ? -99 : G.lastBaseAlert) > 12) {
          G.lastBaseAlert = G.time;
          pushComms('Our base is under attack!', 'alert', { tag: 'ALERT', ms: 5200 });
          A.sfx('alarm');
        }
      } else if (target.def.support) {
        if (G.time - (G.lastHarvesterAlert == null ? -99 : G.lastHarvesterAlert) > 14) {
          G.lastHarvesterAlert = G.time;
          pushComms('Harvester under attack!', 'alert', { tag: 'ALERT', ms: 4200 });
          A.sfx('alarm', { vol: 0.65 });
        }
      }
    }
    if (target.hp <= 0) destroyEntity(target, attackerOwner);
  }
  function destroyEntity(target, attackerOwner) {
    if (target.dead) return;
    const killer = target.lastHitBy;
    target.dead = true;
    target.hp = 0;
    if (target.kind === 'unit') {
      const i = G.units.indexOf(target); if (i >= 0) G.units.splice(i, 1);
      if (target.owner === ENEMY) G.stats.kills++; else G.stats.lost++;
      if (target.def.naval) { addWaterBurst(target.x, target.y, target.radius * 1.9, true); addWreck(target.x, target.y, 'ship', target.angle || 0, target.radius * 1.25); }
      else {
        addBoom(target.x, target.y, target.radius > 12 ? 42 : 26, target.radius > 12);
        if (!target.def.flying && (target.def.role === 'Vehicle' || target.def.role === 'Support')) addWreck(target.x, target.y, 'vehicle', target.angle || 0, target.radius);
      }
      if (target.selected) G.selection.unitIds.delete(target.id);
    } else {
      markBuildingTiles(target, false);
      const i = G.buildings.indexOf(target); if (i >= 0) G.buildings.splice(i, 1);
      if (target.selected) target.selected = false;
      if (G.selection.buildingId === target.id) G.selection.buildingId = null;
      if (target.def.waterOnly) {
        addWaterBurst(target.x, target.y, Math.max(52, target.w * 0.55), true);
        addBoom(target.x + rand(-10, 10), target.y, 40, true);
      } else {
        addBoom(target.x, target.y, Math.max(46, target.w * 0.48), true);
        addBoom(target.x + rand(-20, 20), target.y + rand(-16, 16), 40, false);
      }
      addWreck(target.x, target.y, target.def.waterOnly ? 'waterRuin' : 'structure', 0, Math.max(target.w, target.h));
      if (target.owner === ENEMY) G.stats.kills++; else G.stats.lost++;
      if (target.type === 'relay' && G.scene.objectiveType === 'relays') {
        const alive = G.buildings.filter((b) => b.owner === ENEMY && b.type === 'relay' && !b.dead).length;
        if (alive > 0) pushComms(`Crimson Relay destroyed — ${alive} remaining`, 'good', { tag: 'INTEL', ms: 4600, sfx: false });
      }
      if (target.type === 'storm' && target.owner === ENEMY) pushComms('Storm Array destroyed — superweapon threat neutralised', 'good', { tag: 'HQ', ms: 5600 });
      if (target.type === 'lance' && target.owner === PLAYER) pushComms('Orbital Lance lost!', 'alert', { tag: 'ALERT', ms: 4600 });
      if (target.type === 'hq') {
        if (target.owner === ENEMY) {
          if (G.scene.objectiveType === 'hq') finishMission('victory');
        } else {
          finishMission('defeat');
        }
        return;
      }
      if (target.type === 'relay' && G.scene.objectiveType === 'relays') {
        if (checkRelays()) finishMission('victory');
      }
    }
    awardKillXp(killer, target);
    if (G.state === 'playing') checkObjective();
  }
  function checkRelays() {
    const alive = G.buildings.filter((b) => b.owner === ENEMY && b.type === 'relay' && !b.dead).length;
    return alive === 0;
  }
  function checkObjective() {
    if (G.state !== 'playing') return;
    if (G.scene.objectiveType === 'relays' && checkRelays()) { finishMission('victory'); return; }
    const playerHq = G.buildings.find((b) => b.owner === PLAYER && b.type === 'hq' && !b.dead);
    if (!playerHq) { finishMission('defeat'); return; }
    if (G.scene.objectiveType === 'hq') {
      const enemyHq = G.buildings.find((b) => b.owner === ENEMY && b.type === 'hq' && !b.dead);
      if (!enemyHq) finishMission('victory');
    }
  }
  function finishMission(kind) {
    if (G.state !== 'playing') return;
    G.state = 'result';
    G.paused = false;
    G.placing = null; G.attackMove = false; G.attackMoveMode = false;
    syncAmbience();
    pauseOverlay.hidden = true;
    const time = G.time;
    let best = false, newBest = false;
    if (kind === 'victory') {
      newBest = !SAVE.bestTimes[G.scene.id] || time < SAVE.bestTimes[G.scene.id];
      if (newBest) SAVE.bestTimes[G.scene.id] = +time.toFixed(1);
      SAVE.missionsCleared[G.sceneIndex] = true;
      SAVE.lastScene = Math.min(SCENES.length - 1, Math.max(SAVE.lastScene, G.sceneIndex + 1) || 0);
      persist();
    }
    G.result = {
      kind, sceneIndex: G.sceneIndex, sceneName: G.scene.name, place: G.scene.place, time,
      newBest, unlockedNext: kind === 'victory' && G.sceneIndex + 1 < SCENES.length && unlockedScene(G.sceneIndex + 1),
      hasNext: G.sceneIndex + 1 < SCENES.length,
      stats: { ...G.stats }, difficulty: G.scene.difficulty,
    };
    showResult(G.result);
    updateUiMode();
    A.sfx(kind === 'victory' ? 'victory' : 'defeat');
  }
  function loopSound(name, n) { for (let i = 0; i < n; i++) A.sfx(name); }


  // -------------------------------------------------------------------------
  // Ownership / prerequisites / power
  // -------------------------------------------------------------------------
  function buildingsOf(owner, type, completedOnly = true) {
    return G.buildings.filter((b) => b.owner === owner && !b.dead && (!type || b.type === type) && (!completedOnly || b.completed));
  }
  function hasBuilding(owner, type, completedOnly = true) { return buildingsOf(owner, type, completedOnly).length > 0; }
  function missingRequirements(owner, req) { return (req || []).filter((r) => !hasBuilding(owner, r, true)); }
  function powerStats(owner) {
    let produced = 0, used = 0;
    for (const b of G.buildings) {
      if (b.owner !== owner || b.dead || !b.completed) continue;
      const p = b.def.power || 0;
      if (p > 0) produced += p; else used += -p;
    }
    return { produced, used, low: used > produced };
  }
  const PRODUCTION_CATEGORIES = ['infantry', 'vehicles', 'naval', 'air'];
  const PRODUCER_TYPE = { infantry: 'barracks', vehicles: 'factory', naval: 'drydock', air: 'airbase' };
  const PRODUCER_LABEL = { infantry: 'NEED BARRACKS', vehicles: 'NEED WAR FACTORY', naval: 'NEED DRYDOCK', air: 'NEED AIRFIELD' };
  function unitCategory(type) {
    const role = UNITS[type].role;
    if (role === 'Infantry') return 'infantry';
    if (role === 'Navy') return 'naval';
    if (role === 'Air') return 'air';
    return 'vehicles';
  }
  function producerFor(category) {
    const type = PRODUCER_TYPE[category] || 'factory';
    return G.buildings.find((b) => b.owner === PLAYER && b.type === type && b.completed && !b.dead) || null;
  }
  function unitLockReason(type) {
    const def = UNITS[type];
    const missing = missingRequirements(PLAYER, def.req);
    if (missing.length) return `NEED ${missing.map((r) => BUILDINGS[r].name.toUpperCase()).join(' + ')}`;
    const cat = unitCategory(type);
    if (!producerFor(cat)) return PRODUCER_LABEL[cat];
    return '';
  }
  function structureLockReason(type) {
    const def = BUILDINGS[type];
    const missing = missingRequirements(PLAYER, def.req);
    if (missing.length) return `NEED ${missing.map((r) => BUILDINGS[r].name.toUpperCase()).join(' + ')}`;
    if (def.unique && G.buildings.some((b) => b.owner === PLAYER && b.type === type && !b.dead)) return 'LIMIT 1';
    return '';
  }
  function unitButtonAvailable(type) { return !unitLockReason(type); }
  function structureButtonAvailable(type) { return !structureLockReason(type); }

  // -------------------------------------------------------------------------
  // Building placement
  // -------------------------------------------------------------------------
  function tileRectGap(ax, ay, aw, ah, bx, by, bw, bh) {
    const dx = Math.max(0, bx - (ax + aw), ax - (bx + bw));
    const dy = Math.max(0, by - (ay + ah), ay - (by + bh));
    return Math.max(dx, dy);
  }
  function canPlaceStructure(type, tx, ty, ignoreCost) {
    const def = BUILDINGS[type];
    if (!def || !def.buildable) return { ok: false, reason: 'Not available' };
    if (!ignoreCost && G.credits < def.cost) return { ok: false, reason: 'Not enough credits' };
    const size = def.size;
    if (tx < 0 || ty < 0 || tx + size > MAP_W || ty + size > MAP_H) return { ok: false, reason: 'Place it inside the map' };
    const waterOnly = !!def.waterOnly;
    for (let y = ty; y < ty + size; y++) for (let x = tx; x < tx + size; x++) {
      if (waterOnly) {
        if (!isOpenWater(x, y)) return { ok: false, reason: 'Place on open water' };
      } else if (!isWalkable(x, y)) return { ok: false, reason: 'Blocked ground / building' };
    }
    const rect = { x: tx * TILE, y: ty * TILE, w: size * TILE, h: size * TILE };
    for (const o of G.ore) {
      if (o.amount <= 0.5) continue;
      if (pointToRectDist(o.x, o.y, { x: rect.x - 12, y: rect.y - 12, w: rect.w + 24, h: rect.h + 24 }) <= ORE_RADIUS * TILE * 0.7) return { ok: false, reason: 'Ore field in the way' };
    }
    for (const u of G.units) {
      if (u.dead || u.def.flying) continue;
      if (u.x > rect.x - 8 && u.x < rect.x + rect.w + 8 && u.y > rect.y - 8 && u.y < rect.y + rect.h + 8) return { ok: false, reason: 'Move units off the site' };
    }
    // must be near an existing completed player building
    let near = false;
    for (const b of G.buildings) {
      if (b.owner !== PLAYER || !b.completed || b.dead) continue;
      if (tileRectGap(tx, ty, size, size, b.tx, b.ty, b.size, b.size) <= BUILD_RADIUS) { near = true; break; }
    }
    if (!near) return { ok: false, reason: `Too far from base (${BUILD_RADIUS} tiles)` };
    return { ok: true, reason: '' };
  }
  function placeStructureAt(worldX, worldY) {
    if (!G.placing) return false;
    const type = G.placing;
    const def = BUILDINGS[type];
    const size = def.size;
    const tx = Math.round(worldX / TILE - size / 2), ty = Math.round(worldY / TILE - size / 2);
    const check = canPlaceStructure(type, tx, ty);
    if (!check.ok) {
      showToast(check.reason, 'warn'); A.sfx('deny');
      G.placing = (check.reason === 'Not enough credits') ? null : G.placing;
      return false;
    }
    G.credits -= def.cost;
    const b = spawnBuilding(type, PLAYER, tx, ty, { completed: false });
    b.buildLeft = def.time;
    G.placing = null;
    A.sfx('build');
    showToast(`${def.name} under construction — ${def.time.toFixed(0)}s`, '', 1500);
    for (const u of G.units) if (u.path) u.needsRepath = true;
    updateItemStates();
    return true;
  }
  function cancelPlacement() {
    if (!G.placing) return;
    G.placing = null;
    updateItemStates();
    showToast('Placement cancelled', '', 1200);
  }
  function completeBuilding(b) {
    b.completed = true; b.buildLeft = 0;
    if (b.owner === PLAYER) {
      G.stats.structures++;
      if (b.def.spawns && b.def.spawns.includes('harvester')) spawnHarvesterFor(b);
      if (b.def.superweapon) pushComms(`${b.def.name} online — charging`, 'info', { tag: 'HQ', ms: 5200, sfx: false });
      else pushComms('Construction complete', 'good', { tag: 'HQ', ms: 5000 });
      A.sfx('ready');
    }
    if (b.owner === ENEMY && (b.type === 'barracks' || b.type === 'factory')) { /* waves already handle themselves */ }
  }
  function selectedOwnBuilding() {
    if (!G.selection.buildingId) return null;
    return G.buildings.find((b) => b.id === G.selection.buildingId && b.owner === PLAYER && !b.dead) || null;
  }
  function toggleRepair() {
    if (G.state !== 'playing' || G.paused) return;
    const b = selectedOwnBuilding();
    if (!b) { showToast('Select one of your buildings first', 'warn', 1500); A.sfx('deny'); return; }
    if (!b.completed) { showToast('Finish construction before repairing', 'warn', 1600); A.sfx('deny'); return; }
    if (b.hp >= b.maxHp - 0.01) { showToast(`${b.def.name} is already at full health`, '', 1400); return; }
    if (!b.repairing && G.credits < 1) { showToast('Not enough credits to repair', 'warn', 1600); A.sfx('deny'); return; }
    b.repairing = !b.repairing;
    A.sfx('click');
    showToast(b.repairing ? `Repairing ${b.def.name} — drains credits as it heals` : 'Repair stopped', '', 1800);
    updateHud();
  }
  function updateRepairs(dt) {
    for (const b of G.buildings.slice()) {
      if (b.dead || !b.repairing) continue;
      if (b.owner !== PLAYER || !b.completed) { b.repairing = false; continue; }
      if (b.hp >= b.maxHp - 0.01) {
        b.hp = b.maxHp; b.repairing = false;
        pushComms(`${b.def.name} repaired`, 'good', { tag: 'FIELD', ms: 3200, sfx: false });
        A.sfx('ready', { vol: 0.35 });
        continue;
      }
      if (G.credits <= 0) { b.repairing = false; showToast('Repair halted — out of credits', 'warn', 1800); continue; }
      const heal = Math.min(24 * dt, b.maxHp - b.hp);
      const cost = heal * 0.5;
      if (G.credits < cost) {
        const frac = G.credits / Math.max(0.0001, cost);
        b.hp += heal * frac; G.credits = 0; b.repairing = false;
      } else {
        b.hp += heal; G.credits -= cost;
        if (Math.random() < dt * 7) addEffect('spark', b.x + rand(-b.w * 0.35, b.w * 0.35), b.y + rand(-b.h * 0.35, b.h * 0.35), { life: 0.35, color: '#8ff0b5', r: 2, r1: 6 });
      }
    }
  }
  function isRallyBuilding(type) { return type === 'barracks' || type === 'factory' || type === 'drydock' || type === 'airbase'; }
  function setRallyPoint(b, x, y) {
    if (!b || b.owner !== PLAYER || !isRallyBuilding(b.type)) return false;
    const t = b.type === 'drydock' ? nearestWater(Math.floor(x / TILE), Math.floor(y / TILE), 12) : nearestWalkable(Math.floor(x / TILE), Math.floor(y / TILE), 8);
    if (!t) { showToast(b.type === 'drydock' ? 'Set a naval rally point on open water' : 'Cannot place a rally point there', 'warn', 1600); A.sfx('deny'); return false; }
    b.rallyX = t.tx * TILE + TILE / 2; b.rallyY = t.ty * TILE + TILE / 2;
    addEffect('spark', b.rallyX, b.rallyY, { life: 0.4, color: '#ffe2a1', r: 4, r1: 18 });
    A.sfx('select');
    showToast(`${b.def.name} rally point set`, '', 1500);
    return true;
  }
  function sellSelectedBuilding() {
    if (G.state !== 'playing' || G.paused) return;
    const b = selectedOwnBuilding();
    if (!b) { showToast('Select one of your buildings first', 'warn', 1500); A.sfx('deny'); return; }
    if (b.type === 'hq') { showToast('The Command Post cannot be sold', 'warn', 1700); A.sfx('deny'); return; }
    const refund = Math.floor((b.def.cost || 0) * 0.5);
    removeBuildingSoft(b, refund);
  }
  function removeBuildingSoft(b, refund) {
    if (!b || b.dead) return;
    b.dead = true; b.hp = 0; b.repairing = false;
    markBuildingTiles(b, false);
    const i = G.buildings.indexOf(b); if (i >= 0) G.buildings.splice(i, 1);
    if (G.selection.buildingId === b.id) G.selection.buildingId = null;
    syncSelection();
    G.credits += refund || 0;
    addEffect('smoke', b.x, b.y - 8, { r: 36, life: 1.1, maxLife: 1.1, color: '#4b4a43', vx: 6, vy: -18 });
    addEffect('smoke', b.x + 18, b.y + 8, { r: 28, life: 0.9, maxLife: 0.9, color: '#4b4a43', vx: -6, vy: -16 });
    A.sfx('sell');
    showToast(`${b.def.name} sold${refund ? ` — refund $${refund}` : ''}`, '', 1900);
    pushComms(`${b.def.name} sold${refund ? ` (+$${refund})` : ''}`, 'info', { tag: 'FIELD', ms: 3400, sfx: false });
    updateHud();
  }

  // -------------------------------------------------------------------------
  // Production queues
  // -------------------------------------------------------------------------
  function queueUnit(type) {
    const def = UNITS[type];
    if (!def || def.support) return false;
    const reason = unitLockReason(type);
    if (reason) { showToast(reason.replace('NEED ', 'Requires ').toLowerCase().replace(/^./, (c) => c.toUpperCase()), 'warn'); A.sfx('deny'); return false; }
    if (G.credits < def.cost) { showToast(`Not enough credits — need $${def.cost}`, 'warn'); A.sfx('deny'); return false; }
    G.credits -= def.cost;
    const cat = unitCategory(type);
    G.prod[cat].queue.push({ type });
    A.sfx('build');
    if (G.prod[cat].queue.length === 1) showToast(`${def.name} queued`, '', 1200);
    updateItemStates();
    return true;
  }
  function findFreeWaterSpotNear(x, y, radius = 16, extra = 4, maxR = 10, ignore = null) {
    const tx0 = Math.floor(x / TILE), ty0 = Math.floor(y / TILE);
    for (let r = 0; r <= maxR; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const tx = tx0 + dx, ty = ty0 + dy;
        if (!isOpenWater(tx, ty)) continue;
        const cx = tx * TILE + TILE / 2, cy = ty * TILE + TILE / 2;
        let blocked = false;
        for (const u of G.units) { if (u.dead || u === ignore || u.def.flying) continue; if (dist(cx, cy, u.x, u.y) < radius + u.radius + extra) { blocked = true; break; } }
        if (!blocked) return { x: cx, y: cy };
      }
    }
    return null;
  }
  function spawnProducedUnit(type, producer) {
    const def = UNITS[type];
    const custom = producer && producer.rallyX != null;
    if (def.naval) {
      let spot = producer ? findFreeWaterSpotNear(producer.x, producer.y, def.radius, 5, 9) : null;
      if (!spot) spot = nearestWaterWorld(producer ? producer.x : playerRally().x, producer ? producer.y : playerRally().y, 30);
      if (!spot) return null;
      const u = spawnUnit(type, PLAYER, spot.x, spot.y, { angle: -Math.PI / 2 });
      if (custom && isOpenWaterWorld(producer.rallyX, producer.rallyY)) {
        const dest = findFreeWaterSpotNear(producer.rallyX + rand(-24, 24), producer.rallyY + rand(-18, 18), def.radius, 4, 6) || { x: producer.rallyX, y: producer.rallyY };
        u.order = { type: 'move', x: dest.x, y: dest.y };
      }
      return u;
    }
    if (def.flying) {
      const bx = producer ? producer.x : playerRally().x, by = producer ? producer.y : playerRally().y;
      const spot = { x: clamp(bx + rand(-26, 26), 40, WORLD_W - 40), y: clamp(by - 46 - rand(0, 22), 40, WORLD_H - 40) };
      const u = spawnUnit(type, PLAYER, spot.x, spot.y, { angle: -Math.PI / 2 });
      const rally = custom ? { x: producer.rallyX, y: producer.rallyY } : { x: bx, y: by - 72 };
      u.order = { type: 'move', x: clamp(rally.x + rand(-26, 26), 30, WORLD_W - 30), y: clamp(rally.y + rand(-16, 16), 30, WORLD_H - 30) };
      return u;
    }
    let spot = null;
    if (producer) spot = findFreeSpotOnFootprint(producer.x, producer.y + producer.h * 0.4, def.radius, 6, 12);
    if (!spot) spot = findFreeSpotNear(playerRally().x, playerRally().y, def.radius, 6, 14);
    if (!spot) spot = { x: producer.x, y: producer.y + producer.h * 0.6 };
    const u = spawnUnit(type, PLAYER, spot.x, spot.y, { angle: -Math.PI / 2 });
    // Fresh units walk to their producer's rally point (or the base-front default) so armies form up.
    const rally = custom ? { x: producer.rallyX, y: producer.rallyY } : playerRally();
    const rx = rally.x + (custom ? rand(-22, 22) : rand(-58, 58)), ry = rally.y + (custom ? rand(-16, 16) : rand(-22, 22));
    const dest = findFreeSpotNear(rx, ry, def.radius, 5, 8) || { x: rally.x, y: rally.y };
    u.order = { type: 'move', x: dest.x, y: dest.y };
    return u;
  }
  function updateProduction(dt) {
    for (const cat of PRODUCTION_CATEGORIES) {
      const q = G.prod[cat];
      if (!q.queue.length) { q.progress = 0; continue; }
      const producer = producerFor(cat);
      if (!producer) continue;
      const item = q.queue[0];
      const def = UNITS[item.type];
      const rate = powerStats(PLAYER).low ? POWER_RATE_LOW : 1;
      q.progress += (dt * rate) / Math.max(0.25, def.time);
      if (q.progress >= 1) {
        q.progress = 0;
        q.queue.shift();
        const u = spawnProducedUnit(item.type, producer);
        G.stats.built++;
        if (producer) addEffect('ring', producer.x, producer.y, { r: 14, r1: Math.max(producer.w, 60) * 0.75, life: 0.55, maxLife: 0.55, color: '#bfe9ff' });
        A.sfx('ready');
        if (u && G.scene.id === 'bay' && G.stats.built === 1) showToast('First unit ready — press F to select your army', '', 2200);
        if (q.queue.length) { /* loop next frame */ }
      }
    }
  }
  function updateConstruction(dt) {
    for (const b of G.buildings.slice()) {
      if (b.dead) continue;
      if (b.flash > 0) b.flash -= dt;
      if (b.muzzle > 0) b.muzzle -= dt;
      if (!b.completed) {
        b.buildLeft -= dt;
        if (b.buildLeft <= 0) completeBuilding(b);
      }
      if (b.completed) {
        emitDamageSmoke(b, dt);
        if (b.hp > b.maxHp * 0.42) {
          b.fxT = (b.fxT || 0) + dt;
          const plume = b.type === 'power' ? { col: '#dfe9ec', r: 7, iv: 0.8 } : b.type === 'refinery' ? { col: '#6d665b', r: 9, iv: 1.2 } : b.type === 'factory' ? { col: '#7a756c', r: 8, iv: 1.2 } : b.type === 'drydock' ? { col: '#d3e4ea', r: 6, iv: 1.5 } : null;
          if (plume && b.fxT >= plume.iv) {
            b.fxT = 0;
            addEffect('smoke', b.x + rand(-b.w * 0.18, b.w * 0.18), b.top + rand(9, 20), { r: plume.r + rand(0, 4), life: rand(1.1, 1.8), maxLife: 1.8, color: plume.col, vx: rand(-4, 4) + 6, vy: rand(-24, -14) });
          }
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // Targets, firing, projectiles
  // -------------------------------------------------------------------------
  function targetIsAlive(t) { return t && !t.dead; }
  function nearestEnemyFor(owner, x, y, range, fromUnit, attackerDef) {
    let best = null, bestD = range;
    for (const u of G.units) {
      if (u.dead || u.owner === owner) continue;
      if (attackerDef && !canAttackTarget(attackerDef, u)) continue;
      const d = Math.max(0, dist(x, y, u.x, u.y) - u.radius - (fromUnit ? fromUnit.radius : 0));
      if (d <= bestD) { bestD = d; best = u; }
    }
    for (const b of G.buildings) {
      if (b.dead || b.owner === owner) continue;
      if (attackerDef && !canAttackTarget(attackerDef, b)) continue;
      const d = Math.max(0, pointToRectDist(x, y, b.rect) - (fromUnit ? fromUnit.radius : 0));
      if (d <= bestD) { bestD = d; best = b; }
    }
    return best;
  }
  function nearestEnemyForUnit(u, range) { return nearestEnemyFor(u.owner, u.x, u.y, range, u, u.def); }
  function soundPan(x) {
    const cx = G && G.camera ? G.camera.x + VIEW_W / 2 : VIEW_W / 2;
    return clamp((x - cx) / (VIEW_W * 0.6), -0.85, 0.85);
  }
  function weaponSound(type) {
    if (type === 'rifle' || type === 'buggy') return 'rifle';
    if (type === 'rocket' || type === 'rocket_turret') return 'rocket';
    if (type === 'incinerator') return 'flame';
    if (type === 'turret') return 'rifle';
    if (type === 'arc') return 'thunder';
    if (type === 'cutter' || type === 'destroyer') return 'naval';
    if (type === 'kestrel') return 'airgun';
    if (type === 'bomber') return 'bomb';
    return 'cannon';
  }
  function fireProjectile(owner, x, y, target, damage, mult, speed, splash, sourceType, sourceEntity) {
    const tc = entityCenter(target);
    const srcAA = !!(sourceEntity && isAntiAir(sourceEntity.def));
    G.projectiles.push({ kind: 'projectile', owner, x, y, sx: x, sy: y, target, tx: tc.x, ty: tc.y, damage, mult, speed: speed || 500, splash: splash || 0, sourceType, sourceEntity: sourceEntity || null, antiAir: srcAA, life: 0, dead: false, trailT: 0 });
    addEffect('flash', x, y, { r: sourceType === 'siege' ? 22 : sourceType === 'destroyer' || sourceType === 'bomber' ? 18 : 12, life: 0.11, maxLife: 0.11, color: '#fff0c4' });
    A.sfx(weaponSound(sourceType), { pan: soundPan(x) });
  }
  function fireUnitAt(u, target) {
    const def = u.def;
    if (u.cd > 0) return;
    u.cd = def.cooldown;
    const tc = entityCenter(target);
    u.angle = Math.atan2(tc.y - u.y, tc.x - u.x);
    u.muzzle = 0.09;
    const muzzleX = u.x + Math.cos(u.angle) * 10, muzzleY = u.y + Math.sin(u.angle) * 10;
    if (def.beam) {
      dealDamage(target, unitDamage(u), u.owner, { mult: def.mult, attacker: u });
      addEffect('beam', muzzleX, muzzleY, { x2: tc.x, y2: tc.y, width: 4.2, life: 0.24, maxLife: 0.24, color: u.owner === PLAYER ? '#a6efff' : '#ffab8c' });
      addEffect('glow', tc.x, tc.y, { r: 30, life: 0.28, maxLife: 0.28, color: u.owner === PLAYER ? '#c8f6ff' : '#ffd0b5' });
      addEffect('ring', tc.x, tc.y, { r: 8, r1: 34, life: 0.32, maxLife: 0.32, color: u.owner === PLAYER ? '#93e4ff' : '#ffb297' });
      addEffect('flash', muzzleX, muzzleY, { r: 18, life: 0.12, maxLife: 0.12, color: '#dffbff' });
      G.shake = Math.max(G.shake || 0, 1.5);
      A.sfx('beam');
      return;
    }
    fireProjectile(u.owner, muzzleX, muzzleY, target, unitDamage(u), def.mult, def.projSpeed, def.splash || 0, u.type, u);
  }
  function chainArcTargets(b, target, w) {
    const used = new Set([target]);
    const list = [target];
    let last = target;
    while (list.length < (w.chain || 1)) {
      const lc = entityCenter(last);
      let best = null, bestD = w.chainRange || 90;
      for (const u of G.units) {
        if (u.dead || u.owner === b.owner || used.has(u) || !canAttackTarget(b.def, u)) continue;
        const d = dist(lc.x, lc.y, u.x, u.y) - u.radius;
        if (d < bestD) { bestD = d; best = u; }
      }
      for (const ob of G.buildings) {
        if (ob.dead || ob.owner === b.owner || used.has(ob) || !canAttackTarget(b.def, ob)) continue;
        const d = pointToRectDist(lc.x, lc.y, ob.rect);
        if (d < bestD) { bestD = d; best = ob; }
      }
      if (!best) break;
      list.push(best); used.add(best); last = best;
    }
    return list;
  }
  function fireBuildingAt(b, target) {
    const w = b.def.weapon;
    if (b.cd > 0) return;
    const tc = entityCenter(target);
    b.angle = Math.atan2(tc.y - b.y, tc.x - b.x);
    b.cd = w.cooldown * (powerStats(b.owner).low ? LOW_POWER_TURRET_MUL : 1);
    b.muzzle = 0.09;
    if (w.chain) {
      const targets = chainArcTargets(b, target, w);
      let prev = { x: b.x + Math.cos(b.angle) * b.w * 0.3, y: b.y + Math.sin(b.angle) * b.w * 0.3 };
      for (const t of targets) {
        const c = entityCenter(t);
        dealDamage(t, w.damage, b.owner, { mult: w.mult, attacker: b });
        addEffect('lightning', prev.x, prev.y, { x2: c.x, y2: c.y, color: '#c4efff', width: 3, life: 0.24, maxLife: 0.24 });
        addEffect('glow', c.x, c.y, { r: 24, life: 0.25, maxLife: 0.25, color: '#c4efff' });
        prev = c;
      }
      G.shake = Math.max(G.shake || 0, 1.8);
      A.sfx('thunder', { vol: 0.65 });
      return;
    }
    fireProjectile(b.owner, prevx(b), prevy(b), target, w.damage, w.mult, w.projSpeed, 0, b.type, b);
  }
  function prevx(b) { return b.x + Math.cos(b.angle) * (b.w * 0.32); }
  function prevy(b) { return b.y + Math.sin(b.angle) * (b.w * 0.32); }
  function updateProjectiles(dt) {
    for (const p of G.projectiles) {
      if (p.dead) continue;
      p.life += dt;
      if (targetIsAlive(p.target)) { const c = entityCenter(p.target); p.tx = c.x; p.ty = c.y; }
      const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy);
      const step = p.speed * dt;
      if (d <= step + 6) {
        p.x = p.tx; p.y = p.ty; p.dead = true;
        const impactX = p.tx, impactY = p.ty;
        if (p.splash > 0) {
          const targets = [];
          for (const u of G.units) {
            if (u.dead || u.owner === p.owner) continue;
            if (u.def.flying && !p.antiAir) continue;
            if (dist(impactX, impactY, u.x, u.y) <= p.splash + u.radius) targets.push(u);
          }
          for (const b of G.buildings) if (!b.dead && b.owner !== p.owner && pointToRectDist(impactX, impactY, b.rect) <= p.splash) targets.push(b);
          for (const t of targets) dealDamage(t, p.damage, p.owner, { mult: p.mult, attacker: p.sourceEntity });
          if (isWaterWorld(impactX, impactY)) addWaterBurst(impactX, impactY, p.splash + 20, true);
          else addBoom(impactX, impactY, p.splash + 8, true);
        } else {
          if (targetIsAlive(p.target)) {
            const wasAir = !!p.target.def.flying;
            dealDamage(p.target, p.damage, p.owner, { mult: p.mult, attacker: p.sourceEntity });
            const c = entityCenter(p.target);
            if (wasAir) {
              addEffect('flak', impactX, impactY, { life: 0.4, maxLife: 0.4, r: 16, color: '#ffd7a0', seed: Math.random() });
              addEffect('glow', impactX, impactY, { life: 0.2, maxLife: 0.2, r: 24, color: '#fff0c4' });
              if (p.damage >= 20) A.sfx('flak', { vol: 0.3 });
            } else if (isWaterWorld(impactX, impactY)) {
              addEffect('splash', impactX, impactY, { r: 18, life: 0.4, maxLife: 0.4, color: '#cdeffc', seed: Math.random() });
              addEffect('spark', (impactX + c.x) / 2, (impactY + c.y) / 2, { life: 0.16, color: p.owner === PLAYER ? '#bfe7ff' : '#ffb0a4', r: 2, r1: 7 });
              if (p.damage >= 25) A.sfx('boom', { vol: 0.3 });
            } else {
              addEffect('spark', (impactX + c.x) / 2, (impactY + c.y) / 2, { life: 0.16, color: p.owner === PLAYER ? '#bfe7ff' : '#ffb0a4', r: 2, r1: 7 });
              if (p.damage >= 25) A.sfx('boom', { vol: 0.35 });
            }
          } else {
            if (isWaterWorld(impactX, impactY)) addEffect('splash', impactX, impactY, { r: 14, life: 0.38, maxLife: 0.38, color: '#cdeffc', seed: Math.random() });
            else addEffect('spark', impactX, impactY, { life: 0.14, color: '#ffd9a0', r: 1, r1: 5 });
          }
        }
      } else {
        p.x += dx / d * step; p.y += dy / d * step;
        if (p.sourceType === 'rocket' || p.sourceType === 'rocket_turret' || p.sourceType === 'siege') {
          p.trailT += dt;
          if (p.trailT > 0.045) {
            p.trailT = 0;
            addEffect('smoke', p.x - dx / d * 8, p.y - dy / d * 8, { r: p.sourceType === 'siege' ? 4 : 3, life: 0.35, maxLife: 0.35, color: '#59564d', vx: rand(-3, 3), vy: rand(-10, -2) });
          }
        }
      }
    }
    G.projectiles = G.projectiles.filter((p) => !p.dead);
  }
  function updateTurrets(dt) {
    for (const b of G.buildings.slice()) {
      if (b.dead || !b.completed || !b.def.weapon) continue;
      if (b.cd > 0) b.cd -= dt;
      if (b.cd > 0) continue;
      const w = b.def.weapon;
      const t = nearestEnemyFor(b.owner, b.x, b.y, w.range + b.w * 0.25, null, b.def);
      if (t) fireBuildingAt(b, t);
    }
  }

  // -------------------------------------------------------------------------
  // Unit orders and AI
  // -------------------------------------------------------------------------
  function clearPath(u) { u.path = null; u.pathIndex = 0; u.needsRepath = false; u.pathGoalX = undefined; u.pathGoalY = undefined; }
  function setOrder(u, order) {
    if (!u || u.dead || u.def.support) return;
    u.order = order; u.engage = order.type === 'attack' ? order.target : null; clearPath(u);
  }
  function moveUnitTo(u, tx, ty, dt) {
    const step = u.def.speed * dt * ((u.rank || 0) >= 2 ? 1.1 : 1);
    if (u.def.flying) {
      const dx = tx - u.x, dy = ty - u.y, d = Math.hypot(dx, dy);
      if (d <= Math.max(step, 8)) return true;
      u.x += dx / d * step; u.y += dy / d * step;
      u.angle = Math.atan2(dy, dx);
      u.x = clamp(u.x, 20, WORLD_W - 20); u.y = clamp(u.y, 20, WORLD_H - 20);
      return false;
    }
    const mode = u.def.naval ? 'water' : 'land';
    const isPass = mode === 'water' ? isOpenWater : isWalkable;
    const needNew = !u.path || u.pathGoalX == null || dist(tx, ty, u.pathGoalX, u.pathGoalY) > 20 || u.needsRepath;
    if (needNew) {
      u.path = findPath(u.x, u.y, tx, ty, mode); u.pathIndex = 0; u.pathGoalX = tx; u.pathGoalY = ty; u.needsRepath = false;
    }
    if (!u.path || u.pathIndex >= u.path.length) return true;
    let wp = u.path[u.pathIndex];
    if (!isPass(Math.floor(wp.x / TILE), Math.floor(wp.y / TILE))) { u.needsRepath = true; return false; }
    const dx = wp.x - u.x, dy = wp.y - u.y, d = Math.hypot(dx, dy);
    if (d <= Math.max(step, 3)) {
      u.x = wp.x; u.y = wp.y; u.pathIndex++;
      if (u.pathIndex >= u.path.length) return true;
      wp = u.path[u.pathIndex];
      u.angle = Math.atan2(wp.y - u.y, wp.x - u.x);
    } else {
      u.x += dx / d * step; u.y += dy / d * step;
      u.angle = Math.atan2(dy, dx);
    }
    u.x = clamp(u.x, 4, WORLD_W - 4); u.y = clamp(u.y, 4, WORLD_H - 4);
    return false;
  }
  function updateCombatUnit(u, dt) {
    if (u.dead) return;
    if (u.cd > 0) u.cd -= dt;
    if (u.flash > 0) u.flash -= dt;
    if (u.muzzle > 0) u.muzzle -= dt;
    const def = u.def;
    if (u.engage && u.engage.dead) u.engage = null;
    const order = u.order;
    if (order.type === 'attack' && (!order.target || order.target.dead)) {
      u.order = { type: 'idle' }; u.engage = null; clearPath(u);
    }
    // acquire for aggressive stances
    if ((u.order.type === 'attackMove' || u.order.type === 'guard') && !u.engage) {
      const aggro = def.aggro || def.range + 60;
      let cand = nearestEnemyForUnit(u, aggro);
      if (cand && u.order.type === 'guard') {
        const c = entityCenter(cand);
        if (dist(c.x, c.y, u.order.x, u.order.y) > (u.order.leash || 270)) cand = null;
      }
      if (cand) u.engage = cand;
    }
    if (u.order.type === 'guard' && u.engage) {
      const c = entityCenter(u.engage);
      if (dist(c.x, c.y, u.order.x, u.order.y) > (u.order.leash || 270)) u.engage = null;
    }
    const chasing = u.order.type === 'attack' || u.order.type === 'attackMove' || u.order.type === 'guard';
    let tgt = u.engage;
    if (!tgt && !chasing) tgt = nearestEnemyForUnit(u, def.range + 2);
    if (tgt) {
      const c = entityCenter(tgt);
      const d = edgeDist(u, tgt);
      if (d <= def.range) {
        u.angle = Math.atan2(c.y - u.y, c.x - u.x);
        if (u.cd <= 0) fireUnitAt(u, tgt);
        if (chasing) clearPath(u);
        else if (u.order.type === 'move') { if (moveUnitTo(u, u.order.x, u.order.y, dt)) u.order = { type: 'idle' }; }
        return;
      }
      // The commanded target is out of range: return fire at anything else in range while advancing.
      // This prevents attack orders from walking through an enemy army without shooting back.
      if (u.cd <= 0) {
        const other = nearestEnemyForUnit(u, def.range + 1);
        if (other && other !== tgt) {
          const oc = entityCenter(other);
          u.angle = Math.atan2(oc.y - u.y, oc.x - u.x);
          fireUnitAt(u, other);
        }
      }
      if (chasing) {
        moveUnitTo(u, c.x, c.y, dt);
        return;
      }
      if (u.order.type === 'move') {
        if (moveUnitTo(u, u.order.x, u.order.y, dt)) u.order = { type: 'idle' };
      }
      return;
    }
    // no current target
    if (u.order.type === 'attack') { u.order = { type: 'idle' }; u.engage = null; return; }
    if (u.order.type === 'attackMove') {
      u.engage = null;
      if (moveUnitTo(u, u.order.x, u.order.y, dt)) { u.order = { type: 'idle' }; clearPath(u); }
      return;
    }
    if (u.order.type === 'move') {
      if (moveUnitTo(u, u.order.x, u.order.y, dt)) { u.order = { type: 'idle' }; clearPath(u); }
      return;
    }
    if (u.order.type === 'guard') {
      const dPost = dist(u.x, u.y, u.order.x, u.order.y);
      if (dPost > 12) moveUnitTo(u, u.order.x, u.order.y, dt);
      else clearPath(u);
      return;
    }
    if (u.engage) u.engage = null;
  }
  function emitUnitTrail(u, dt, px, py) {
    if (u.dead) return;
    const def = u.def;
    if (Math.hypot(u.x - px, u.y - py) < 0.15) return;
    u.trailT = (u.trailT || 0) + dt;
    const interval = def.flying ? 0.07 : def.naval ? 0.09 : def.role === 'Vehicle' ? 0.15 : 0.22;
    if (u.trailT < interval) return;
    u.trailT = 0;
    const back = def.flying ? 12 : u.radius * 0.75;
    const bx = u.x - Math.cos(u.angle || 0) * back, by = u.y - Math.sin(u.angle || 0) * back;
    if (def.flying) addEffect('smoke', bx, by, { r: rand(2.4, 3.8), life: 0.55, maxLife: 0.55, color: '#dfeaf0', vx: rand(-2, 2), vy: rand(-3, 3) });
    else if (def.naval) addEffect('wake', bx, by, { r: u.radius * 0.65, life: 0.9, maxLife: 0.9, color: '#e1f5fc', angle: u.angle || 0 });
    else if (def.role === 'Vehicle') addEffect('dust', bx, by + 4, { r: u.radius * 0.48, life: 0.55, maxLife: 0.55, color: G.scene.id === 'moscow' ? '#e8eef5' : '#b9ab8f', vx: rand(-5, 5), vy: rand(-3, 2) });
    if (!def.flying && !def.naval && (def.role === 'Vehicle' || def.role === 'Support')) {
      // fading tread prints behind armour and harvesters
      u.trackT = (u.trackT || 0) + interval;
      if (u.trackT >= 0.24) {
        u.trackT = 0;
        addDecal(u.x, u.y, Math.max(5, u.radius * 0.6), 'track', u.angle || 0);
      }
    }
  }
  function emitDamageSmoke(e, dt) {
    if (!e || e.dead) return;
    const frac = clamp(e.hp / Math.max(1, e.maxHp), 0, 1);
    if (frac >= 0.42 || frac <= 0) { e.smokeT = 0; return; }
    e.smokeT = (e.smokeT || 0) + dt;
    const interval = 0.22 + frac * 0.26;
    if (e.smokeT < interval) return;
    e.smokeT = 0;
    const spread = e.kind === 'building' ? Math.min(e.w, e.h) * 0.28 : e.radius * 0.45;
    const baseR = e.kind === 'building' ? 10 : 4.5;
    addEffect('smoke', e.x + rand(-spread, spread), e.y + rand(-spread, spread * 0.6), { r: baseR + frac * 8 + rand(0, 5), life: rand(0.9, 1.6), maxLife: 1.6, color: frac < 0.18 ? '#2a2622' : '#3a3732', vx: rand(-7, 7), vy: rand(-22, -8) });
    if (Math.random() < 0.24) addEffect('glow', e.x + rand(-spread, spread), e.y + rand(-spread, spread * 0.5), { r: 9 + rand(0, 6), life: 0.25, maxLife: 0.25, color: '#ff9a52' });
    if (frac < 0.24 && Math.random() < 0.58) addEffect('flame', e.x + rand(-spread, spread), e.y + rand(-spread * 0.4, spread * 0.2), { r: baseR * rand(0.7, 1.05), life: rand(0.3, 0.5), maxLife: 0.5, color: '#ffb04a' });
  }
  function updateUnits(dt) {
    for (const u of G.units.slice()) {
      if (u.dead) continue;
      const px = u.x, py = u.y;
      if (u.def.support) updateHarvester(u, dt);
      else updateCombatUnit(u, dt);
      if (u.dead) continue;
      emitUnitTrail(u, dt, px, py);
      emitDamageSmoke(u, dt);
    }
  }

  // -------------------------------------------------------------------------
  // Harvesting
  // -------------------------------------------------------------------------
  function nearestRefineryFor(u) {
    let best = null, bd = Infinity;
    for (const b of G.buildings) {
      if (b.owner !== PLAYER || b.type !== 'refinery' || !b.completed || b.dead) continue;
      const d = dist(u.x, u.y, b.x, b.y);
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }
  function updateHarvester(u, dt) {
    if (u.flash > 0) u.flash -= dt;
    switch (u.phase) {
      case 'seek': {
        let best = null, bd = Infinity;
        for (const o of G.ore) { if (o.amount <= 0.5) continue; const d = dist(u.x, u.y, o.x, o.y); if (d < bd) { bd = d; best = o; } }
        if (!best) return;
        u.oreTarget = best; u.phase = 'toOre'; clearPath(u); return;
      }
      case 'toOre': {
        const o = u.oreTarget;
        if (!o || o.amount <= 0.5) { u.phase = 'seek'; u.oreTarget = null; return; }
        const done = moveUnitTo(u, o.x, o.y, dt);
        if (done || dist(u.x, u.y, o.x, o.y) < 26) { u.phase = 'mining'; clearPath(u); }
        return;
      }
      case 'mining': {
        const o = u.oreTarget;
        if (!o || o.amount <= 0.5) { u.phase = 'seek'; return; }
        const take = Math.min(HARVEST_RATE * dt, u.maxCargo - u.cargo, o.amount);
        o.amount -= take; u.cargo += take; G.stats.ore += take;
        u.angle = Math.atan2(o.y - u.y, o.x - u.x);
        if (u.cargo >= u.maxCargo - 0.5 || o.amount <= 0.5) {
          u.phase = 'toRefinery'; u.refineryTarget = nearestRefineryFor(u); clearPath(u);
          if (!u.refineryTarget) { u.phase = 'hold'; }
        }
        return;
      }
      case 'toRefinery': {
        let ref = u.refineryTarget;
        if (!ref || ref.dead || !ref.completed) {
          ref = nearestRefineryFor(u); u.refineryTarget = ref; clearPath(u);
        }
        if (!ref) { u.phase = 'hold'; return; }
        if (buildingEdgeDistToPoint(ref, u.x, u.y) <= 34) { u.phase = 'unloading'; u.unloadAcc = 0; clearPath(u); return; }
        moveUnitTo(u, ref.x, ref.y, dt);
        return;
      }
      case 'unloading': {
        const ref = u.refineryTarget;
        if (!ref || ref.dead) { u.phase = 'toRefinery'; return; }
        if (u.cargo <= 0.2) { u.phase = 'seek'; u.oreTarget = null; return; }
        const amt = Math.min(u.cargo, UNLOAD_RATE * dt);
        u.cargo -= amt; G.credits += amt; u.unloadAcc += amt;
        if (u.unloadAcc >= 25) { u.unloadAcc = 0; A.sfx('harvest'); addFloatText(`+${Math.round(25)}`, ref.x, ref.y - ref.h * 0.5, '#ffe4a8'); }
        return;
      }
      case 'hold': {
        if (u.cargo <= 0.2) { u.phase = 'seek'; return; }
        const ref = nearestRefineryFor(u);
        if (ref) { u.refineryTarget = ref; u.phase = 'toRefinery'; clearPath(u); }
        return;
      }
      default: u.phase = 'seek';
    }
  }

  // -------------------------------------------------------------------------
  // Enemy waves / starting forces
  // -------------------------------------------------------------------------
  function playerRally() { const a = BASE_ANCHOR[PLAYER]; return { x: (a.x + 6.5) * TILE, y: (a.y + 11.3) * TILE }; }
  function enemyRally() { const a = BASE_ANCHOR[ENEMY]; return { x: (a.x + 4.6) * TILE, y: (a.y + 9.3) * TILE }; }
  function playerHq() { return G.buildings.find((b) => b.owner === PLAYER && b.type === 'hq' && !b.dead); }
  function enemyHq() { return G.buildings.find((b) => b.owner === ENEMY && b.type === 'hq' && !b.dead); }
  function ownerBaseCenter(owner) {
    const hq = G.buildings.find((b) => b.owner === owner && b.type === 'hq' && !b.dead);
    if (hq) return { x: hq.x, y: hq.y };
    const a = BASE_ANCHOR[owner];
    return { x: (a.x + 6) * TILE, y: (a.y + 6) * TILE };
  }
  function ownerNavalAnchor(owner) {
    const dry = G.buildings.find((b) => b.owner === owner && b.type === 'drydock' && b.completed && !b.dead);
    if (dry) return { x: dry.x, y: dry.y, dry: true };
    const b = ownerBaseCenter(owner);
    return nearestWaterWorld(b.x, b.y, 40) || { x: b.x, y: b.y, dry: false };
  }
  function ownerAirAnchor(owner) {
    const air = G.buildings.find((b) => b.owner === owner && b.type === 'airbase' && b.completed && !b.dead);
    if (air) return { x: air.x, y: air.y - 6, air: true };
    const b = ownerBaseCenter(owner);
    return { x: b.x, y: b.y - 6, air: false };
  }
  function spawnStartingUnits(owner, defs) {
    const out = [];
    const ground = defs.filter((t) => UNITS[t] && !UNITS[t].flying && !UNITS[t].naval);
    const special = defs.filter((t) => UNITS[t] && (UNITS[t].flying || UNITS[t].naval));
    const rally = owner === PLAYER ? playerRally() : enemyRally();
    for (let i = 0; i < ground.length; i++) {
      const def = UNITS[ground[i]];
      const angle = owner === PLAYER ? (i / Math.max(1, ground.length)) * TAU - Math.PI / 2 : (i / Math.max(1, ground.length)) * TAU;
      const spot = findFreeSpotNear(
        rally.x + Math.cos(angle) * (owner === PLAYER ? 38 : 46),
        rally.y + Math.sin(angle) * (owner === PLAYER ? 28 : 40),
        def.radius, owner === PLAYER ? 5 : 6, owner === PLAYER ? 14 : 16);
      if (!spot) continue;
      out.push(spawnUnit(ground[i], owner, spot.x, spot.y, { angle: owner === PLAYER ? -Math.PI / 2 : Math.PI }));
    }
    for (let j = 0; j < special.length; j++) {
      const def = UNITS[special[j]];
      const angle = (j / Math.max(1, special.length)) * TAU + (owner === PLAYER ? -Math.PI / 2 : Math.PI / 2);
      let spot = null;
      if (def.naval) {
        const n = ownerNavalAnchor(owner);
        spot = findFreeWaterSpotNear(n.x + (n.dry ? rand(-30, 30) : 0), n.y + (n.dry ? rand(-20, 20) : 0), def.radius, 5, 8);
        if (!spot) spot = nearestWaterWorld(n.x, n.y, 30);
      } else {
        const a = ownerAirAnchor(owner);
        spot = { x: clamp(a.x + Math.cos(angle) * (a.air ? 26 : 44), 30, WORLD_W - 30), y: clamp(a.y - 24 + Math.sin(angle) * 14, 30, WORLD_H - 30) };
      }
      if (!spot) continue;
      out.push(spawnUnit(special[j], owner, spot.x, spot.y, { angle: owner === PLAYER ? -Math.PI / 2 : Math.PI }));
    }
    return out;
  }
  function spawnEnemyGuards() {
    const units = spawnStartingUnits(ENEMY, G.scene.enemyUnits || []);
    for (const u of units) u.order = { type: 'guard', x: u.x, y: u.y, leash: u.def.flying ? 340 : 300 };
  }
  function spawnPlayerArmy() {
    spawnStartingUnits(PLAYER, G.scene.playerUnits || []);
  }
  function spawnWave(wave) {
    const hq = playerHq();
    if (!hq) return;
    const rally = enemyRally();
    let spawned = 0, airCount = 0, seaCount = 0;
    for (const [type, count] of Object.entries(wave.units)) {
      const def = UNITS[type];
      if (!def) continue;
      for (let i = 0; i < count; i++) {
        let spot = null;
        if (def.flying) {
          const a = ownerAirAnchor(ENEMY);
          spot = { x: clamp(a.x + rand(-36, 36), 30, WORLD_W - 30), y: clamp(a.y - 30 - rand(0, 26), 30, WORLD_H - 30) };
        } else if (def.naval) {
          const n = ownerNavalAnchor(ENEMY);
          spot = findFreeWaterSpotNear(n.x + rand(-34, 34), n.y + rand(-24, 24), def.radius, 5, n.dry ? 8 : 14);
          if (!spot) spot = nearestWaterWorld(n.x, n.y, 35);
        } else {
          spot = findFreeSpotNear(rally.x + rand(-64, 64), rally.y + rand(-42, 42), def.radius, 7, 16);
        }
        if (!spot) continue;
        const u = spawnUnit(type, ENEMY, spot.x, spot.y, { angle: Math.PI });
        setOrder(u, { type: 'attackMove', x: hq.x, y: hq.y });
        spawned++;
        if (def.flying) airCount++; else if (def.naval) seaCount++;
      }
    }
    if (spawned) {
      let label = wave.index === 0 ? 'Crimson probe inbound' : 'Crimson assault wave inbound';
      if (airCount && seaCount) label = 'Crimson air and sea raid inbound';
      else if (airCount) label = 'Crimson air raid inbound';
      else if (seaCount) label = 'Crimson flotilla inbound';
      showToast(`INBOUND · ${label} — ${spawned} hostiles`, 'warn', 2800); A.sfx('wave');
    }
  }
  function queueEnemyWaves() {
    G.waves = (G.scene.enemyWaves || []).map((w, i) => ({ at: w.at, units: w.units, index: i, done: false }));
  }
  function updateWaves() {
    const hasProd = G.buildings.some((b) => b.owner === ENEMY && b.completed && !b.dead && (b.type === 'barracks' || b.type === 'factory' || b.type === 'drydock' || b.type === 'airbase'));
    for (const w of G.waves) {
      if (w.done || G.time < w.at) continue;
      w.done = true;
      if (!hasProd) { showToast('Enemy production is crippled — wave cancelled', 'good', 2000); continue; }
      spawnWave(w);
    }
  }
  function queueReinforcements() {
    G.reinforcementsQueue = (G.scene.reinforcements || []).map((r, i) => ({ at: r.at, units: r.units, index: i, done: false }));
  }
  function spawnReinforcements(r) {
    if (!playerHq()) return;
    const rally = playerRally();
    let spawned = 0;
    for (const [type, count] of Object.entries(r.units)) {
      const def = UNITS[type]; if (!def) continue;
      for (let i = 0; i < count; i++) {
        const spot = findFreeSpotNear(rally.x + rand(-60, 60), rally.y + rand(-24, 24), def.radius, 6, 14);
        if (!spot) continue;
        const u = spawnUnit(type, PLAYER, spot.x, spot.y, { angle: -Math.PI / 2 });
        const dest = findFreeSpotNear(rally.x + rand(-40, 40), rally.y + rand(-18, 18), def.radius, 5, 8) || { x: rally.x, y: rally.y };
        u.order = { type: 'move', x: dest.x, y: dest.y };
        spawned++;
      }
    }
    if (spawned) {
      showToast(`Reinforcements have arrived — ${spawned} unit${spawned > 1 ? 's' : ''}`, 'good', 2600);
      pushComms('Reinforcements have arrived at the base front', 'good', { tag: 'HQ', ms: 4600 });
      A.sfx('reinforce');
    }
  }
  function updateReinforcements() {
    for (const r of G.reinforcementsQueue || []) {
      if (r.done || G.time < r.at) continue;
      r.done = true;
      spawnReinforcements(r);
    }
  }
  function playerSuperweapon() {
    return G.buildings.find((b) => b.owner === PLAYER && b.completed && !b.dead && b.def.superweapon && b.def.superweapon.kind === 'orbital' && b.chargeReady) || null;
  }
  function enemySuperweapon() {
    return G.buildings.find((b) => b.owner === ENEMY && b.completed && !b.dead && b.def.superweapon && b.def.superweapon.kind === 'storm') || null;
  }
  function updateSuperweapons(dt) {
    for (const b of G.buildings.slice()) {
      const sw = b.def.superweapon;
      if (!sw || b.dead || !b.completed) continue;
      const low = powerStats(b.owner).low;
      if (b.chargeReady) {
        if (sw.kind === 'storm') {
          if (b.strikeTimer > 0) {
            b.strikeTimer -= dt;
            if (b.strikeTimer <= 0) fireStormArray(b);
          }
        }
        continue;
      }
      if (low) {
        if (sw.kind === 'storm' && b.owner === ENEMY && b.charge > 0.05 && !b.lowWarned) {
          b.lowWarned = true;
          pushComms('Storm Array offline — power grid failing', 'good', { tag: 'INTEL', ms: 4400 });
        }
        continue;
      }
      b.lowWarned = false;
      b.charge = Math.min(1, b.charge + dt / sw.charge);
      if (sw.kind === 'storm' && b.owner === ENEMY) {
        if (b.charge >= 0.5 && b.lastMilestone < 1) {
          b.lastMilestone = 1;
          pushComms(`Storm Array at 50% — ETA ${fmtDuration((1 - b.charge) * sw.charge)}`, 'warn', { tag: 'INTEL', ms: 4400, sfx: false });
        }
        if (b.charge >= 0.9 && b.lastMilestone < 2) {
          b.lastMilestone = 2;
          pushComms('Storm Array nearly ready — 10 seconds', 'alert', { tag: 'INTEL', ms: 4200 });
        }
      }
      if (b.charge >= 1) {
        b.charge = 1; b.chargeReady = true;
        if (sw.kind === 'orbital') {
          pushComms(`${sw.name} ready — press G or tap the ready prompt`, 'good', { tag: 'HQ', ms: 7000 });
          A.sfx('superready');
        } else if (sw.kind === 'storm') {
          b.strikeTimer = 3.2;
          pushComms('STORM ARRAY READY — lightning strike inbound!', 'alert', { tag: 'ALERT', ms: 5200 });
          A.sfx('alarm');
        }
      }
    }
  }
  function applySuperStrike(kind, source, x, y, sw) {
    const owner = source.owner;
    const targets = [];
    for (const u of G.units) if (!u.dead && u.owner !== owner && dist(x, y, u.x, u.y) <= sw.radius + u.radius) targets.push(u);
    for (const b of G.buildings) if (!b.dead && b.owner !== owner && pointToRectDist(x, y, b.rect) <= sw.radius) targets.push(b);
    for (const t of targets) dealDamage(t, sw.damage, owner, { mult: sw.mult, attacker: source });
    addDecal(x, y, sw.radius * 0.85);
    if (kind === 'orbital') {
      addEffect('superbeam', x, y, { life: 0.95, maxLife: 0.95, color: '#bdf4ff', r: sw.radius });
      addEffect('ring', x, y, { r: 16, r1: sw.radius * 1.7, life: 0.8, maxLife: 0.8, color: '#d9f9ff' });
      addEffect('ring', x, y, { r: 8, r1: sw.radius * 1.15, life: 1.15, maxLife: 1.15, color: '#8fd0ff' });
      for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + rand(-0.2, 0.2); addEffect('debris', x, y, { life: rand(0.5, 1.0), maxLife: 1.0, color: '#cdf6ff', vx: Math.cos(a) * rand(60, 190), vy: Math.sin(a) * rand(60, 190) - 40, r: rand(1.5, 3.2) }); }
      G.screenFlash = 0.8; G.screenFlashColor = '#d7f7ff'; G.shake = 20;
      A.sfx('orbital');
      pushComms('Orbital Lance fired — direct hit!', 'good', { tag: 'HQ', ms: 4600, sfx: false });
    } else {
      for (let i = 0; i < 4; i++) {
        const a = rand(0, TAU), rr = rand(0, sw.radius * 0.65);
        const sx = x + Math.cos(a) * rr, sy = y + Math.sin(a) * rr;
        addEffect('lightning', sx + rand(-80, 80), sy - 300, { x2: sx, y2: sy, color: '#ffe9b8', width: 4.4, life: 0.36 + i * 0.09, maxLife: 0.62 });
        addBoom(sx, sy, rand(28, 50), i === 0);
      }
      addEffect('ring', x, y, { r: 12, r1: sw.radius * 1.45, life: 0.85, maxLife: 0.85, color: '#ffdca0' });
      for (let i = 0; i < 9; i++) { const a = i * TAU / 9; addEffect('debris', x, y, { life: rand(0.4, 0.9), maxLife: 0.9, color: '#ffd08a', vx: Math.cos(a) * rand(50, 160), vy: Math.sin(a) * rand(50, 160) - 30, r: rand(1.2, 2.8) }); }
      G.screenFlash = 0.6; G.screenFlashColor = '#fff1cb'; G.shake = 18;
      A.sfx('thunder'); A.sfx('bigboom');
      pushComms('Storm Array strike has hit the base!', 'alert', { tag: 'ALERT', ms: 5200 });
    }
    updateHud();
  }
  function fireStormArray(b) {
    const sw = b.def.superweapon;
    b.chargeReady = false; b.charge = 0; b.strikeTimer = 0; b.lastMilestone = 0; b.lowWarned = false;
    const hq = playerHq();
    const tx = hq ? hq.x + rand(-34, 34) : (BASE_ANCHOR.player.x + 6) * TILE;
    const ty = hq ? hq.y + rand(-24, 24) : (BASE_ANCHOR.player.y + 8) * TILE;
    applySuperStrike('storm', b, tx, ty, sw);
  }
  function firePlayerSuperweapon(b, x, y) {
    if (!b || !b.chargeReady || b.dead) return false;
    const sw = b.def.superweapon;
    b.chargeReady = false; b.charge = 0; b.lastMilestone = 0; b.strikeTimer = 0;
    G.superTargeting = null;
    applySuperStrike('orbital', b, clamp(x, 8, WORLD_W - 8), clamp(y, 8, WORLD_H - 8), sw);
    return true;
  }


  // -------------------------------------------------------------------------
  // Rendering — world
  // -------------------------------------------------------------------------
  function initWeather(scene) {
    const kind = scene.theme.weather;
    G.weather = [];
    if (kind === 'none') return;
    const n = kind === 'snow' ? 120 : kind === 'rain' ? 170 : 46;
    for (let i = 0; i < n; i++) {
      G.weather.push({
        x: Math.random() * VIEW_W, y: Math.random() * VIEW_H,
        vy: kind === 'snow' ? 22 + Math.random() * 40 : kind === 'rain' ? 470 + Math.random() * 240 : 26 + Math.random() * 30,
        vx: kind === 'snow' ? -8 - Math.random() * 16 : kind === 'rain' ? -150 - Math.random() * 70 : -18 - Math.random() * 20,
        size: kind === 'snow' ? 1 + Math.random() * 2.2 : kind === 'rain' ? 0.8 + Math.random() * 1.2 : 3 + Math.random() * 4,
        ph: Math.random() * TAU, rot: Math.random() * TAU,
      });
    }
  }
  function updateWeather(dt) {
    if (!G.weather || !G.weather.length) return;
    for (const p of G.weather) {
      p.x += (p.vx + Math.sin(performance.now() / 900 + p.ph) * 10) * dt; p.y += p.vy * dt; p.ph += dt * 2;
      if (p.y > VIEW_H + 8) { p.y = -8; p.x = Math.random() * VIEW_W; }
      if (p.x < -12) p.x = VIEW_W + 12;
      if (p.x > VIEW_W + 12) p.x = -12;
    }
  }
  function drawWeather() {
    const kind = G.scene && G.scene.theme.weather;
    if (!kind) return;
    if (kind === 'rain') {
      const now = performance.now() / 1000;
      ctx.save();
      ctx.strokeStyle = 'rgba(198,228,242,0.42)'; ctx.lineWidth = 1.05; ctx.lineCap = 'round';
      for (const p of G.weather) {
        ctx.globalAlpha = 0.22 + (p.size / 2.2) * 0.35;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.vx * 0.024, p.y + p.vy * 0.024); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(214,240,248,1)';
      for (let i = 0; i < 26; i++) {
        const sx = (Math.sin(i * 23.7 + 1.3) * 0.5 + 0.5) * VIEW_W;
        const sy = VIEW_H * 0.56 + (Math.sin(i * 11.3 + 0.7) * 0.5 + 0.5) * VIEW_H * 0.42;
        const ph = (now * 0.85 + i * 0.37) % 1;
        const rr = 2 + ph * 8;
        ctx.globalAlpha = (1 - ph) * 0.32;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(sx, sy, rr, rr * 0.34, 0, 0, TAU); ctx.stroke();
      }
      const fl = Math.sin(now * 2.7) * Math.sin(now * 0.37 + 1.2);
      if (fl > 0.988) {
        const strength = (fl - 0.988) * 40;
        ctx.globalAlpha = Math.min(0.45, strength);
        ctx.fillStyle = '#d8e7ff'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
        if (now - (G.lastThunder || -99) > 2.4) {
          G.lastThunder = now;
          A.sfx('thunder', { vol: 0.65, pan: Math.sin(now * 1.7) * 0.55 });
        }
        if (strength > 0.28) {
          const bx = VIEW_W * (0.25 + 0.5 * ((Math.sin(now * 0.73 + 1) + 1) / 2));
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = `rgba(228, 241, 255, ${Math.min(0.9, strength + 0.15)})`;
          ctx.lineWidth = 1.7; ctx.lineJoin = 'round';
          ctx.beginPath(); ctx.moveTo(bx, 0);
          for (let i = 1; i <= 7; i++) ctx.lineTo(bx + Math.sin(now * 13 + i * 2.3) * 34 + (i % 2 ? 15 : -12), i * VIEW_H * 0.07);
          ctx.stroke(); ctx.lineWidth = 4; ctx.globalAlpha = 0.2; ctx.stroke(); ctx.restore();
        }
      }
      ctx.restore();
    } else if (kind === 'snow') {
      ctx.save();
      for (const p of G.weather) { ctx.globalAlpha = 0.4 + (p.size / 3.2) * 0.45; ctx.fillStyle = '#f4f9ff'; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill(); }
      ctx.restore();
    } else {
      ctx.save();
      for (const p of G.weather) {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot + p.ph); ctx.globalAlpha = 0.5;
        ctx.fillStyle = p.ph % 2 > 1 ? '#e5b56a' : '#8f9b56'; ctx.beginPath(); ctx.ellipse(0, 0, p.size, p.size * 0.45, 0, 0, TAU); ctx.fill(); ctx.restore();
      }
      ctx.restore();
    }
  }
  function hexA(col, a) { return rgba(col, a); }
  function drawOre() {
    for (const o of G.ore) {
      if (o.amount <= 0.5) continue;
      const ratio = clamp(o.amount / o.max, 0, 1);
      ctx.save();
      ctx.globalAlpha = 0.28 + ratio * 0.25;
      const gr = ctx.createRadialGradient(o.x, o.y, 4, o.x, o.y, ORE_RADIUS * TILE);
      gr.addColorStop(0, 'rgba(255,196,88,0.42)'); gr.addColorStop(1, 'rgba(255,170,60,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(o.x, o.y, ORE_RADIUS * TILE, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
      for (let i = 0; i < o.crystals.length; i++) {
        const cr = o.crystals[i];
        if (i / o.crystals.length > ratio + 0.15) continue;
        const s = cr.size * (0.55 + ratio * 0.6);
        ctx.save(); ctx.translate(o.x + cr.dx, o.y + cr.dy); ctx.rotate(cr.rot);
        ctx.fillStyle = 'rgba(40,30,18,0.35)'; ctx.beginPath(); ctx.moveTo(-s * 0.55 + 2, s * 0.35 + 2); ctx.lineTo(0 + 2, -s * 0.9 + 2); ctx.lineTo(s * 0.6 + 2, s * 0.2 + 2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = cr.tone; ctx.beginPath(); ctx.moveTo(-s * 0.55, s * 0.35); ctx.lineTo(0, -s * 0.9); ctx.lineTo(s * 0.6, s * 0.2); ctx.lineTo(s * 0.1, s * 0.7); ctx.lineTo(-s * 0.45, s * 0.65); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,244,200,0.7)'; ctx.beginPath(); ctx.moveTo(-s * 0.2, 0); ctx.lineTo(0, -s * 0.72); ctx.lineTo(s * 0.2, -s * 0.12); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
  }
  function drawBuilding(b) {
    if (b.dead) return;
    const team = TEAM[b.owner];
    const x = b.left, y = b.top, w = b.w, h = b.h;
    ctx.save();
    if (b.selected) {
      ctx.save(); ctx.strokeStyle = '#ffe9bd'; ctx.lineWidth = 2.5; ctx.shadowColor = 'rgba(255,220,160,0.8)'; ctx.shadowBlur = 14; ctx.setLineDash([7, 5]); ctx.strokeRect(x - 3, y - 3, w + 6, h + 6); ctx.restore();
    }
    if (!b.completed) {
      // blueprint / construction
      ctx.fillStyle = 'rgba(6,16,20,0.55)'; ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
      ctx.save(); ctx.globalAlpha = 0.28 + 0.12 * Math.sin(G.time * 4 + b.id); ctx.fillStyle = team.main; ctx.fillRect(x + 5, y + 5, w - 10, h - 10); ctx.restore();
      ctx.strokeStyle = team.main; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.strokeRect(x + 4, y + 4, w - 8, h - 8); ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1;
      for (let i = 1; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x + 8, y + 8 + i * (h - 16) / 3); ctx.lineTo(x + w - 8, y + 8 + i * (h - 16) / 3); ctx.stroke(); }
      ctx.strokeStyle = '#ffe9bd'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 8, y + h - 8); ctx.lineTo(x + 8 + (w - 16) * clamp(1 - b.buildLeft / Math.max(0.01, b.def.time), 0, 1), y + h - 8); ctx.stroke();
      ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
    } else if (b.def.waterOnly) {
      drawBuildingArt(b, team);
      ctx.fillStyle = team.main; fillRR(ctx, x + 10, y + 8, w - 20, 3.5, 2, team.main);
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x + 14, y + 9, Math.max(4, w * 0.22), 1.5);
      drawTeamBadge(x + w - 18, y + 18, b.owner, 6);
    } else {
      // shadow
      ctx.fillStyle = 'rgba(0,0,0,0.34)'; fillRR(ctx, x + 7, y + 9, w - 2, h - 2, 8, 'rgba(0,0,0,0.34)');
      // base pad
      fillRR(ctx, x + 2, y + 2, w - 4, h - 4, 7, '#2c3437');
      fillRR(ctx, x + 5, y + 5, w - 10, h - 10, 5, '#3b4649');
      ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1.5; rr(ctx, x + 5, y + 5, w - 10, h - 10, 5); ctx.stroke();
      drawBuildingArt(b, team);
      // team stripe at top
      ctx.fillStyle = team.main; fillRR(ctx, x + 8, y + 7, w - 16, 4, 2, team.main);
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x + 12, y + 8, Math.max(4, w * 0.22), 1.5);
      // team emblem
      drawTeamBadge(x + w - 18, y + 18, b.owner, 6);
    }
    // status bars
    const objectiveTarget = b.owner === ENEMY && ((G.scene.objectiveType === 'hq' && b.type === 'hq') || (G.scene.objectiveType === 'relays' && b.type === 'relay'));
    const showBar = !b.completed || b.hp < b.maxHp || b.selected || objectiveTarget;
    if (showBar) {
      const bw = Math.min(w - 22, 74), bx = x + (w - bw) / 2, by = y - 8;
      ctx.fillStyle = 'rgba(4,9,11,0.82)'; fillRR(ctx, bx - 1, by - 1, bw + 2, 6, 2, 'rgba(4,9,11,0.82)');
      const frac = clamp(b.hp / b.maxHp, 0, 1);
      ctx.fillStyle = frac > 0.6 ? '#77d9a4' : frac > 0.3 ? '#ffd27a' : '#ff7c70';
      fillRR(ctx, bx, by, bw * frac, 4, 1.5, ctx.fillStyle);
    }
    if (b.completed && b.def.superweapon) {
      const sw = b.def.superweapon;
      const bw2 = Math.min(w - 18, 88), bx2 = x + (w - bw2) / 2, by2 = y + h - 9;
      const pulse = 0.5 + 0.5 * Math.sin(G.time * 4 + b.id);
      if (b.chargeReady) {
        ctx.save(); ctx.strokeStyle = b.owner === PLAYER ? `rgba(170,244,255,${0.5 + pulse * 0.4})` : `rgba(255,160,120,${0.5 + pulse * 0.4})`; ctx.lineWidth = 2.4;
        ctx.setLineDash([7, 5]); ctx.lineDashOffset = -G.time * 14; ctx.strokeRect(x - 4, y - 4, w + 8, h + 8); ctx.restore();
      }
      ctx.fillStyle = 'rgba(4,9,11,0.82)'; fillRR(ctx, bx2 - 1, by2 - 1, bw2 + 2, 6, 2, 'rgba(4,9,11,0.82)');
      const cfrac = b.chargeReady ? 1 : clamp(b.charge || 0, 0, 1);
      ctx.fillStyle = b.chargeReady ? (b.owner === PLAYER ? '#bff6ff' : '#ffd4a8') : (b.owner === PLAYER ? '#63bfff' : '#ff8f6c');
      fillRR(ctx, bx2, by2, bw2 * cfrac, 4, 1.5, ctx.fillStyle);
    }
    if (b.repairing) {
      const pulse = 0.5 + 0.5 * Math.sin(G.time * 7);
      ctx.save(); ctx.fillStyle = `rgba(143,240,181,${0.55 + pulse * 0.35})`;
      for (const [px, py] of [[x + w - 15, y + 12], [x + w - 11, y + 22]]) { ctx.fillRect(px - 4, py - 1.4, 8, 2.8); ctx.fillRect(px - 1.4, py - 4, 2.8, 8); }
      ctx.restore();
    }
    if (b.muzzle > 0) {
      ctx.save(); ctx.globalAlpha = 0.85; ctx.fillStyle = '#ffe7a4'; ctx.beginPath(); ctx.arc(x + w / 2 + Math.cos(b.angle) * w * 0.48, y + h / 2 + Math.sin(b.angle) * w * 0.48, 7, 0, TAU); ctx.fill(); ctx.restore();
    }
    ctx.restore();
  }
  function drawTeamBadge(cx, cy, owner, r) {
    const team = TEAM[owner];
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.PI / 4); ctx.fillStyle = team.dark; ctx.fillRect(-r, -r, r * 2, r * 2); ctx.strokeStyle = team.light; ctx.lineWidth = 1.4; ctx.strokeRect(-r, -r, r * 2, r * 2); ctx.restore();
    ctx.save(); ctx.translate(cx, cy); ctx.fillStyle = team.light; ctx.beginPath(); ctx.moveTo(-r * 0.55, r * 0.35); ctx.lineTo(0, -r * 0.55); ctx.lineTo(r * 0.55, r * 0.35); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function drawBuildingArt(b, team) {
    const x = b.left, y = b.top, w = b.w, h = b.h, cx = x + w / 2, cy = y + h / 2;
    const acc = team.main, accL = team.light, accD = team.dark;
    const wall = '#515c60', wall2 = '#3d484c', roof = '#7c8780', roof2 = '#68736d', metal = '#99a6a3';
    ctx.save();
    switch (b.type) {
      case 'hq': {
        fillRR(ctx, x + 14, y + 16, w - 28, h - 28, 6, wall2);
        fillRR(ctx, x + 22, y + 22, w - 44, h - 46, 5, roof);
        fillRR(ctx, x + 30, y + 28, w - 60, 22, 4, roof2);
        // central ops tower
        fillRR(ctx, cx - 25, cy - 20, 50, 46, 8, '#2e383c');
        ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 2; rr(ctx, cx - 19, cy - 14, 38, 34, 5); ctx.stroke();
        // antenna mast
        ctx.strokeStyle = '#d9d2c0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx, cy - 34); ctx.lineTo(cx, cy + 2); ctx.stroke();
        ctx.strokeStyle = acc; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - 12, cy - 28); ctx.lineTo(cx + 12, cy - 28); ctx.moveTo(cx - 8, cy - 22); ctx.lineTo(cx + 8, cy - 22); ctx.stroke();
        ctx.fillStyle = acc; ctx.beginPath(); ctx.arc(cx, cy - 34, 3.5, 0, TAU); ctx.fill();
        // wings / roofs
        fillRR(ctx, x + 18, y + 56, 30, 34, 4, roof2); fillRR(ctx, x + w - 48, y + 56, 30, 34, 4, roof2);
        ctx.fillStyle = 'rgba(20,26,26,0.5)'; ctx.fillRect(x + 22, y + 62, 10, 4); ctx.fillRect(x + 36, y + 62, 8, 4); ctx.fillRect(x + w - 44, y + 62, 10, 4);
        // flags
        for (const [fx, fy] of [[x + 18, y + 24], [x + w - 18, y + 24]]) { ctx.strokeStyle = '#d8d0bd'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(fx, fy + 16); ctx.lineTo(fx, fy - 8); ctx.stroke(); ctx.fillStyle = acc; ctx.beginPath(); ctx.moveTo(fx, fy - 8); ctx.lineTo(fx + 13, fy - 4); ctx.lineTo(fx, fy + 1); ctx.closePath(); ctx.fill(); }
        // windows / light
        ctx.fillStyle = 'rgba(255,224,150,0.7)'; for (let i = 0; i < 4; i++) ctx.fillRect(x + 28 + i * 19, y + h - 26, 8, 4);
        break;
      }
      case 'power': {
        fillRR(ctx, x + 12, y + 12, w - 24, h - 24, 6, wall2);
        for (const [ox, oy] of [[22, 24], [w - 22, 24]]) {
          const gr = ctx.createRadialGradient(ox - 4, oy - 4, 2, ox, oy, 17); gr.addColorStop(0, '#dce8e4'); gr.addColorStop(0.5, '#8a9a98'); gr.addColorStop(1, '#4f5d60');
          ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.arc(x + ox + 2, y + oy + 3, 16, 0, TAU); ctx.fill();
          ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x + ox, y + oy, 16, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(40,50,52,0.65)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + ox, y + oy, 9, 0, TAU); ctx.stroke();
          ctx.fillStyle = 'rgba(255,220,140,0.35)'; ctx.beginPath(); ctx.arc(x + ox, y + oy, 4, 0, TAU); ctx.fill();
        }
        fillRR(ctx, x + 18, y + h - 32, w - 36, 18, 4, wall);
        ctx.fillStyle = 'rgba(255,214,120,0.75)'; for (let i = 0; i < 4; i++) ctx.fillRect(x + 24 + i * ((w - 52) / 4), y + h - 27, 6, 4);
        ctx.strokeStyle = acc; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + w / 2, y + 12); ctx.lineTo(x + w / 2, y + 30); ctx.stroke();
        break;
      }
      case 'refinery': {
        fillRR(ctx, x + 12, y + 14, 58, h - 28, 5, wall2);
        fillRR(ctx, x + 18, y + 20, 46, 24, 3, roof2); fillRR(ctx, x + 18, y + 50, 46, 18, 3, roof);
        ctx.fillStyle = 'rgba(255,220,150,0.55)'; for (let i = 0; i < 3; i++) ctx.fillRect(x + 22 + i * 13, y + 26, 8, 6);
        // tanks
        for (const [tx, ty, tr] of [[w - 34, 32, 19], [w - 34, 64, 15], [w - 22, 93, 9]]) {
          ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.arc(x + tx + 3, y + ty + 4, tr, 0, TAU); ctx.fill();
          const tg = ctx.createRadialGradient(x + tx - tr * 0.35, y + ty - tr * 0.35, 2, x + tx, y + ty, tr); tg.addColorStop(0, '#e8d7ad'); tg.addColorStop(0.55, '#b7a47d'); tg.addColorStop(1, '#6b5f49');
          ctx.fillStyle = tg; ctx.beginPath(); ctx.arc(x + tx, y + ty, tr, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(60,48,30,0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + tx, y + ty, tr * 0.55, 0, TAU); ctx.stroke();
        }
        ctx.strokeStyle = '#c4b38a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x + 68, y + 56); ctx.lineTo(x + w - 52, y + 56); ctx.quadraticCurveTo(x + w - 46, y + 56, x + w - 46, y + 66); ctx.stroke();
        ctx.strokeStyle = acc; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 18, y + 80); ctx.lineTo(x + 62, y + 80); ctx.stroke();
        break;
      }
      case 'barracks': {
        fillRR(ctx, x + 12, y + 14, w - 24, h - 28, 5, wall2);
        fillRR(ctx, x + 18, y + 20, w * 0.45, h - 40, 4, roof);
        fillRR(ctx, x + w * 0.52, y + 20, w * 0.32, h - 40, 4, roof2);
        ctx.fillStyle = 'rgba(20,26,28,0.62)'; ctx.fillRect(x + w * 0.55, y + 40, w * 0.16, 26);
        ctx.fillStyle = 'rgba(255,224,150,0.5)'; ctx.fillRect(x + w * 0.55 + 4, y + 44, w * 0.16 - 8, 3);
        ctx.fillStyle = '#dad2bf'; ctx.fillRect(x + w * 0.68, y + 24, 2, 16); ctx.fillStyle = acc; ctx.fillRect(x + w * 0.68 + 2, y + 24, 10, 6);
        for (let i = 0; i < 3; i++) { ctx.fillStyle = 'rgba(20,26,28,0.45)'; ctx.fillRect(x + 24 + i * 12, y + 32, 7, 5); }
        ctx.strokeStyle = acc; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 18, y + h - 16); ctx.lineTo(x + 62, y + h - 16); ctx.stroke();
        break;
      }
      case 'factory': {
        fillRR(ctx, x + 10, y + 12, w - 20, h - 24, 5, wall2);
        // sawtooth roof bays
        for (let i = 0; i < 3; i++) {
          const bx = x + 16 + i * 26;
          fillRR(ctx, bx, y + 18, 23, 42, 3, roof);
          ctx.fillStyle = 'rgba(255,255,255,0.13)'; ctx.fillRect(bx + 3, y + 22, 17, 4);
          ctx.fillStyle = 'rgba(20,26,28,0.35)'; ctx.fillRect(bx + 3, y + 32, 17, 15);
        }
        // loading bay
        fillRR(ctx, x + w - 56, y + 20, 42, 40, 4, wall);
        ctx.fillStyle = 'rgba(12,18,20,0.65)'; ctx.fillRect(x + w - 50, y + 26, 30, 28);
        ctx.fillStyle = 'rgba(255,214,120,0.48)'; ctx.fillRect(x + w - 50, y + 26, 30, 3);
        for (let i = 0; i < 4; i++) { ctx.fillStyle = '#4b5558'; ctx.fillRect(x + w - 48 + i * 7, y + 30, 5, 28); }
        // rail / crane
        ctx.strokeStyle = '#c6b88e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 14, y + h - 34); ctx.lineTo(x + w - 14, y + h - 34); ctx.stroke();
        ctx.fillStyle = '#d8c28e'; ctx.fillRect(x + w * 0.58, y + h - 46, 22, 9); ctx.fillRect(x + w * 0.58 + 9, y + h - 62, 3, 16);
        ctx.fillStyle = 'rgba(255,224,150,0.6)'; for (let i = 0; i < 5; i++) ctx.fillRect(x + 24 + i * 16, y + h - 18, 8, 3);
        ctx.strokeStyle = acc; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 16, y + 64); ctx.lineTo(x + 88, y + 64); ctx.stroke();
        break;
      }
      case 'tech': {
        fillRR(ctx, x + 14, y + 16, w - 28, h - 32, 5, wall2);
        fillRR(ctx, x + 22, y + 22, w - 44, h - 48, 4, roof);
        // dome
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.arc(cx + 3, cy - 2, 23, Math.PI, 0); ctx.fill();
        const dg = ctx.createRadialGradient(cx - 8, cy - 12, 2, cx, cy, 25); dg.addColorStop(0, '#dfe9e8'); dg.addColorStop(0.6, '#93a4a5'); dg.addColorStop(1, '#4f5e63');
        ctx.fillStyle = dg; ctx.beginPath(); ctx.arc(cx, cy - 6, 23, Math.PI, 0); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(40,55,58,0.5)'; ctx.lineWidth = 1.4; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(cx, cy - 6, 23 - i * 6, Math.PI, 0); ctx.stroke(); }
        // dish
        ctx.strokeStyle = '#d8d1be'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + w - 28, y + 32); ctx.lineTo(x + w - 22, y + 18); ctx.stroke();
        ctx.fillStyle = '#cfd6d1'; ctx.beginPath(); ctx.ellipse(x + w - 20, y + 15, 10, 5, -0.5, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,212,130,0.65)'; for (let i = 0; i < 4; i++) ctx.fillRect(x + 26 + i * 12, y + h - 28, 6, 4);
        ctx.strokeStyle = acc; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 22, y + h - 18); ctx.lineTo(x + 66, y + h - 18); ctx.stroke();
        break;
      }
      case 'turret':
      case 'rocket_turret': {
        // base
        ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.arc(cx + 3, cy + 4, 28, 0, TAU); ctx.fill();
        const bg = ctx.createRadialGradient(cx - 7, cy - 8, 4, cx, cy, 30); bg.addColorStop(0, '#a8b3ae'); bg.addColorStop(1, '#5c6869');
        ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(cx, cy, 28, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(30,40,42,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, 19, 0, TAU); ctx.stroke();
        ctx.fillStyle = acc; for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + Math.PI / 4; ctx.fillRect(cx + Math.cos(a) * 22 - 2, cy + Math.sin(a) * 22 - 2, 4, 4); }
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(b.angle);
        if (b.type === 'turret') {
          fillRR(ctx, 4, -9, 32, 18, 4, '#2f383c');
          fillRR(ctx, 10, -10, 27, 6, 3, '#8d9794'); fillRR(ctx, 10, 4, 27, 6, 3, '#8d9794');
          ctx.fillStyle = '#c8d0cc'; ctx.fillRect(34, -9, 5, 6); ctx.fillRect(34, 3, 5, 6);
          ctx.fillStyle = '#232c2f'; ctx.fillRect(30, -6, 4, 4); ctx.fillRect(30, 2, 4, 4);
        } else {
          fillRR(ctx, -2, -17, 34, 34, 4, '#394447');
          ctx.fillStyle = '#5c696b'; for (const [ix, iy] of [[5, -13], [5, -2], [5, 8], [19, -13], [19, -2], [19, 8]]) { ctx.beginPath(); ctx.arc(ix, iy, 3.7, 0, TAU); ctx.fill(); }
          ctx.fillStyle = '#b26240'; for (const [ix, iy] of [[5, -13], [5, -2], [5, 8], [19, -13], [19, -2], [19, 8]]) { ctx.beginPath(); ctx.arc(ix, iy, 1.8, 0, TAU); ctx.fill(); }
        }
        ctx.restore();
        ctx.fillStyle = team.light; ctx.beginPath(); ctx.moveTo(cx, cy - 31); ctx.lineTo(cx + 6, cy - 23); ctx.lineTo(cx, cy - 15); ctx.lineTo(cx - 6, cy - 23); ctx.closePath(); ctx.fill();
        break;
      }
      case 'arc': {
        ctx.fillStyle = 'rgba(0,0,0,0.32)'; fillRR(ctx, x + 11, y + 13, w - 20, h - 20, 5, 'rgba(0,0,0,0.32)');
        fillRR(ctx, x + 13, y + 13, w - 26, h - 26, 5, '#354347');
        ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1.5; rr(ctx, x + 16, y + 16, w - 32, h - 32, 4); ctx.stroke();
        const pulse = 0.5 + 0.5 * Math.sin(G.time * 5 + b.id);
        // capacitor legs
        ctx.strokeStyle = '#9aa7a3'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        for (const [ox, oy] of [[-17, 17], [17, 17], [-17, -15], [17, -15]]) { ctx.beginPath(); ctx.moveTo(cx + ox, cy + oy); ctx.lineTo(cx + ox * 0.4, cy + oy * 0.35); ctx.stroke(); }
        // glowing coil
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const gr = ctx.createRadialGradient(cx, cy, 2, cx, cy, 34);
        gr.addColorStop(0, hexOrRgba(accL, 0.85)); gr.addColorStop(0.45, hexOrRgba(acc, 0.4 + pulse * 0.25)); gr.addColorStop(1, hexOrRgba(acc, 0));
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(cx, cy, 34, 0, TAU); ctx.fill();
        ctx.strokeStyle = hexOrRgba(accL, 0.8); ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(cx, cy, 11 + i * 8 + pulse * 3, 0, TAU); ctx.stroke(); }
        ctx.restore();
        ctx.fillStyle = '#283438'; ctx.beginPath(); ctx.arc(cx, cy, 15, 0, TAU); ctx.fill();
        ctx.fillStyle = acc; ctx.beginPath(); ctx.arc(cx, cy, 8, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff4d8'; ctx.beginPath(); ctx.arc(cx, cy, 3.5 + pulse * 1.2, 0, TAU); ctx.fill();
        break;
      }
      case 'lance': {
        fillRR(ctx, x + 10, y + 12, w - 20, h - 24, 6, '#303b40');
        const charge = b.chargeReady ? 1 : clamp(b.charge || 0, 0, 1);
        const pulse = 0.5 + 0.5 * Math.sin(G.time * (b.chargeReady ? 8 : 3) + b.id);
        // launch gantry legs
        ctx.strokeStyle = '#839391'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        for (const [ox, oy] of [[-40, 36], [40, 36], [-40, -36], [40, -36]]) { ctx.beginPath(); ctx.moveTo(cx + ox, cy + oy); ctx.lineTo(cx + ox * 0.4, cy + oy * 0.35); ctx.stroke(); }
        // rings
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (const rr0 of [55, 42, 29]) {
          ctx.strokeStyle = hexOrRgba(b.chargeReady ? '#d6fbff' : '#7bd7ff', 0.18 + charge * 0.55 + pulse * 0.1); ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(cx, cy - 2, rr0 * (0.86 + charge * 0.12), 0, TAU); ctx.stroke();
        }
        const gr = ctx.createRadialGradient(cx, cy - 4, 2, cx, cy - 4, 50);
        gr.addColorStop(0, 'rgba(255,255,255,' + (0.35 + charge * 0.5) + ')'); gr.addColorStop(0.35, 'rgba(130,224,255,' + (0.15 + charge * 0.35) + ')'); gr.addColorStop(1, 'rgba(70,150,200,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(cx, cy - 4, 50, 0, TAU); ctx.fill();
        ctx.restore();
        // emitter tower
        ctx.fillStyle = '#243136'; ctx.beginPath(); ctx.arc(cx, cy - 4, 24, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#9fb4b8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy - 4, 19, 0, TAU); ctx.stroke();
        ctx.fillStyle = b.chargeReady ? '#f2feff' : '#6cc6ee'; ctx.beginPath(); ctx.arc(cx, cy - 4, 9 + pulse * 1.6 + charge * 2, 0, TAU); ctx.fill();
        // orbital barrel
        ctx.strokeStyle = '#d3e1de'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(cx, cy - 10); ctx.lineTo(cx, cy - 42); ctx.stroke();
        ctx.fillStyle = b.chargeReady ? '#fff9da' : '#9dd4e3'; ctx.beginPath(); ctx.moveTo(cx - 9, cy - 40); ctx.lineTo(cx, cy - 54); ctx.lineTo(cx + 9, cy - 40); ctx.closePath(); ctx.fill();
        ctx.fillStyle = acc; ctx.fillRect(x + 18, y + h - 24, 26, 4);
        break;
      }
      case 'storm': {
        fillRR(ctx, x + 10, y + 12, w - 20, h - 24, 6, '#332f33');
        const charge = b.chargeReady ? 1 : clamp(b.charge || 0, 0, 1);
        const pulse = 0.5 + 0.5 * Math.sin(G.time * (b.chargeReady ? 9 : 3.4) + b.id);
        ctx.strokeStyle = '#8e7c70'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        // tesla towers
        for (const [ox, oy, hh] of [[-34, 24, 34], [34, 24, 34], [0, -22, 46]]) {
          const bx = cx + ox, by = cy + oy;
          ctx.beginPath(); ctx.moveTo(bx - 10, by); ctx.lineTo(bx - 3, by - hh); ctx.moveTo(bx + 10, by); ctx.lineTo(bx + 3, by - hh); ctx.stroke();
          ctx.strokeStyle = '#c7b299'; ctx.lineWidth = 2;
          for (let r = 0; r < 3; r++) { ctx.beginPath(); ctx.ellipse(bx, by - hh + 5 + r * 8, 9 - r * 2, 3, 0, 0, TAU); ctx.stroke(); }
          ctx.fillStyle = acc; ctx.beginPath(); ctx.arc(bx, by - hh, 5 + pulse * 1.5, 0, TAU); ctx.fill();
          ctx.strokeStyle = '#8e7c70'; ctx.lineWidth = 4;
        }
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const gr = ctx.createRadialGradient(cx, cy - 10, 2, cx, cy - 10, 60);
        gr.addColorStop(0, `rgba(255,190,150,${0.25 + charge * 0.5 + pulse * 0.1})`); gr.addColorStop(0.5, `rgba(255,130,95,${0.08 + charge * 0.22})`); gr.addColorStop(1, 'rgba(255,100,70,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(cx, cy - 10, 60, 0, TAU); ctx.fill();
        ctx.strokeStyle = `rgba(255,210,170,${0.2 + charge * 0.5 + pulse * 0.2})`; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(cx, cy - 10, 30 + charge * 18, 0, TAU); ctx.stroke();
        ctx.restore();
        fillRR(ctx, x + 16, y + h - 28, w - 32, 12, 3, '#262d2f');
        ctx.fillStyle = '#ffb08a'; for (let i = 0; i < 5; i++) ctx.fillRect(x + 24 + i * 20, y + h - 25, 7, 5);
        break;
      }
      case 'relay': {
        ctx.fillStyle = 'rgba(0,0,0,0.32)'; fillRR(ctx, x + 11, y + 13, w - 20, h - 20, 4, 'rgba(0,0,0,0.32)');
        fillRR(ctx, x + 14, y + 14, w - 28, h - 28, 5, '#3d4549');
        ctx.save(); ctx.translate(cx, cy);
        // lattice mast
        ctx.strokeStyle = '#8f9a98'; ctx.lineWidth = 2;
        for (const sx of [-16, 16]) { ctx.beginPath(); ctx.moveTo(sx, 22); ctx.lineTo(sx * 0.35, -24); ctx.stroke(); }
        ctx.beginPath(); ctx.moveTo(-16, 22); ctx.lineTo(16, 22); ctx.moveTo(-10, 10); ctx.lineTo(10, 10); ctx.moveTo(-6, -4); ctx.lineTo(6, -4); ctx.moveTo(-13, 16); ctx.lineTo(13, 10); ctx.moveTo(13, 16); ctx.lineTo(-13, 10); ctx.stroke();
        ctx.fillStyle = '#8d2d27'; ctx.beginPath(); ctx.arc(0, -24, 10, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffb3a8'; ctx.beginPath(); ctx.arc(0, -24, 4, 0, TAU); ctx.fill();
        const pulse = (Math.sin(G.time * 3 + b.id) + 1) / 2;
        ctx.strokeStyle = `rgba(255,110,96,${0.25 + pulse * 0.4})`; ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(0, -24, 13 + i * 7 + pulse * 5, 0, TAU); ctx.stroke(); }
        ctx.strokeStyle = '#ffd9a2'; ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(0, -44); ctx.stroke();
        ctx.fillStyle = acc; ctx.beginPath(); ctx.arc(0, -44, 2.5, 0, TAU); ctx.fill();
        ctx.restore();
        break;
      }
      case 'airbase': {
        fillRR(ctx, x + 7, y + 11, w - 14, h - 17, 5, '#2b3336');
        fillRR(ctx, x + 10, y + 14, w - 20, h - 22, 3, '#3a4245');
        // runway centreline and threshold bars
        ctx.fillStyle = 'rgba(236,228,200,0.78)';
        for (let i = 0; i < 5; i++) ctx.fillRect(x + 17 + i * 13, y + 22, 7, 2);
        ctx.fillStyle = 'rgba(243,236,214,0.55)';
        for (let i = 0; i < 3; i++) ctx.fillRect(x + 16 + i * 20, y + h - 25, 12, 3);
        ctx.strokeStyle = 'rgba(255,220,140,0.4)'; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(x + 12, y + 36); ctx.lineTo(x + w - 12, y + 36); ctx.stroke();
        // hangar
        fillRR(ctx, x + 11, y + h - 43, 36, 27, 6, '#46565a');
        fillRR(ctx, x + 13, y + h - 41, 32, 7, 3, '#627276');
        ctx.fillStyle = '#1f292c'; fillRR(ctx, x + 17, y + h - 32, 24, 13, 2, '#1f292c');
        ctx.strokeStyle = team.main; ctx.lineWidth = 1.8;
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x + 18 + i * 6, y + h - 31); ctx.lineTo(x + 18 + i * 6, y + h - 20); ctx.stroke(); }
        // control tower
        const tx = x + w - 31, ty = y + 14;
        fillRR(ctx, tx + 3, ty + 15, 18, 30, 3, '#303d40');
        fillRR(ctx, tx, ty + 2, 24, 16, 4, '#526367');
        fillRR(ctx, tx + 4, ty + 6, 16, 6, 2, '#a9e7ff');
        ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(tx + 4, ty + 6, 16, 1.5);
        ctx.strokeStyle = '#c9d3cf'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(tx + 12, ty + 2); ctx.lineTo(tx + 12, ty - 8); ctx.stroke();
        // rotating radar dish
        ctx.save(); ctx.translate(tx + 12, ty - 11); ctx.rotate(G.time * 1.9 + b.id);
        ctx.strokeStyle = '#e8e2cf'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.ellipse(0, 0, 10, 4.2, 0, 0, Math.PI, true); ctx.stroke();
        ctx.fillStyle = team.main; ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, TAU); ctx.fill();
        ctx.restore();
        // windsock
        const sock = Math.sin(G.time * 3.4 + b.id) * 2.2;
        ctx.strokeStyle = '#adb9b6'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x + 13, y + 18); ctx.lineTo(x + 13, y + 34); ctx.stroke();
        ctx.fillStyle = '#ff9b5c'; ctx.beginPath(); ctx.moveTo(x + 13, y + 19); ctx.lineTo(x + 26, y + 21 + sock); ctx.lineTo(x + 24, y + 28 + sock); ctx.lineTo(x + 13, y + 25); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f7e4c0'; ctx.fillRect(x + 18, y + 21 + sock * 0.4, 2, 5);
        // beacon
        const bp = 0.5 + 0.5 * Math.sin(G.time * 5 + b.id);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,95,80,${0.35 + bp * 0.5})`; ctx.beginPath(); ctx.arc(x + w - 11, y + 11, 3 + bp * 1.5, 0, TAU); ctx.fill(); ctx.restore();
        break;
      }
      case 'drydock': {
        // wet basin and steel rim
        fillRR(ctx, x + 5, y + 8, w - 10, h - 14, 7, 'rgba(8,26,34,0.55)');
        ctx.save();
        ctx.strokeStyle = '#7d9393'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(x + 15, y + 17); ctx.lineTo(x + 15, y + h - 16); ctx.lineTo(x + w - 15, y + h - 16); ctx.lineTo(x + w - 15, y + 19); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(x + 15, y + 17); ctx.lineTo(x + 15, y + h - 16); ctx.lineTo(x + w - 15, y + h - 16); ctx.lineTo(x + w - 15, y + 19); ctx.stroke();
        fillRR(ctx, x + 20, y + 22, w - 40, h - 42, 4, 'rgba(30,88,112,0.9)');
        // ripples in the dock
        ctx.strokeStyle = 'rgba(180,232,250,0.35)'; ctx.lineWidth = 1.2;
        for (let i = 0; i < 3; i++) { const yy = y + 27 + i * 11 + Math.sin(G.time * 2 + i) * 2; ctx.beginPath(); ctx.moveTo(x + 26, yy); ctx.quadraticCurveTo(x + w / 2, yy - 4, x + w - 26, yy); ctx.stroke(); }
        // ship under construction
        ctx.fillStyle = '#5c7074'; ctx.beginPath(); ctx.moveTo(x + 27, y + h * 0.6); ctx.lineTo(x + w - 30, y + h * 0.44); ctx.lineTo(x + w - 21, y + h * 0.52); ctx.lineTo(x + w - 27, y + h * 0.66); ctx.lineTo(x + 30, y + h * 0.7); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.fillStyle = team.main; ctx.fillRect(x + 34, y + h * 0.58, 22, 3);
        // gantry crane
        ctx.strokeStyle = '#d9c27d'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x + 18, y + h - 20); ctx.lineTo(x + 30, y + 18); ctx.lineTo(x + w - 26, y + 18); ctx.lineTo(x + w - 14, y + h - 20); ctx.stroke();
        ctx.strokeStyle = '#94a3a0'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x + 30, y + 18); ctx.lineTo(x + w - 26, y + 18); ctx.moveTo(x + 36, y + 28); ctx.lineTo(x + w - 34, y + 28); ctx.stroke();
        ctx.strokeStyle = '#e6d39a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + w / 2, y + 19); ctx.lineTo(x + w / 2, y + 38); ctx.stroke();
        ctx.fillStyle = '#d6c38a'; ctx.fillRect(x + w / 2 - 4, y + 37, 8, 4);
        // warning beacon
        const bp = 0.5 + 0.5 * Math.sin(G.time * 4 + b.id);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,205,110,${0.3 + bp * 0.45})`; ctx.beginPath(); ctx.arc(x + 30, y + 18, 3 + bp * 1.4, 0, TAU); ctx.fill(); ctx.restore();
        // chevron markings
        ctx.fillStyle = 'rgba(255,220,150,0.6)';
        for (let i = 0; i < 3; i++) ctx.fillRect(x + 20 + i * 8, y + h - 14, 5, 3);
        ctx.restore();
        break;
      }
      default: {
        fillRR(ctx, x + 16, y + 16, w - 32, h - 32, 4, roof2);
      }
    }
    ctx.restore();
  }
  function drawUnit(u) {
    if (u.dead) return;
    const team = TEAM[u.owner], def = u.def;
    const x = u.x, y = u.y;
    ctx.save();
    if (u.selected) {
      ctx.save(); ctx.strokeStyle = u.owner === PLAYER ? '#d9f0ff' : '#ffd4ca'; ctx.lineWidth = 2; ctx.shadowColor = u.owner === PLAYER ? 'rgba(120,200,255,0.75)' : 'rgba(255,120,100,0.7)'; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.ellipse(x, y + 2, u.radius * 1.75 + 4, u.radius * 1.35 + 3, 0, 0, TAU); ctx.stroke(); ctx.restore();
    }
    // shadow / water contact
    if (def.flying) {
      ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.24)'; ctx.beginPath(); ctx.ellipse(x + 18, y + 24, u.radius * 1.25, u.radius * 0.68, 0.15, 0, TAU); ctx.fill(); ctx.restore();
    } else if (def.naval) {
      ctx.save(); ctx.fillStyle = 'rgba(4,18,26,0.36)'; ctx.beginPath(); ctx.ellipse(x + 2, y + 5, u.radius * 1.5, u.radius * 0.78, u.angle || 0, 0, TAU); ctx.fill(); ctx.restore();
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x + 3, y + 5, u.radius * 1.35, u.radius * 0.95, 0, 0, TAU); ctx.fill();
    }
    ctx.save(); ctx.translate(x, y); ctx.rotate(u.angle || 0); ctx.scale(1.12, 1.12);
    const flash = u.flash > 0;
    if (u.type === 'rifle' || u.type === 'rocket') {
      // body
      ctx.fillStyle = flash ? '#fff6dc' : '#39474c'; fillRR(ctx, -7, -6, 13, 12, 4, ctx.fillStyle);
      ctx.fillStyle = team.main; fillRR(ctx, -3, -5, 7, 10, 3, team.main);
      ctx.fillStyle = flash ? '#fff6dc' : '#d7d2c2'; ctx.beginPath(); ctx.arc(0, 0, 4.4, 0, TAU); ctx.fill();
      ctx.fillStyle = '#263033'; ctx.beginPath(); ctx.arc(0, 0, 2.1, 0, TAU); ctx.fill();
      if (u.type === 'rocket') { ctx.fillStyle = '#b07750'; ctx.fillRect(1, -6.5, 17, 4); ctx.fillStyle = '#e7c59a'; ctx.fillRect(15, -6, 3, 3); }
      else { ctx.fillStyle = '#2a3235'; ctx.fillRect(2, -1.5, 13, 3); ctx.fillStyle = '#d9b57e'; ctx.fillRect(6, -2.4, 4, 1.2); }
      if (u.muzzle > 0) { ctx.fillStyle = '#ffe8a8'; ctx.beginPath(); ctx.arc(16, 0, 4, 0, TAU); ctx.fill(); }
    } else if (u.type === 'buggy') {
      ctx.fillStyle = '#222b2e'; for (const [wx, wy] of [[-10, -10], [-10, 6], [7, -10], [7, 6]]) fillRR(ctx, wx, wy, 8, 5, 2, '#1c2426');
      fillRR(ctx, -13, -8, 27, 16, 4, flash ? '#fff6dc' : '#566365');
      ctx.fillStyle = team.main; fillRR(ctx, -8, -5, 16, 10, 2, team.main);
      ctx.fillStyle = '#2b3336'; fillRR(ctx, -2, -7, 7, 14, 2, '#2b3336'); ctx.fillStyle = 'rgba(200,220,220,0.35)'; ctx.fillRect(-1, -5, 4, 8);
      ctx.fillStyle = '#d6d0c0'; ctx.fillRect(10, -2, 15, 3);
      ctx.fillStyle = '#2a3235'; ctx.beginPath(); ctx.arc(0, 0, 3, 0, TAU); ctx.fill();
    } else if (u.type === 'tank') {
      ctx.fillStyle = '#1c2426'; fillRR(ctx, -16, -12, 32, 6, 2, '#1c2426'); fillRR(ctx, -16, 6, 32, 6, 2, '#1c2426');
      ctx.strokeStyle = 'rgba(140,160,160,0.3)'; ctx.lineWidth = 1; for (let i = -13; i < 14; i += 5) { ctx.beginPath(); ctx.moveTo(i, -12); ctx.lineTo(i, -6); ctx.moveTo(i, 6); ctx.lineTo(i, 12); ctx.stroke(); }
      fillRR(ctx, -15, -8, 30, 16, 3, flash ? '#fff6dc' : '#59676a');
      fillRR(ctx, -12, -6, 23, 12, 2, '#6a797b');
      ctx.fillStyle = team.main; ctx.fillRect(-12, -6, 23, 2.4);
      ctx.fillStyle = team.dark; ctx.fillRect(-12, 3.8, 23, 2.2);
      ctx.fillStyle = '#435154'; ctx.beginPath(); ctx.arc(0, 0, 8.2, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(230,240,240,0.35)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(0, 0, 6.2, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#2e383b'; fillRR(ctx, 5, -3, 22, 6, 2, '#2e383b');
      ctx.fillStyle = '#a9b4b2'; ctx.fillRect(24, -3.8, 5, 7.6);
      if (u.muzzle > 0) { ctx.fillStyle = 'rgba(255,224,150,0.95)'; ctx.beginPath(); ctx.moveTo(29, 0); ctx.lineTo(42, -6); ctx.lineTo(37, 0); ctx.lineTo(42, 6); ctx.closePath(); ctx.fill(); }
    } else if (u.type === 'siege') {
      ctx.fillStyle = '#1b2325'; fillRR(ctx, -18, -13, 34, 6, 2, '#1b2325'); fillRR(ctx, -18, 7, 34, 6, 2, '#1b2325');
      fillRR(ctx, -17, -9, 33, 18, 4, flash ? '#fff6dc' : '#575a52');
      ctx.fillStyle = team.main; ctx.fillRect(-14, -9, 25, 3);
      ctx.fillStyle = '#463f33'; fillRR(ctx, -4, -11, 22, 22, 5, '#463f33');
      ctx.save(); ctx.rotate(-0.55); fillRR(ctx, 6, -7.5, 34, 15, 5, '#2d2e2c'); fillRR(ctx, 10, -4.5, 30, 9, 4, '#77705d'); ctx.fillStyle = '#201f1c'; ctx.fillRect(37, -5, 5, 10); ctx.restore();
      ctx.fillStyle = '#d6b27c'; ctx.beginPath(); ctx.arc(-5, 0, 4, 0, TAU); ctx.fill();
      if (u.muzzle > 0) { ctx.fillStyle = '#ffe0a0'; ctx.beginPath(); ctx.arc(27, -18, 8, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,200,120,0.5)'; ctx.beginPath(); ctx.arc(31, -24, 5, 0, TAU); ctx.fill(); }
    } else if (u.type === 'lancer') {
      ctx.fillStyle = '#1b2427'; fillRR(ctx, -17, -12, 34, 6, 2, '#1b2427'); fillRR(ctx, -17, 6, 34, 6, 2, '#1b2427');
      fillRR(ctx, -15, -8, 30, 16, 3, flash ? '#fff6dc' : '#59676a');
      ctx.fillStyle = team.main; fillRR(ctx, -13, -3, 21, 6, 3, team.main);
      ctx.fillStyle = '#1c282d'; ctx.beginPath(); ctx.arc(0, 0, 8.6, 0, TAU); ctx.fill();
      const lg = ctx.createRadialGradient(0, 0, 1, 0, 0, 9.6); lg.addColorStop(0, '#e9fcff'); lg.addColorStop(0.55, team.main); lg.addColorStop(1, 'rgba(10,20,24,0)');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(0, 0, 9.6, 0, TAU); ctx.fill();
      ctx.fillStyle = '#233237'; fillRR(ctx, 4, -7, 24, 5, 2, '#233237'); fillRR(ctx, 4, 2, 24, 5, 2, '#233237');
      ctx.fillStyle = team.light; ctx.fillRect(22, -6.3, 6, 3.5); ctx.fillRect(22, 2.8, 6, 3.5);
      if (u.muzzle > 0) { ctx.fillStyle = 'rgba(190,246,255,0.95)'; ctx.beginPath(); ctx.arc(29, 0, 5, 0, TAU); ctx.fill(); ctx.fillRect(29, -1.6, 9, 3.2); }
    } else if (u.type === 'juggernaut') {
      ctx.fillStyle = '#1a2123'; fillRR(ctx, -22, -16, 44, 8, 3, '#1a2123'); fillRR(ctx, -22, 8, 44, 8, 3, '#1a2123');
      ctx.strokeStyle = 'rgba(160,165,155,0.28)'; ctx.lineWidth = 1.2; for (let i = -18; i < 20; i += 6) { ctx.beginPath(); ctx.moveTo(i, -16); ctx.lineTo(i, -8); ctx.moveTo(i, 8); ctx.lineTo(i, 16); ctx.stroke(); }
      fillRR(ctx, -20, -11, 40, 22, 4, flash ? '#fff6dc' : '#554f4a');
      fillRR(ctx, -18, -15, 13, 7, 2, '#706960'); fillRR(ctx, 5, -15, 13, 7, 2, '#706960'); fillRR(ctx, -18, 8, 13, 7, 2, '#706960'); fillRR(ctx, 5, 8, 13, 7, 2, '#706960');
      ctx.fillStyle = team.main; ctx.fillRect(-16, -11, 32, 3);
      ctx.fillStyle = '#332f2c'; ctx.beginPath(); ctx.arc(0, 0, 11.5, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(240,235,220,0.3)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#22282b'; fillRR(ctx, 6, -7, 28, 5, 2, '#22282b'); fillRR(ctx, 6, 2, 28, 5, 2, '#22282b');
      ctx.fillStyle = '#b9b5a7'; ctx.fillRect(31, -6.4, 5, 4); ctx.fillRect(31, 2.6, 5, 4);
      ctx.fillStyle = team.light; ctx.fillRect(-2, -11, 4, 22);
      if (u.muzzle > 0) { ctx.fillStyle = 'rgba(255,220,150,0.95)'; ctx.beginPath(); ctx.moveTo(35, -4); ctx.lineTo(50, -11); ctx.lineTo(44, 0); ctx.lineTo(50, 11); ctx.lineTo(35, 4); ctx.closePath(); ctx.fill(); }
    } else if (u.type === 'incinerator') {
      ctx.fillStyle = '#34383a'; fillRR(ctx, -7, -6, 13, 12, 4, '#34383a');
      ctx.fillStyle = team.main; fillRR(ctx, -3, -5, 7, 10, 3, team.main);
      ctx.fillStyle = '#d7cfbf'; ctx.beginPath(); ctx.arc(0, 0, 4.4, 0, TAU); ctx.fill();
      ctx.fillStyle = '#a85a3c'; fillRR(ctx, -11, -5, 5, 10, 2, '#a85a3c'); ctx.fillStyle = '#e0a36c'; ctx.fillRect(-10, -3, 3, 2); ctx.fillRect(-10, 1, 3, 2);
      ctx.fillStyle = '#2a3134'; ctx.fillRect(2, -2, 15, 4); ctx.fillStyle = '#ffb066'; ctx.beginPath(); ctx.arc(18, 0, 2.6, 0, TAU); ctx.fill();
      if (u.muzzle > 0) { ctx.fillStyle = 'rgba(255,170,90,0.9)'; ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(32, -7); ctx.lineTo(27, 0); ctx.lineTo(32, 7); ctx.closePath(); ctx.fill(); }
    } else if (u.type === 'cutter') {
      ctx.fillStyle = flash ? '#fff6dc' : '#25383f';
      ctx.beginPath(); ctx.moveTo(-21, 0); ctx.lineTo(-13, -8); ctx.lineTo(10, -7); ctx.lineTo(21, -2.5); ctx.lineTo(24, 0); ctx.lineTo(21, 2.5); ctx.lineTo(10, 7); ctx.lineTo(-13, 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.beginPath(); ctx.moveTo(-15, -5); ctx.lineTo(11, -4.4); ctx.lineTo(17, -1.8); ctx.lineTo(-15, -2.3); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#6d8386'; fillRR(ctx, -12, -5.4, 23, 10.8, 3, '#6d8386');
      ctx.fillStyle = team.main; fillRR(ctx, -9, -1.3, 17, 2.6, 1.2, team.main);
      fillRR(ctx, -8, -6.4, 11, 12.8, 3, '#394a4e'); fillRR(ctx, -5, -4.1, 6, 8.2, 2, team.dark);
      ctx.fillStyle = '#283437'; ctx.beginPath(); ctx.arc(8, 0, 4.3, 0, TAU); ctx.fill();
      ctx.fillStyle = '#b0bdb9'; ctx.fillRect(10, -1.4, 13, 2.8);
      ctx.fillStyle = '#ffe6a6'; ctx.beginPath(); ctx.arc(-14, 0, 1.6, 0, TAU); ctx.fill();
      if (u.muzzle > 0) { ctx.fillStyle = 'rgba(255,228,160,0.95)'; ctx.beginPath(); ctx.moveTo(23, 0); ctx.lineTo(34, -5); ctx.lineTo(30, 0); ctx.lineTo(34, 5); ctx.closePath(); ctx.fill(); }
    } else if (u.type === 'destroyer') {
      ctx.fillStyle = flash ? '#fff6dc' : '#22343c';
      ctx.beginPath(); ctx.moveTo(-32, 0); ctx.lineTo(-22, -11); ctx.lineTo(12, -10); ctx.lineTo(29, -4); ctx.lineTo(35, 0); ctx.lineTo(29, 4); ctx.lineTo(12, 10); ctx.lineTo(-22, 11); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#566d73'; fillRR(ctx, -24, -8, 49, 16, 4, '#566d73');
      ctx.fillStyle = team.main; fillRR(ctx, -21, -1.7, 34, 3.4, 1.4, team.main);
      ctx.fillStyle = '#3e5155'; fillRR(ctx, -13, -7.4, 24, 14.8, 4, '#3e5155');
      fillRR(ctx, -9, -5, 12, 10, 2, '#2d3c40'); fillRR(ctx, 1, -4, 8, 8, 2, team.dark);
      // bridge windows
      ctx.fillStyle = '#b6e8f6'; for (let i = 0; i < 4; i++) ctx.fillRect(-7 + i * 2.8, -1.8, 1.6, 3.6);
      // turrets
      ctx.fillStyle = '#2b373a'; for (const gx of [-17, 15]) { ctx.beginPath(); ctx.arc(gx, 0, 5, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#b3bfbb'; ctx.fillRect(17, -1.8, 15, 3.6); ctx.fillRect(-25, -1.5, 11, 3);
      // missile pods
      ctx.fillStyle = '#6b7a7b'; fillRR(ctx, -2, -8.6, 10, 3.6, 1.5, '#6b7a7b'); fillRR(ctx, -2, 5, 10, 3.6, 1.5, '#6b7a7b');
      ctx.fillStyle = '#ffce88'; for (let i = 0; i < 3; i++) { ctx.fillRect(0 + i * 3, -7.6, 1.6, 2); ctx.fillRect(0 + i * 3, 6, 1.6, 2); }
      // mast + radar
      ctx.strokeStyle = '#bcc9c5'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(-2, -13); ctx.stroke();
      ctx.strokeStyle = '#d5e2de'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-9, -12); ctx.lineTo(5, -12); ctx.stroke();
      ctx.fillStyle = '#ffe6a6'; ctx.beginPath(); ctx.arc(32, 0, 1.7, 0, TAU); ctx.fill();
      if (u.muzzle > 0) { ctx.fillStyle = 'rgba(255,228,160,0.95)'; ctx.beginPath(); ctx.moveTo(32, 0); ctx.lineTo(45, -6); ctx.lineTo(39, 0); ctx.lineTo(45, 6); ctx.closePath(); ctx.fill(); }
    } else if (u.type === 'kestrel') {
      ctx.fillStyle = flash ? '#fff6dc' : '#344c56';
      // swept wings
      ctx.beginPath(); ctx.moveTo(4, -3); ctx.lineTo(-5, -19); ctx.lineTo(3, -18); ctx.lineTo(12, -4); ctx.lineTo(12, 4); ctx.lineTo(3, 18); ctx.lineTo(-5, 19); ctx.lineTo(4, 3); ctx.closePath(); ctx.fill();
      // fuselage
      ctx.beginPath(); ctx.moveTo(23, 0); ctx.lineTo(12, -4.6); ctx.lineTo(-4, -4.6); ctx.lineTo(-14, -2.6); ctx.lineTo(-16, 0); ctx.lineTo(-14, 2.6); ctx.lineTo(-4, 4.6); ctx.lineTo(12, 4.6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.beginPath(); ctx.moveTo(18, -1.2); ctx.lineTo(4, -3.6); ctx.lineTo(-8, -2); ctx.lineTo(4, -1); ctx.closePath(); ctx.fill();
      // canopy
      ctx.fillStyle = '#bdf0ff'; ctx.beginPath(); ctx.moveTo(11, -2); ctx.lineTo(3, -3.6); ctx.lineTo(1, 0); ctx.lineTo(3, 3.6); ctx.lineTo(11, 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(20,50,65,0.75)'; ctx.beginPath(); ctx.moveTo(9, -1.6); ctx.lineTo(5, -2.4); ctx.lineTo(3.5, 0); ctx.lineTo(5, 2.4); ctx.lineTo(9, 1.6); ctx.closePath(); ctx.fill();
      // tails
      ctx.fillStyle = '#2b3e46'; ctx.beginPath(); ctx.moveTo(-7, -1.5); ctx.lineTo(-17, -8.5); ctx.lineTo(-14, -1); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(-7, 1.5); ctx.lineTo(-17, 8.5); ctx.lineTo(-14, 1); ctx.closePath(); ctx.fill();
      ctx.fillStyle = team.main; ctx.fillRect(-13, -4.7, 3, 9.4); ctx.fillRect(4, -16.8, 5, 2.4); ctx.fillRect(4, 14.4, 5, 2.4);
      // missiles
      ctx.fillStyle = '#c9d8da'; ctx.fillRect(2, -13, 9, 1.7); ctx.fillRect(2, 11.3, 9, 1.7);
      // engine glow
      const glow = 0.55 + 0.35 * Math.sin(G.time * 22 + u.id * 1.3);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const eg = ctx.createRadialGradient(-16, 0, 0, -16, 0, 12); eg.addColorStop(0, `rgba(255,218,150,${glow})`); eg.addColorStop(0.45, `rgba(110,200,255,${glow * 0.5})`); eg.addColorStop(1, 'rgba(60,140,255,0)');
      ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(-16, 0, 12, 0, TAU); ctx.fill(); ctx.restore();
      if (u.muzzle > 0) { ctx.fillStyle = 'rgba(190,245,255,0.95)'; ctx.beginPath(); ctx.moveTo(22, -2); ctx.lineTo(34, 0); ctx.lineTo(22, 2); ctx.closePath(); ctx.fill(); }
    } else if (u.type === 'bomber') {
      ctx.fillStyle = flash ? '#fff6dc' : '#3c484e';
      // flying wing / broad wings
      ctx.beginPath(); ctx.moveTo(12, -4); ctx.lineTo(4, -25); ctx.lineTo(19, -23); ctx.lineTo(26, -5); ctx.lineTo(26, 5); ctx.lineTo(19, 23); ctx.lineTo(4, 25); ctx.lineTo(12, 4); ctx.closePath(); ctx.fill();
      // fuselage
      ctx.beginPath(); ctx.moveTo(30, 0); ctx.lineTo(18, -6); ctx.lineTo(0, -6.4); ctx.lineTo(-17, -4); ctx.lineTo(-23, 0); ctx.lineTo(-17, 4); ctx.lineTo(0, 6.4); ctx.lineTo(18, 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.beginPath(); ctx.moveTo(24, -2.2); ctx.lineTo(4, -5.4); ctx.lineTo(-12, -3); ctx.lineTo(4, -1.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#b6e8f6'; fillRR(ctx, 8, -3.4, 8, 6.8, 2, '#b6e8f6'); ctx.fillStyle = 'rgba(20,50,65,0.7)'; fillRR(ctx, 8, -3.4, 4, 6.8, 1.5, 'rgba(20,50,65,0.7)');
      // engine nacelles
      ctx.fillStyle = '#2b363b'; fillRR(ctx, -2, -19, 14, 6, 2.5, '#2b363b'); fillRR(ctx, -2, 13, 14, 6, 2.5, '#2b363b');
      ctx.fillStyle = team.main; ctx.fillRect(-7, -5.4, 5, 10.8); ctx.fillRect(7, -24.4, 5, 3.4); ctx.fillRect(7, 21, 5, 3.4);
      ctx.fillStyle = '#232d31'; fillRR(ctx, -4, -4, 12, 8, 2, '#232d31'); // bomb bay
      ctx.fillStyle = '#d9b36c'; for (let i = 0; i < 3; i++) ctx.fillRect(0 + i * 3, -2, 1.8, 2);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const eg = ctx.createRadialGradient(-6, -16, 0, -6, -16, 10); eg.addColorStop(0, 'rgba(120,215,255,0.7)'); eg.addColorStop(1, 'rgba(40,120,220,0)'); ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(-6, -16, 10, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(-6, 16, 10, 0, TAU); ctx.fill(); ctx.restore();
      if (u.muzzle > 0) { ctx.fillStyle = 'rgba(255,220,150,0.9)'; ctx.beginPath(); ctx.arc(-2, 0, 5, 0, TAU); ctx.fill(); }
    } else if (u.type === 'harvester') {
      ctx.fillStyle = '#1c2426'; fillRR(ctx, -20, -15, 40, 7, 3, '#1c2426'); fillRR(ctx, -20, 8, 40, 7, 3, '#1c2426');
      fillRR(ctx, -20, -10, 40, 20, 4, flash ? '#fff6dc' : '#6f6a57');
      ctx.fillStyle = team.main; ctx.fillRect(-18, -2, 36, 4);
      // hopper cargo
      fillRR(ctx, -16, -7, 19, 14, 3, '#3b3730');
      const cargoFrac = clamp((u.cargo || 0) / (u.maxCargo || 250), 0, 1);
      ctx.fillStyle = 'rgba(255,197,91,0.85)'; fillRR(ctx, -15, 7 - 13 * cargoFrac, 17, 13 * cargoFrac, 2, 'rgba(255,197,91,0.85)');
      ctx.strokeStyle = 'rgba(255,222,160,0.5)'; ctx.lineWidth = 1.2; ctx.strokeRect(-16, -7, 19, 14);
      // scoop
      ctx.fillStyle = '#8e8b7b'; ctx.beginPath(); ctx.moveTo(19, -9); ctx.lineTo(28, -5); ctx.lineTo(28, 5); ctx.lineTo(19, 9); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c5bfa8'; ctx.fillRect(24, -5, 4, 10);
      ctx.fillStyle = '#3a4548'; ctx.beginPath(); ctx.arc(-5, 0, 6, 0, TAU); ctx.fill();
      ctx.fillStyle = '#a39a7d'; ctx.beginPath(); ctx.arc(-5, 0, 3, 0, TAU); ctx.fill();
    }
    ctx.restore();
    // flash overlay ring for hits
    if (flash) { ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#fff3d6'; ctx.beginPath(); ctx.arc(x, y, u.radius * 1.15, 0, TAU); ctx.fill(); ctx.restore(); }
    // health / cargo
    if (u.hp < u.maxHp || u.selected) {
      const bw = Math.max(20, u.radius * 2.2), bx = x - bw / 2, by = y - u.radius - 11;
      ctx.fillStyle = 'rgba(4,9,11,0.85)'; fillRR(ctx, bx - 1, by - 1, bw + 2, 5, 2, 'rgba(4,9,11,0.85)');
      const frac = clamp(u.hp / u.maxHp, 0, 1);
      ctx.fillStyle = frac > 0.6 ? '#83dfa9' : frac > 0.3 ? '#ffd27a' : '#ff7c70'; ctx.fillRect(bx, by, bw * frac, 3);
    }
    if (u.selected && def.support) {
      const bw = 30, bx = x - bw / 2, by = y + u.radius + 5;
      ctx.fillStyle = 'rgba(4,9,11,0.8)'; ctx.fillRect(bx - 1, by - 1, bw + 2, 5);
      ctx.fillStyle = '#ffc65d'; ctx.fillRect(bx, by, bw * clamp((u.cargo || 0) / (u.maxCargo || 250), 0, 1), 3);
    }
    if ((u.rank || 0) > 0) {
      const bx = x, by = y - u.radius - ((u.hp < u.maxHp || u.selected) ? 20 : 14);
      ctx.save(); ctx.strokeStyle = '#ffda8f'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (let i = 0; i < u.rank; i++) { const yy = by - i * 4.4; ctx.beginPath(); ctx.moveTo(bx - 5, yy + 2); ctx.lineTo(bx, yy - 2); ctx.lineTo(bx + 5, yy + 2); ctx.stroke(); }
      ctx.restore();
    }
    ctx.restore();
  }

  function drawObjectiveMarkers() {
    const objType = G.scene.objectiveType;
    for (const b of G.buildings) {
      if (b.dead || b.owner !== ENEMY) continue;
      const isTarget = (objType === 'hq' && b.type === 'hq') || (objType === 'relays' && b.type === 'relay');
      if (!isTarget) continue;
      const pulse = 0.5 + 0.5 * Math.sin(G.time * 3.2 + b.id);
      const cx = b.x, cy = b.top - 22;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = `rgba(255,92,77,${0.55 + pulse * 0.35})`; ctx.fillRect(-6, -6, 12, 12);
      ctx.strokeStyle = `rgba(255,220,180,${0.55 + pulse * 0.35})`; ctx.lineWidth = 1.6; ctx.strokeRect(-6, -6, 12, 12);
      ctx.restore();
      ctx.save(); ctx.strokeStyle = `rgba(255,120,100,${0.18 + pulse * 0.25})`; ctx.lineWidth = 1.4; ctx.setLineDash([6, 5]);
      ctx.strokeRect(b.left - 2, b.top - 2, b.w + 4, b.h + 4); ctx.restore();
    }
  }
  function drawProjectiles() {
    for (const p of G.projectiles) {
      const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy);
      if (d < 0.01) continue;
      const ang = Math.atan2(dy, dx);
      const flame = p.sourceType === 'incinerator';
      const len = p.sourceType === 'siege' ? 9 : p.sourceType === 'rocket' || p.sourceType === 'rocket_turret' ? 13 : p.sourceType === 'tank' ? 11 : flame ? 11 : 7;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(ang);
      if (flame) { ctx.globalCompositeOperation = 'lighter'; }
      ctx.strokeStyle = flame ? 'rgba(255,150,70,0.72)' : p.owner === PLAYER ? 'rgba(190,235,255,0.75)' : 'rgba(255,180,160,0.8)';
      ctx.lineWidth = p.sourceType === 'siege' ? 4 : flame ? 3.4 : 2.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-len, 0); ctx.lineTo(0, 0); ctx.stroke();
      ctx.fillStyle = flame ? '#ffd08a' : p.sourceType === 'siege' || p.sourceType === 'rocket' || p.sourceType === 'rocket_turret' ? '#ffcf88' : '#fff1cc';
      ctx.beginPath(); ctx.arc(0, 0, p.sourceType === 'siege' ? 4 : flame ? 3 : 2, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }
  function updateEffects(dt) {
    for (const e of G.effects) {
      e.life -= dt;
      if (e.type === 'float') e.y += e.vy * dt;
      else if (e.type === 'smoke') { e.x += e.vx * dt; e.y += e.vy * dt; e.vx *= (1 - dt * 0.8); }
      else if (e.type === 'debris') { e.x += e.vx * dt; e.y += e.vy * dt; e.vy += 240 * dt; }
    }
    if (G.effects.some((e) => e.life <= 0)) G.effects = G.effects.filter((e) => e.life > 0);
    for (const d of G.decals || []) d.life -= dt;
    if (G.decals && G.decals.some((d) => d.life <= 0)) G.decals = G.decals.filter((d) => d.life > 0);
    for (const w of G.wrecks || []) {
      w.life -= dt;
      if (w.life <= 0) continue;
      w.smokeT -= dt;
      if (w.smokeT <= 0) {
        const spread = (w.kind === 'structure' || w.kind === 'waterRuin') ? w.size * 0.42 : w.size * 0.65;
        addEffect('smoke', w.x + rand(-spread, spread), w.y + rand(-spread * 0.6, spread * 0.3), { r: (w.kind === 'structure' ? 8 : 4) + rand(0, 5), life: rand(1.0, 1.9), maxLife: 1.9, color: w.kind === 'waterRuin' ? '#d5e6ec' : w.life > w.maxLife * 0.5 ? '#37342f' : '#514d46', vx: rand(-6, 6), vy: rand(-24, -9) });
        w.smokeT = (w.kind === 'structure' || w.kind === 'waterRuin') ? rand(0.28, 0.55) : rand(0.45, 0.85);
        if (w.kind !== 'waterRuin' && w.life > w.maxLife - 5 && Math.random() < 0.65) {
          addEffect('flame', w.x + rand(-spread, spread), w.y + rand(-spread * 0.4, spread * 0.15), { r: w.kind === 'structure' ? rand(7, 13) : rand(4, 7), life: rand(0.32, 0.55), maxLife: 0.55, color: '#ffb04a' });
        }
      }
    }
    if (G.wrecks && G.wrecks.some((w) => w.life <= 0)) G.wrecks = G.wrecks.filter((w) => w.life > 0);
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 26);
    if (G.screenFlash > 0) G.screenFlash = Math.max(0, G.screenFlash - dt * 1.9);
  }
  function lightningPath(x1, y1, x2, y2, seed, life) {
    const pts = [[x1, y1]];
    const segs = 7;
    const dx = x2 - x1, dy = y2 - y1;
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const side = (i % 2 ? 1 : -1) * (12 + ((Math.sin(seed * 991 + i * 77 + life * 140) + 1) * 0.5) * 16);
      const len = Math.hypot(dx, dy) || 1;
      pts.push([x1 + dx * t + (-dy / len) * side, y1 + dy * t + (dx / len) * side]);
    }
    pts.push([x2, y2]);
    return pts;
  }
  function drawEffects() {
    for (const e of G.effects) {
      const prog = clamp(1 - e.life / Math.max(0.001, e.maxLife || 0.4), 0, 1);
      const alpha = clamp(e.life / Math.max(0.001, e.maxLife || 0.4), 0, 1);
      ctx.save();
      if (e.type === 'boom') {
        const rad = lerp(e.r, e.r1, Math.sqrt(prog));
        ctx.globalAlpha = alpha * 0.9;
        ctx.strokeStyle = e.color; ctx.lineWidth = 3.4 - prog * 2.4;
        ctx.beginPath(); ctx.arc(e.x, e.y, rad, 0, TAU); ctx.stroke();
        ctx.globalAlpha = alpha * 0.3; ctx.fillStyle = e.color; ctx.beginPath(); ctx.arc(e.x, e.y, rad * 0.74, 0, TAU); ctx.fill();
        if (prog < 0.52) { ctx.globalAlpha = alpha * 0.85; ctx.fillStyle = '#fff4d4'; ctx.beginPath(); ctx.arc(e.x, e.y, rad * 0.3, 0, TAU); ctx.fill(); }
      } else if (e.type === 'spark') {
        ctx.globalAlpha = alpha; ctx.strokeStyle = e.color; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(e.x, e.y, lerp(e.r, e.r1, prog), 0, TAU); ctx.stroke();
      } else if (e.type === 'float') {
        ctx.globalAlpha = Math.min(1, alpha * 1.3); ctx.font = FONT.mono(10, 800); ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillText(e.text, e.x + 1, e.y + 1); ctx.fillStyle = e.color; ctx.fillText(e.text, e.x, e.y);
      } else if (e.type === 'glow') {
        ctx.globalCompositeOperation = 'lighter';
        const rad = e.r * (0.7 + prog * 0.5);
        const gr = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, Math.max(4, rad));
        gr.addColorStop(0, hexOrRgba(e.color, alpha * 0.75)); gr.addColorStop(0.5, hexOrRgba(e.color, alpha * 0.28)); gr.addColorStop(1, hexOrRgba(e.color, 0));
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(e.x, e.y, Math.max(4, rad), 0, TAU); ctx.fill();
      } else if (e.type === 'ring') {
        ctx.globalAlpha = alpha * 0.85; ctx.strokeStyle = e.color; ctx.lineWidth = Math.max(1, 5 - prog * 4);
        ctx.beginPath(); ctx.arc(e.x, e.y, lerp(e.r, e.r1, Math.sqrt(prog)), 0, TAU); ctx.stroke();
      } else if (e.type === 'flame') {
        ctx.globalCompositeOperation = 'lighter';
        const base = e.r * (0.7 + prog * 0.35);
        for (let i = 0; i < 3; i++) {
          const wob = Math.sin(e.seed * 12 + G.time * 11 + i * 2.1 + prog * 5) * base * 0.32;
          const h = base * (i === 0 ? 1.9 : i === 1 ? 1.35 : 0.9) * (0.6 + Math.sin(prog * 3.1 + i) * 0.35);
          const ox = (i - 1) * base * 0.36 + wob;
          const gr = ctx.createLinearGradient(e.x + ox, e.y + base * 0.3, e.x + ox, e.y - h);
          gr.addColorStop(0, `rgba(255, 118, 40, ${alpha * 0.8})`);
          gr.addColorStop(0.55, `rgba(255, 190, 90, ${alpha * 0.72})`);
          gr.addColorStop(1, 'rgba(255, 240, 190, 0)');
          ctx.fillStyle = gr;
          ctx.beginPath();
          ctx.moveTo(e.x + ox - base * 0.35, e.y + base * 0.2);
          ctx.quadraticCurveTo(e.x + ox - base * 0.35, e.y - h * 0.45, e.x + ox + wob * 0.4, e.y - h);
          ctx.quadraticCurveTo(e.x + ox + base * 0.45, e.y - h * 0.35, e.x + ox + base * 0.35, e.y + base * 0.2);
          ctx.closePath(); ctx.fill();
        }
      } else if (e.type === 'smoke') {
        const rad = e.r * (0.55 + prog * 0.9);
        ctx.globalAlpha = alpha * 0.34; ctx.fillStyle = e.color;
        ctx.beginPath(); ctx.arc(e.x, e.y, Math.max(1, rad), 0, TAU); ctx.fill();
        ctx.globalAlpha = alpha * 0.18; ctx.fillStyle = '#a7a397';
        ctx.beginPath(); ctx.arc(e.x - rad * 0.25, e.y - rad * 0.3, Math.max(1, rad * 0.55), 0, TAU); ctx.fill();
      } else if (e.type === 'debris') {
        ctx.globalAlpha = alpha; ctx.fillStyle = e.color;
        ctx.translate(e.x, e.y); ctx.rotate(prog * 9 + e.seed * 4);
        ctx.fillRect(-e.r, -e.r * 0.45, e.r * 2, e.r * 0.9);
      } else if (e.type === 'rank') {
        ctx.globalAlpha = alpha * 0.9; ctx.strokeStyle = e.color; ctx.lineWidth = 2;
        const rad = 12 + prog * 26;
        ctx.beginPath(); ctx.arc(e.x, e.y, rad, 0, TAU); ctx.stroke();
        ctx.fillStyle = '#fff3cf'; ctx.beginPath();
        for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * TAU / 10; const rr = k % 2 ? 4 : 9; ctx.lineTo(e.x + Math.cos(a) * rr, e.y - 6 + Math.sin(a) * rr); }
        ctx.closePath(); ctx.fill();
      } else if (e.type === 'beam') {
        ctx.globalCompositeOperation = 'lighter';
        const flick = 0.8 + 0.2 * Math.sin(e.seed * 50 + e.life * 80);
        ctx.globalAlpha = alpha * 0.28; ctx.strokeStyle = e.color; ctx.lineWidth = e.width * 4.2 * flick; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x2, e.y2); ctx.stroke();
        ctx.globalAlpha = alpha * 0.8; ctx.strokeStyle = e.color; ctx.lineWidth = e.width * 1.5; ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x2, e.y2); ctx.stroke();
        ctx.globalAlpha = alpha; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1, e.width * 0.55); ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x2, e.y2); ctx.stroke();
      } else if (e.type === 'lightning') {
        ctx.globalCompositeOperation = 'lighter';
        const pts = lightningPath(e.x, e.y, e.x2, e.y2, e.seed, e.life);
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        for (const [lw, col, al] of [[(e.width || 2.6) * 4.5, e.color, 0.24], [(e.width || 2.6) * 2, e.color, 0.7], [Math.max(1, (e.width || 2.6) * 0.6), '#ffffff', 0.95]]) {
          ctx.globalAlpha = alpha * al; ctx.strokeStyle = col; ctx.lineWidth = lw;
          ctx.beginPath(); pts.forEach((pt, i) => i ? ctx.lineTo(pt[0], pt[1]) : ctx.moveTo(pt[0], pt[1])); ctx.stroke();
        }
      } else if (e.type === 'shockwave') {
        ctx.globalCompositeOperation = 'lighter';
        const rad = lerp(e.r, e.r1, Math.sqrt(prog));
        ctx.globalAlpha = alpha * 0.65; ctx.strokeStyle = e.color; ctx.lineWidth = Math.max(1, 4.5 - prog * 3.6);
        ctx.beginPath(); ctx.arc(e.x, e.y, rad, 0, TAU); ctx.stroke();
        ctx.globalAlpha = alpha * 0.2; ctx.lineWidth = Math.max(1, 10 - prog * 8); ctx.beginPath(); ctx.arc(e.x, e.y, rad * 0.82, 0, TAU); ctx.stroke();
      } else if (e.type === 'flash') {
        ctx.globalCompositeOperation = 'lighter';
        const rad = e.r * (0.55 + prog * 0.75);
        const gr = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, Math.max(2, rad));
        gr.addColorStop(0, 'rgba(255,252,235,' + (alpha * 0.95) + ')'); gr.addColorStop(0.35, 'rgba(255,226,160,' + (alpha * 0.55) + ')'); gr.addColorStop(1, 'rgba(255,180,100,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(e.x, e.y, Math.max(2, rad), 0, TAU); ctx.fill();
        ctx.globalAlpha = alpha * 0.8; ctx.strokeStyle = '#fff5db'; ctx.lineWidth = 1.8;
        const rays = 4; const rr = rad * 1.35;
        for (let i = 0; i < rays; i++) { const a = e.seed * 6 + i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(e.x + Math.cos(a) * rad * 0.25, e.y + Math.sin(a) * rad * 0.25); ctx.lineTo(e.x + Math.cos(a) * rr, e.y + Math.sin(a) * rr); ctx.stroke(); }
      } else if (e.type === 'wake') {
        ctx.globalAlpha = alpha * 0.42; ctx.strokeStyle = e.color; ctx.lineWidth = 2;
        ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.angle || 0);
        const rad = e.r * (0.45 + prog * 1.15);
        ctx.beginPath(); ctx.ellipse(0, 0, rad, rad * 0.55, 0, Math.PI * 0.1, Math.PI * 0.9); ctx.stroke();
        ctx.globalAlpha = alpha * 0.24; ctx.beginPath(); ctx.ellipse(0, 0, rad * 1.35, rad * 0.78, 0, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
        ctx.restore();
      } else if (e.type === 'dust') {
        const rad = e.r * (0.5 + prog * 1.2);
        ctx.globalAlpha = alpha * 0.22; ctx.fillStyle = e.color;
        ctx.beginPath(); ctx.arc(e.x, e.y, Math.max(1, rad), 0, TAU); ctx.fill();
      } else if (e.type === 'splash') {
        const rad = e.r * (0.35 + prog * 0.85);
        ctx.strokeStyle = e.color; ctx.globalAlpha = alpha * 0.65; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(e.x, e.y, rad, rad * 0.72, 0, 0, TAU); ctx.stroke();
        ctx.globalAlpha = alpha * 0.28; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.ellipse(e.x, e.y, rad * 1.35, rad * 0.95, 0, 0, TAU); ctx.stroke();
        ctx.fillStyle = '#eafcff';
        for (let i = 0; i < 10; i++) {
          const a = e.seed * 6.28 + i * 2.399; const rr = rad * (0.25 + ((i * 37 + e.seed * 91) % 10) / 10 * 0.85);
          const lift = Math.sin(Math.min(1, prog * 1.25) * Math.PI) * e.r * (0.35 + (i % 3) * 0.12);
          ctx.globalAlpha = alpha * 0.75; ctx.beginPath(); ctx.arc(e.x + Math.cos(a) * rr, e.y + Math.sin(a) * rr * 0.75 - lift, Math.max(0.8, 2.6 * (1 - prog * 0.55)), 0, TAU); ctx.fill();
        }
      } else if (e.type === 'flak') {
        ctx.globalCompositeOperation = 'lighter';
        const rad = e.r * (0.5 + prog * 0.9);
        const gr = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, Math.max(2, rad));
        gr.addColorStop(0, 'rgba(255,248,220,' + (alpha * 0.9) + ')'); gr.addColorStop(0.45, 'rgba(255,185,105,' + (alpha * 0.55) + ')'); gr.addColorStop(1, 'rgba(255,120,60,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(e.x, e.y, Math.max(2, rad), 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffe8b8';
        for (let i = 0; i < 7; i++) { const a = e.seed * 7 + i * 1.9; const rr = rad * (0.25 + ((i * 13 + e.seed * 53) % 10) / 10 * 0.75); ctx.globalAlpha = alpha * 0.85; ctx.beginPath(); ctx.arc(e.x + Math.cos(a) * rr, e.y + Math.sin(a) * rr * 0.8, Math.max(0.6, 1.9 - prog), 0, TAU); ctx.fill(); }
      } else if (e.type === 'superbeam') {
        ctx.globalCompositeOperation = 'lighter';
        const bw = lerp(26, 105, Math.sin(Math.min(1, prog * 1.6) * Math.PI) * 0.8 + 0.2);
        const topY = e.y - 760;
        const gr = ctx.createLinearGradient(e.x, topY, e.x, e.y);
        gr.addColorStop(0, hexOrRgba(e.color, 0)); gr.addColorStop(0.55, hexOrRgba(e.color, alpha * 0.5)); gr.addColorStop(1, 'rgba(255,255,255,' + (alpha * 0.95) + ')');
        ctx.fillStyle = gr; ctx.fillRect(e.x - bw / 2, topY, bw, 760);
        ctx.globalAlpha = alpha * 0.9; ctx.fillStyle = '#ffffff'; ctx.fillRect(e.x - bw * 0.14, topY, bw * 0.28, 760);
        const tg = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, e.r * 1.1);
        tg.addColorStop(0, 'rgba(255,255,255,' + (alpha * 0.95) + ')'); tg.addColorStop(0.35, hexOrRgba(e.color, alpha * 0.6)); tg.addColorStop(1, hexOrRgba(e.color, 0));
        ctx.fillStyle = tg; ctx.beginPath(); ctx.arc(e.x, e.y, e.r * 1.1, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = alpha * 0.85; ctx.lineWidth = 2.5;
        for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + e.seed * 3 + prog * 0.7; ctx.beginPath(); ctx.moveTo(e.x + Math.cos(a) * 22, e.y + Math.sin(a) * 22); ctx.lineTo(e.x + Math.cos(a) * e.r * (0.8 + 0.3 * Math.sin(prog * 7 + i)), e.y + Math.sin(a) * e.r * (0.8 + 0.3 * Math.sin(prog * 7 + i))); ctx.stroke(); }
      }
      ctx.restore();
    }
  }
  function hexOrRgba(col, a) {
    if (!col) return `rgba(255,255,255,${a})`;
    if (col[0] === '#') return rgba(col, a);
    return col;
  }
  function drawDecals() {
    if (!G.decals || !G.decals.length) return;
    for (const d of G.decals) {
      const a = clamp(d.life / d.maxLife, 0, 1);
      ctx.save();
      if (d.type === 'track') {
        ctx.globalAlpha = a * 0.34;
        ctx.translate(d.x, d.y);
        ctx.rotate(d.angle || 0);
        const half = Math.max(4, d.r * 0.6);
        ctx.fillStyle = '#0a0d0d';
        ctx.fillRect(-8, -half - 1.5, 16, 3);
        ctx.fillRect(-8, half - 1.5, 16, 3);
        ctx.fillStyle = 'rgba(130,124,108,0.4)';
        for (let k = -6; k <= 6; k += 3) {
          ctx.fillRect(k, -half - 1.5, 1, 3);
          ctx.fillRect(k, half - 1.5, 1, 3);
        }
      } else {
        const gr = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.r);
        gr.addColorStop(0, `rgba(16,12,9,${0.42 * a})`); gr.addColorStop(0.6, `rgba(16,12,9,${0.22 * a})`); gr.addColorStop(1, 'rgba(16,12,9,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r, d.r * 0.76, d.seed * 3, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
  }
  function drawWrecks() {
    if (!G.wrecks || !G.wrecks.length) return;
    for (const w of G.wrecks) {
      const fade = clamp(w.life / Math.min(4, w.maxLife), 0, 1);
      const hot = w.life > w.maxLife - 5;
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(w.x, w.y);
      ctx.rotate(w.angle || 0);
      if (w.kind === 'vehicle') {
        const r = w.size;
        ctx.fillStyle = 'rgba(6, 8, 8, 0.55)';
        ctx.beginPath(); ctx.ellipse(2, 3, r * 1.2, r * 0.82, 0, 0, TAU); ctx.fill();
        fillRR(ctx, -r * 0.95, -r * 0.68, r * 1.9, r * 1.36, 3, '#17191a');
        fillRR(ctx, -r * 0.24, -r * 0.38, r * 0.7, r * 0.76, 2.5, '#242627');
        ctx.strokeStyle = 'rgba(112, 95, 72, 0.5)'; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(-r * 0.8, -r * 0.9); ctx.lineTo(-r * 0.15, -r * 1.02); ctx.moveTo(r * 0.25, r * 0.84); ctx.lineTo(r * 0.9, r * 0.7); ctx.stroke();
        ctx.fillStyle = '#0d0f0f'; ctx.beginPath(); ctx.arc(r * 0.08, 0, r * 0.18, 0, TAU); ctx.fill();
      } else if (w.kind === 'ship') {
        const r = w.size;
        ctx.fillStyle = 'rgba(160, 211, 226, 0.12)';
        ctx.beginPath(); ctx.ellipse(0, 0, r * 1.8, r * 1.2, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#1a1e1f'; ctx.beginPath(); ctx.ellipse(0, 0, r * 1.25, r * 0.52, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#2d3132'; ctx.beginPath(); ctx.ellipse(-r * 0.1, -r * 0.08, r * 0.8, r * 0.28, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(226, 244, 250, 0.34)'; ctx.lineWidth = 1.3;
        for (let k = 1; k <= 3; k++) { ctx.globalAlpha = fade * (0.42 - k * 0.09); ctx.beginPath(); ctx.ellipse(0, 0, r * (1.3 + k * 0.32), r * (0.55 + k * 0.18), 0, 0, TAU); ctx.stroke(); }
        ctx.globalAlpha = fade;
        ctx.strokeStyle = '#0b0e0f'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-r * 0.2, -r * 0.1); ctx.lineTo(-r * 0.6, -r * 1.2); ctx.stroke();
      } else if (w.kind === 'waterRuin') {
        const r = w.size;
        ctx.fillStyle = 'rgba(10, 14, 15, 0.5)';
        for (let i = 0; i < 8; i++) { const ang = w.seed * 6 + i * 0.85; ctx.beginPath(); ctx.ellipse(Math.cos(ang) * r * 0.36, Math.sin(ang) * r * 0.25, r * (0.1 + (i % 3) * 0.05), r * 0.06, ang, 0, TAU); ctx.fill(); }
        ctx.strokeStyle = 'rgba(210, 238, 246, 0.3)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.ellipse(0, 0, r * 0.58, r * 0.34, 0, 0, TAU); ctx.stroke();
      } else {
        const r = w.size;
        ctx.rotate((w.seed - 0.5) * 0.5);
        for (let i = 0; i < 12; i++) {
          const ang = i * 2.4 + w.seed * 6;
          const rad = r * (0.06 + (i % 4) * 0.075);
          const px = Math.cos(ang) * r * (0.13 + (i % 3) * 0.09), py = Math.sin(ang) * r * (0.1 + (i % 2) * 0.08);
          ctx.fillStyle = i % 3 === 0 ? '#39352f' : i % 3 === 1 ? '#24221f' : '#2c2823';
          ctx.beginPath(); ctx.ellipse(px, py, rad * 1.5, rad * 0.95, ang, 0, TAU); ctx.fill();
        }
        ctx.strokeStyle = 'rgba(14, 13, 12, 0.85)'; ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) { const ang = w.seed * 9 + i * 1.7; ctx.beginPath(); ctx.moveTo(Math.cos(ang) * r * 0.08, Math.sin(ang) * r * 0.06); ctx.lineTo(Math.cos(ang) * r * 0.32, Math.sin(ang) * r * 0.24); ctx.stroke(); }
      }
      if (hot && w.kind !== 'waterRuin') {
        ctx.globalCompositeOperation = 'lighter';
        const gl = ctx.createRadialGradient(0, 0, 1, 0, 0, w.size * 1.5);
        gl.addColorStop(0, 'rgba(255, 156, 76, 0.32)'); gl.addColorStop(0.5, 'rgba(255, 110, 50, 0.1)'); gl.addColorStop(1, 'rgba(255, 90, 40, 0)');
        ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, w.size * 1.5, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
  }
  function drawRallyMarkers() {
    if (!G.selection.buildingId) return;
    const b = G.buildings.find((x) => x.id === G.selection.buildingId && x.owner === PLAYER && (x.type === 'barracks' || x.type === 'factory' || x.type === 'drydock' || x.type === 'airbase'));
    if (!b) return;
    let defRally = null;
    if (b.rallyX != null) defRally = { x: b.rallyX, y: b.rallyY };
    else if (b.type === 'drydock') { const d = ownerNavalAnchor(PLAYER); defRally = d.dry ? { x: d.x + 40, y: d.y + 46 } : d; }
    else if (b.type === 'airbase') { defRally = { x: b.x, y: b.y - 72 }; }
    else defRally = playerRally();
    const rx = defRally.x, ry = defRally.y;
    const pulse = 0.6 + 0.4 * Math.sin(G.time * 5);
    ctx.save();
    ctx.strokeStyle = `rgba(255,226,161,${0.35 + pulse * 0.35})`; ctx.lineWidth = 1.6; ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.arc(rx, ry, 17 + pulse * 3, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = '#f6e4b8'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(rx - 7, ry + 15); ctx.lineTo(rx - 7, ry - 20); ctx.stroke();
    ctx.fillStyle = '#ff856c'; ctx.beginPath(); ctx.moveTo(rx - 7, ry - 20); ctx.lineTo(rx + 13, ry - 14); ctx.lineTo(rx - 7, ry - 7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(8,14,16,0.78)'; fillRR(ctx, rx - 30, ry - 42, 60, 16, 4, 'rgba(8,14,16,0.78)');
    ctx.fillStyle = '#ffe9bd'; ctx.font = FONT.mono(7.4, 800); ctx.textAlign = 'center'; ctx.fillText('RALLY', rx, ry - 31);
    ctx.restore();
  }
  function drawSuperCursor() {
    if (!G.superTargeting) return;
    const hx = G.hover && G.hover.active ? G.hover.x : null, hy = G.hover ? G.hover.y : null;
    if (hx == null) return;
    ctx.save(); ctx.translate(hx, hy);
    const t = G.time * 3;
    ctx.strokeStyle = 'rgba(170,240,255,0.9)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(0, 0, 38, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,226,170,0.9)'; ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.arc(0, 0, 55, t, t + TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(-70, 0); ctx.lineTo(-46, 0); ctx.moveTo(46, 0); ctx.lineTo(70, 0); ctx.moveTo(0, -70); ctx.lineTo(0, -46); ctx.moveTo(0, 46); ctx.lineTo(0, 70); ctx.stroke();
    ctx.fillStyle = 'rgba(8,14,16,0.78)'; fillRR(ctx, -58, 74, 116, 18, 4, 'rgba(8,14,16,0.78)');
    ctx.fillStyle = '#c8f6ff'; ctx.font = FONT.mono(7.2, 800); ctx.textAlign = 'center'; ctx.fillText('ORBITAL TARGET', 0, 86);
    ctx.restore();
  }
  function drawGhost() {
    if (!G.placing || !G.hover.active || G.hover.type !== 'mouse') return;
    const def = BUILDINGS[G.placing];
    if (!def) return;
    const tx = Math.round(G.hover.x / TILE - def.size / 2), ty = Math.round(G.hover.y / TILE - def.size / 2);
    const check = canPlaceStructure(G.placing, tx, ty);
    const px = tx * TILE, py = ty * TILE, s = def.size * TILE;
    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = check.ok ? 'rgba(124,224,166,0.24)' : 'rgba(255,100,84,0.24)';
    ctx.fillRect(px, py, s, s);
    ctx.strokeStyle = check.ok ? '#9bf0bd' : '#ff9286'; ctx.lineWidth = 2; ctx.setLineDash([7, 5]); ctx.strokeRect(px + 1, py + 1, s - 2, s - 2); ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1;
    for (let i = 1; i < def.size; i++) { ctx.beginPath(); ctx.moveTo(px + i * TILE, py); ctx.lineTo(px + i * TILE, py + s); ctx.moveTo(px, py + i * TILE); ctx.lineTo(px + s, py + i * TILE); ctx.stroke(); }
    ctx.fillStyle = check.ok ? 'rgba(180,255,210,0.14)' : 'rgba(255,160,150,0.14)'; ctx.fillRect(px + 6, py + 6, s - 12, s - 12);
    ctx.fillStyle = check.ok ? '#d8ffe8' : '#ffd8d2'; ctx.font = FONT.mono(8, 800); ctx.textAlign = 'center';
    ctx.fillText(check.ok ? def.name.toUpperCase() : check.reason.toUpperCase(), px + s / 2, py - 6);
    ctx.restore();
  }
  function drawDragBox() {
    if (!G.drag || G.drag.type !== 'box' || !G.drag.moved) return;
    const x1 = Math.min(G.drag.startWorld.x, G.pointerWorld.x), x2 = Math.max(G.drag.startWorld.x, G.pointerWorld.x);
    const y1 = Math.min(G.drag.startWorld.y, G.pointerWorld.y), y2 = Math.max(G.drag.startWorld.y, G.pointerWorld.y);
    ctx.save(); ctx.fillStyle = 'rgba(143,208,255,0.1)'; ctx.strokeStyle = '#9fe0ff'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]);
    ctx.fillRect(x1, y1, x2 - x1, y2 - y1); ctx.strokeRect(x1 + 0.5, y1 + 0.5, x2 - x1, y2 - y1); ctx.restore();
  }
  function drawAttackCursor() {
    if (!G.attackMoveMode || !G.hover.active || G.hover.type !== 'mouse') return;
    ctx.save(); ctx.translate(G.hover.x, G.hover.y); ctx.strokeStyle = '#ffd58a'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-19, 0); ctx.lineTo(-7, 0); ctx.moveTo(7, 0); ctx.lineTo(19, 0); ctx.moveTo(0, -19); ctx.lineTo(0, -7); ctx.moveTo(0, 7); ctx.lineTo(0, 19); ctx.stroke();
    ctx.restore();
  }
  function drawWaterOverlay(camX, camY) {
    if (!MAP || !MAP.waterRects) return;
    const time = G.time;
    const lm = MAP.landmark;
    const lmx = lm ? lm.x * TILE : 0, lmy = lm ? lm.y * TILE : 0, lmw = lm ? lm.w * TILE : 0, lmh = lm ? lm.h * TILE : 0;
    ctx.save();
    for (const r of MAP.waterRects) {
      const px = r.x * TILE, py = r.y * TILE, pw = r.w * TILE, ph = r.h * TILE;
      if (px > camX + VIEW_W + 20 || py > camY + VIEW_H + 20 || px + pw < camX - 20 || py + ph < camY - 20) continue;
      ctx.save();
      ctx.beginPath(); ctx.rect(px, py, pw, ph);
      if (lm && px < lmx + lmw && px + pw > lmx && py < lmy + lmh && py + ph > lmy) ctx.rect(lmx, lmy, lmw, lmh);
      ctx.clip('evenodd');
      ctx.globalCompositeOperation = 'lighter';
      // broad slow moving light bands
      for (let i = 0; i < 7; i++) {
        const yy = py + (((i * 0.19 + 0.03) * ph + time * (5 + (i % 3) * 2)) % ph);
        const gr = ctx.createLinearGradient(0, yy - 22, 0, yy + 22);
        gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, `rgba(214,246,255,${0.03 + (i % 3) * 0.008})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gr; ctx.fillRect(px, yy - 22, pw, 44);
      }
      // drifting ripples
      const count = Math.min(42, Math.max(6, Math.floor((pw * ph) / 14000)));
      ctx.strokeStyle = 'rgba(232,250,255,1)'; ctx.lineWidth = 1.15; ctx.lineCap = 'round';
      for (let i = 0; i < count; i++) {
        const seed = i * 17.31 + 3.7;
        const bx = px + (((seed * 53.7 + time * (3 + (i % 4) * 1.7)) % pw) + pw) % pw;
        const by = py + ((seed * 31.9 + i * 47) % ph);
        const half = 5 + (i % 4) * 2;
        ctx.globalAlpha = 0.10 + 0.10 * (0.5 + 0.5 * Math.sin(time * 1.5 + i * 1.7));
        ctx.beginPath(); ctx.moveTo(bx - half, by); ctx.quadraticCurveTo(bx, by - 3, bx + half, by); ctx.stroke();
      }
      ctx.restore();
    }
    // shoreline: dark bank first, then animated surf
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(16,27,29,0.36)'; ctx.lineWidth = 7; ctx.globalAlpha = 1;
    for (const seg of MAP.shore || []) {
      const [ax, ay, bx, by] = seg;
      const mx = (ax + bx) / 2, my = (ay + by) / 2;
      if (lm && mx > lmx && mx < lmx + lmw && my > lmy && my < lmy + lmh) continue;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(236,246,236,0.25)'; ctx.lineWidth = 3; ctx.globalAlpha = 1;
    for (const seg of MAP.shore || []) {
      const [ax, ay, bx, by] = seg;
      const mx = (ax + bx) / 2, my = (ay + by) / 2;
      if (lm && mx > lmx && mx < lmx + lmw && my > lmy && my < lmy + lmh) continue;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (const seg of MAP.shore || []) {
      const [ax, ay, bx, by] = seg;
      const mx = (ax + bx) / 2, my = (ay + by) / 2;
      if (lm && mx > lmx && mx < lmx + lmw && my > lmy && my < lmy + lmh) continue;
      const horiz = ay === by;
      const sway = Math.sin(time * 1.9 + (ax + ay) * 0.017) * 2.6;
      ctx.strokeStyle = 'rgba(220,248,255,1)';
      ctx.globalAlpha = 0.20 + 0.10 * Math.sin(time * 2.2 + ax * 0.05 + ay * 0.04);
      ctx.lineWidth = 2.2; ctx.beginPath();
      if (horiz) { ctx.moveTo(ax, ay + sway); ctx.quadraticCurveTo(mx, ay + sway * 2.4, bx, by + sway); }
      else { ctx.moveTo(ax + sway, ay); ctx.quadraticCurveTo(ax + sway * 2.4, my, bx + sway, by); }
      ctx.stroke();
      ctx.globalAlpha *= 0.45; ctx.lineWidth = 6; ctx.stroke();
    }
    ctx.restore();
  }
  function drawCloudShadows() {
    if (!MAP) return;
    const t = G.time;
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const cx = (((0.12 + i * 0.36 + t * (0.006 + i * 0.0014)) % 1.3) - 0.15) * WORLD_W;
      const cy = (0.06 + i * 0.34 + Math.sin(t * 0.04 + i * 1.7) * 0.04) * WORLD_H;
      const rad = 330 + i * 70;
      const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      gr.addColorStop(0, 'rgba(8,13,20,0.15)'); gr.addColorStop(0.55, 'rgba(8,13,20,0.09)'); gr.addColorStop(1, 'rgba(8,13,20,0)');
      ctx.save(); ctx.translate(cx, cy); ctx.scale(1, 0.62); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, rad, 0, TAU); ctx.fill(); ctx.restore();
    }
    ctx.restore();
  }
  function applyBloom() {
    try {
      if (!bloomCanvas) {
        bloomCanvas = document.createElement('canvas'); bloomCanvas.width = 320; bloomCanvas.height = 180;
        bloomCtx = bloomCanvas.getContext('2d');
      }
      bloomCtx.clearRect(0, 0, 320, 180);
      bloomCtx.save();
      if ('filter' in bloomCtx) bloomCtx.filter = 'blur(4px) brightness(0.92) contrast(1.32) saturate(1.12)';
      bloomCtx.drawImage(canvas, 0, 0, 320, 180);
      bloomCtx.restore();
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (G.scene && G.scene.id === 'moscow') ? 0.12 : 0.19; ctx.imageSmoothingEnabled = true;
      ctx.drawImage(bloomCanvas, 0, 0, VIEW_W, VIEW_H);
      ctx.restore();
    } catch (_e) { /* bloom is cosmetic */ }
  }
  function drawSceneGrade(scene) {
    const cfg = {
      bay: { x: 0.12, y: 0.06, c: 'rgba(255,176,104,0.20)', b: 'rgba(20,16,28,0.10)' },
      mall: { x: 0.76, y: 0.14, c: 'rgba(150,186,214,0.14)', b: 'rgba(18,26,34,0.12)' },
      tinsel: { x: 0.84, y: 0.16, c: 'rgba(255,152,86,0.20)', b: 'rgba(38,20,30,0.10)' },
      paris: { x: 0.18, y: 0.22, c: 'rgba(196,164,238,0.16)', b: 'rgba(20,18,38,0.11)' },
      moscow: { x: 0.84, y: 0.12, c: 'rgba(158,194,255,0.18)', b: 'rgba(14,22,38,0.12)' },
    }[scene.id] || { x: 0.5, y: 0.2, c: 'rgba(255,255,255,0.08)', b: 'rgba(0,0,0,0.1)' };
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const gr = ctx.createRadialGradient(cfg.x * VIEW_W, cfg.y * VIEW_H, 12, cfg.x * VIEW_W, cfg.y * VIEW_H, VIEW_W * 0.9);
    gr.addColorStop(0, cfg.c); gr.addColorStop(0.55, cfg.c.replace(/[^,]+\)$/, '0.03)')); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.globalCompositeOperation = 'source-over';
    const bg = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    bg.addColorStop(0, 'rgba(0,0,0,0)'); bg.addColorStop(1, cfg.b);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.restore();
  }
  function drawWorld() {
    if (!MAP || !G.scene) {
      ctx.fillStyle = '#0a1114'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = 'rgba(240,220,180,0.3)'; ctx.font = FONT.disp(52, 700); ctx.textAlign = 'center'; ctx.fillText('CRIMSON PERIMETER', VIEW_W / 2, VIEW_H / 2);
      return;
    }
    const camX = Math.round(G.camera.x), camY = Math.round(G.camera.y);
    const shake = G.shake || 0;
    const shx = shake > 0 ? rand(-shake, shake) : 0, shy = shake > 0 ? rand(-shake, shake) : 0;
    ctx.save();
    ctx.fillStyle = '#0d1416'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.translate(-camX + shx, -camY + shy);
    ctx.drawImage(MAP.terrain, 0, 0);
    drawWaterOverlay(camX, camY);
    drawCloudShadows();
    drawDecals();
    drawOre();
    const visibleBuildings = G.buildings.filter((b) => !b.dead && b.left + b.w > camX - 40 && b.left < camX + VIEW_W + 40 && b.top + b.h > camY - 40 && b.top < camY + VIEW_H + 40);
    visibleBuildings.sort((a, b) => a.y - b.y);
    for (const b of visibleBuildings) drawBuilding(b);
    drawWrecks();
    drawRallyMarkers();
    drawObjectiveMarkers();
    const visibleUnits = G.units.filter((u) => !u.dead && u.x > camX - 50 && u.x < camX + VIEW_W + 50 && u.y > camY - 50 && u.y < camY + VIEW_H + 50);
    const groundUnits = visibleUnits.filter((u) => !u.def.flying).sort((a, b) => a.y - b.y);
    const airUnits = visibleUnits.filter((u) => u.def.flying).sort((a, b) => a.y - b.y);
    for (const u of groundUnits) drawUnit(u);
    for (const u of airUnits) drawUnit(u);
    drawProjectiles();
    drawEffects();
    drawGhost();
    drawDragBox();
    drawAttackCursor();
    drawSuperCursor();
    ctx.restore();
    if (G.state !== 'title') applyBloom();
    // atmosphere
    const th = G.scene.theme;
    if (th.haze) { ctx.save(); ctx.fillStyle = th.haze; ctx.fillRect(0, 0, VIEW_W, VIEW_H); ctx.restore(); }
    drawSceneGrade(G.scene);
    ctx.save();
    const vg = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.35, VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.38)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.restore();
    drawWeather();
    if (G.screenFlash > 0.01) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = hexOrRgba(G.screenFlashColor, Math.min(0.8, G.screenFlash * 0.8)); ctx.fillRect(0, 0, VIEW_W, VIEW_H); ctx.restore();
    }
    if (G.state === 'title') {
      ctx.save(); const g = ctx.createLinearGradient(0, 0, 0, VIEW_H); g.addColorStop(0, 'rgba(4,9,11,0.48)'); g.addColorStop(0.5, 'rgba(4,9,11,0.16)'); g.addColorStop(1, 'rgba(4,9,11,0.62)'); ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW_W, VIEW_H); ctx.restore();
    }
  }
  function drawMinimap() {
    mctx.clearRect(0, 0, minimap.width, minimap.height);
    if (!MAP) return;
    mctx.imageSmoothingEnabled = true;
    mctx.drawImage(MAP.minimapBase, 0, 0, minimap.width, minimap.height);
    const sx = minimap.width / WORLD_W, sy = minimap.height / WORLD_H;
    // ore glints
    mctx.fillStyle = 'rgba(255,202,106,0.75)';
    for (const o of G.ore) { if (o.amount > 0.5) { mctx.beginPath(); mctx.arc(o.x * sx, o.y * sy, 2.4, 0, TAU); mctx.fill(); } }
    // buildings
    for (const b of G.buildings) {
      if (b.dead) continue;
      mctx.fillStyle = b.owner === PLAYER ? (b.completed ? '#63b8ff' : 'rgba(99,184,255,0.45)') : (b.completed ? '#ff6a5b' : 'rgba(255,106,91,0.45)');
      mctx.fillRect(b.left * sx, b.top * sy, Math.max(2, b.w * sx), Math.max(2, b.h * sy));
      if (b.type === 'relay' || b.type === 'hq') { mctx.strokeStyle = 'rgba(255,232,190,0.8)'; mctx.lineWidth = 1; mctx.strokeRect(b.left * sx - 1, b.top * sy - 1, Math.max(3, b.w * sx) + 2, Math.max(3, b.h * sy) + 2); }
    }
    // units
    for (const u of G.units) {
      if (u.dead) continue;
      mctx.fillStyle = u.owner === PLAYER ? (u.def.flying ? '#9fe6ff' : '#d3f2ff') : (u.def.flying ? '#ffc0b4' : '#ffb4aa');
      if (u.def.flying) {
        mctx.save(); mctx.translate(u.x * sx, u.y * sy); mctx.rotate(Math.PI / 4); mctx.fillRect(-1.7, -1.7, 3.4, 3.4); mctx.restore();
        continue;
      }
      if (u.def.naval) { mctx.fillRect(u.x * sx - 2.2, u.y * sy - 1.2, 4.4, 2.6); continue; }
      const r = u.owner === PLAYER ? 1.7 : 1.8;
      mctx.beginPath(); mctx.arc(u.x * sx, u.y * sy, r, 0, TAU); mctx.fill();
    }
    // view rectangle
    const vx = G.camera.x * sx, vy = G.camera.y * sy, vw = VIEW_W * sx, vh = VIEW_H * sy;
    mctx.fillStyle = 'rgba(143,208,255,0.08)'; mctx.fillRect(vx, vy, vw, vh);
    mctx.strokeStyle = 'rgba(255,244,210,0.92)'; mctx.lineWidth = 1.4; mctx.strokeRect(vx + 0.5, vy + 0.5, vw, vh);
    mctx.fillStyle = 'rgba(255,244,210,0.9)'; mctx.fillRect(vx - 1, vy - 1, 3, 3); mctx.fillRect(vx + vw - 2, vy - 1, 3, 3); mctx.fillRect(vx - 1, vy + vh - 2, 3, 3); mctx.fillRect(vx + vw - 2, vy + vh - 2, 3, 3);
  }
  function draw() {
    drawWorld();
    drawMinimap();
  }


  // -------------------------------------------------------------------------
  // Mission select, guide, results and scene lifecycle
  // -------------------------------------------------------------------------
  function emblemSVG(kind) {
    const wrap = (body) => `<svg viewBox="0 0 220 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${body}</svg>`;
    if (kind === 'bridge') return wrap(`
      <path d="M0 72 Q22 66 44 72 T88 72 T132 72 T176 72 T220 72 V90 H0Z" fill="rgba(6,30,40,.85)"/>
      <path d="M0 79 Q24 75 48 79 T96 79 T144 79 T192 79 T220 79" fill="none" stroke="rgba(160,220,235,.45)" stroke-width="1.4"/>
      <path d="M0 62 H220" stroke="currentColor" stroke-width="4" opacity=".85"/>
      <path d="M0 66 H220" stroke="rgba(255,235,200,.7)" stroke-width="1.5" stroke-dasharray="12 8"/>
      <g stroke="currentColor" stroke-width="3" fill="none"><path d="M62 64 V28 M158 64 V28"/><path d="M62 30 Q80 48 110 58 M62 30 Q44 48 14 60 M158 30 Q140 48 110 58 M158 30 Q176 48 206 60"/></g>
      <g fill="rgba(255,236,200,.9)"><circle cx="62" cy="25" r="3"/><circle cx="158" cy="25" r="3"/><circle cx="110" cy="12" r="2.5" opacity=".7"/></g>
      <path d="M28 26 L40 21 L40 31Z" fill="rgba(255,225,180,.55)"/><circle cx="184" cy="20" r="9" fill="rgba(255,225,170,.25)"/>`);
    if (kind === 'obelisk') return wrap(`
      <rect x="0" y="24" width="220" height="66" fill="rgba(40,52,46,.45)"/>
      <ellipse cx="80" cy="67" rx="56" ry="11" fill="rgba(40,90,115,.85)" stroke="rgba(190,225,240,.35)" stroke-width="1.4"/>
      <ellipse cx="80" cy="67" rx="36" ry="6" fill="none" stroke="rgba(180,225,245,.35)" stroke-width="1"/>
      <path d="M62 62 L66 19 L70 62Z" fill="rgba(250,242,220,.92)"/><path d="M66 19 L71 14 L75 20 L70 62Z" fill="rgba(180,170,145,.8)"/>
      <path d="M40 64 Q66 55 96 64" fill="none" stroke="rgba(255,238,200,.65)" stroke-width="1.3"/>
      <g transform="translate(154 34)"><rect x="-34" y="4" width="68" height="34" fill="rgba(220,212,190,.9)"/><rect x="-25" y="10" width="50" height="28" fill="rgba(246,238,216,.85)"/><path d="M-24 8 A24 24 0 0 1 24 8Z" fill="rgba(200,194,174,.95)"/><path d="M-16 8 A16 22 0 0 1 16 8Z" fill="rgba(238,230,208,.8)"/><rect x="-1.5" y="-20" width="3" height="28" fill="rgba(220,210,185,.9)"/><path d="M2 -20 L16 -15 L2 -10Z" fill="currentColor"/></g>
      <g fill="rgba(255,225,160,.8)"><circle cx="34" cy="36" r="1.5"/><circle cx="44" cy="30" r="1"/><circle cx="108" cy="34" r="1.4"/><circle cx="118" cy="42" r="1"/></g>
      <path d="M0 52 H220" stroke="rgba(255,238,200,.18)" stroke-width="1"/>`);
    if (kind === 'reel') return wrap(`
      <circle cx="48" cy="38" r="27" fill="rgba(226,178,100,.9)"/><circle cx="48" cy="38" r="21" fill="none" stroke="rgba(50,44,36,.7)" stroke-width="2"/>
      <g fill="rgba(35,32,28,.88)"><circle cx="48" cy="19" r="5"/><circle cx="65" cy="28" r="5"/><circle cx="65" cy="47" r="5"/><circle cx="48" cy="57" r="5"/><circle cx="31" cy="47" r="5"/><circle cx="31" cy="28" r="5"/></g><circle cx="48" cy="38" r="5" fill="rgba(90,66,36,.9)"/>
      <path d="M152 80 Q158 48 147 22" fill="none" stroke="rgba(110,86,56,.9)" stroke-width="4"/>
      <g fill="rgba(110,150,90,.85)"><path d="M147 22 Q120 18 108 34 Q130 30 147 22Z"/><path d="M147 22 Q170 10 190 24 Q166 26 147 22Z"/><path d="M147 22 Q144 4 128 0 Q140 14 147 22Z"/><path d="M147 22 Q168 34 188 40 Q168 22 147 22Z"/></g>
      <path d="M0 80 H220" stroke="rgba(255,230,180,.35)" stroke-width="1"/><path d="M196 26 L206 22 L206 30Z" fill="currentColor"/><circle cx="196" cy="26" r="5" fill="rgba(255,230,170,.5)"/>`);
    if (kind === 'tower') return wrap(`
      <path d="M0 78 Q40 70 82 78 T164 78 T220 78 V90 H0Z" fill="rgba(20,36,48,.75)"/>
      <g stroke="currentColor" stroke-width="2.6" fill="none"><path d="M110 0 L70 78 M110 0 L150 78"/><path d="M84 58 H136 M91 44 H129 M97 30 H123 M102 16 H118"/><path d="M84 58 L136 44 M136 58 L84 44 M91 44 L123 30 M123 44 L91 30 M97 30 L118 16 M118 30 L97 16"/></g>
      <circle cx="110" cy="60" r="5" fill="currentColor"/><path d="M110 0 V-0" stroke="rgba(255,235,190,.8)" stroke-width="2"/>
      <path d="M0 80 H220" stroke="rgba(170,215,235,.35)" stroke-width="1"/><circle cx="184" cy="18" r="8" fill="rgba(255,234,190,.35)"/><g fill="rgba(255,230,180,.65)"><circle cx="28" cy="58" r="1.6"/><circle cx="40" cy="68" r="1.2"/><circle cx="192" cy="50" r="1.4"/></g>`);
    return wrap(`
      <path d="M0 80 Q40 75 80 80 T160 80 T220 80 V90 H0Z" fill="rgba(232,240,247,.28)"/>
      <g><rect x="52" y="50" width="86" height="28" fill="rgba(186,170,145,.9)"/><path d="M46 52 H144 V58 H46Z" fill="rgba(122,48,40,.95)"/>
      <g><circle cx="62" cy="38" r="15" fill="rgba(206,158,76,.95)"/><circle cx="92" cy="30" r="20" fill="rgba(98,158,154,.95)"/><circle cx="124" cy="36" r="16" fill="rgba(176,86,72,.95)"/><circle cx="110" cy="50" r="12" fill="rgba(190,150,74,.95)"/><circle cx="142" cy="52" r="10" fill="rgba(120,150,100,.95)"/></g>
      <g stroke="rgba(255,228,170,.9)" stroke-width="2"><path d="M62 19 V8 M92 10 V-2 M124 20 V10 M110 38 V28 M142 42 V32"/></g>
      <g fill="rgba(255,224,160,.9)"><circle cx="62" cy="7" r="2"/><circle cx="92" cy="-3" r="2"/><circle cx="124" cy="9" r="2"/><circle cx="110" cy="27" r="1.8"/><circle cx="142" cy="31" r="1.6"/></g>
      <g fill="rgba(255,255,255,.75)"><circle cx="26" cy="22" r="1.7"/><circle cx="38" cy="42" r="1.2"/><circle cx="18" cy="54" r="1"/><circle cx="178" cy="16" r="1.6"/><circle cx="196" cy="34" r="1.3"/><circle cx="170" cy="50" r="1"/><circle cx="56" cy="12" r="1.1"/></g></g>`);
  }
  function starHTML(n) {
    let out = '';
    for (let i = 1; i <= 5; i++) out += i <= n ? '★' : '<span class="dim">★</span>';
    return out;
  }
  function refreshMissionCards() {
    if (!unlockedScene(currentSceneSelection)) currentSceneSelection = 0;
    const grid = $id('missionGrid');
    grid.innerHTML = SCENES.map((scene, i) => {
      const unlocked = unlockedScene(i);
      const cleared = !!SAVE.missionsCleared[i];
      const best = SAVE.bestTimes[scene.id];
      const sel = i === currentSceneSelection;
      return `<button type="button" class="mission-card${unlocked ? '' : ' locked'}" data-scene="${i}" aria-pressed="${sel}" ${unlocked ? '' : 'disabled'} style="--ac:${scene.accent}">
        <span class="mcard-art" style="background:linear-gradient(135deg,#122228 0%, ${scene.accent} 160%);color:${scene.accent}">${emblemSVG(scene.emblem)}<span class="mcard-num">OP ${String(scene.n).padStart(2, '0')}</span><span class="mcard-state${unlocked ? '' : ' locked'}">${cleared ? 'CLEARED' : unlocked ? 'READY' : 'LOCKED'}</span></span>
        <span class="mcard-body"><span class="mcard-kicker">${scene.region}</span><strong class="mcard-title">${scene.name}</strong><span class="mcard-place">${scene.place}</span><span class="mcard-stars">${starHTML(scene.stars)}</span><span class="mcard-best${best ? '' : ' none'}">${best ? 'BEST ' + fmtDuration(best) : cleared ? 'CLEARED' : 'NO RECORD'}</span></span>
      </button>`;
    }).join('');
    updateMissionSummary(currentSceneSelection);
  }
  function updateMissionSummary(i) {
    const s = SCENES[i];
    if (!s) return;
    const best = SAVE.bestTimes[s.id];
    $id('sumTitle').textContent = s.name;
    $id('sumStars').innerHTML = starHTML(s.stars);
    $id('sumPlace').textContent = `${s.place} · ${s.region}`;
    $id('sumDesc').textContent = s.desc;
    $id('sumObjective').textContent = s.objective;
    $id('sumBrief').textContent = s.brief;
    $id('sumHints').innerHTML = s.hints.map((h) => `<li>${h}</li>`).join('');
    $id('sumBest').textContent = best ? `Best time ${fmtDuration(best)}` : 'No best time yet';
    $id('sumDifficulty').textContent = `Difficulty · ${s.difficulty}`;
    const startBtn = $id('missionStart');
    const unlocked = unlockedScene(i);
    startBtn.disabled = !unlocked;
    startBtn.textContent = unlocked ? `Deploy · ${s.name}` : 'Locked';
  }
  function selectSceneForDialog(i) {
    if (!unlockedScene(i) || !SCENES[i]) return;
    currentSceneSelection = i;
    refreshMissionCards();
  }
  function openMissions() {
    if (guideDialog.open || missionDialog.open) return;
    if (G.state !== 'title') return;
    refreshMissionCards();
    updateUiMode();
    missionDialog.showModal();
    updateUiMode();
    const startBtn = $id('missionStart');
    if (!startBtn.disabled) setTimeout(() => { if (missionDialog.open) startBtn.focus({ preventScroll: true }); }, 30);
  }
  function openGuide(origin) {
    if (guideDialog.open) return;
    A.ensure();
    guideOrigin = origin || 'game';
    G.keys.clear();
    guideDialog.showModal();
    updateUiMode();
  }
  function closeGuide() { if (guideDialog.open) guideDialog.close('done'); }
  function hideTitlePromptIfNeeded() {
    const show = G.state === 'title' && !missionDialog.open && !guideDialog.open;
    titlePrompt.hidden = !show;
  }
  function closeMissionDialogForStart() {
    suppressMissionCloseUntil = performance.now() + 500;
    if (missionDialog.open) missionDialog.close('start');
    if (guideDialog.open) { guideOrigin = null; guideDialog.close('start'); }
  }
  function goToTitleAndOpenMissions(initial) {
    G.state = 'title'; G.paused = false; G.result = null; G.placing = null; G.attackMoveMode = false; G.drag = null; G.keys.clear();
    resultOverlay.hidden = true; pauseOverlay.hidden = true;
    currentSceneSelection = clamp(SAVE.lastScene || 0, 0, SCENES.length - 1);
    initWorld(currentSceneSelection);
    G.state = 'title';
    updateUiMode();
    openMissions();
  }
  function prepareTitle(index) {
    index = clamp(Number(index) || 0, 0, SCENES.length - 1);
    initWorld(index);
    G.state = 'title';
    currentSceneSelection = index;
    updateUiMode();
    updateTitlePrompt();
    updateMissionSummaryIfOpen();
    syncAmbience();
  }
  function updateMissionSummaryIfOpen() { if (missionDialog.open) refreshMissionCards(); }
  function updateTitlePrompt() { titlePrompt.hidden = !(G.state === 'title' && !missionDialog.open && !guideDialog.open); }
  function initWorld(index) {
    const speed = SAVE.speed || 1;
    G = createState();
    G.speed = speed;
    G.sceneIndex = index;
    G.scene = SCENES[index];
    G.credits = G.scene.startCredits;
    G.tab = G.scene.startTab || 'base';
    G.time = 0;
    MAP = makeMap(G.scene);
    G.ore = G.scene.ore.map(([tx, ty, amount]) => {
      const rng = mulberry32(hashStr(G.scene.id + ':' + tx + ',' + ty));
      const crystals = [];
      for (let i = 0; i < 13; i++) {
        const a = rng() * TAU, r = Math.sqrt(rng()) * ORE_RADIUS * TILE * 0.8;
        crystals.push({ dx: Math.cos(a) * r, dy: Math.sin(a) * r, size: 4 + rng() * 6.5, rot: rng() * TAU, tone: rng() < 0.33 ? '#ffd27a' : rng() < 0.5 ? '#e8a94f' : '#ffc06a' });
      }
      return { x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2, amount, max: amount, crystals };
    });
    // starting bases
    placeStartingBuildings(PLAYER, G.scene.playerBuildings);
    placeStartingBuildings(ENEMY, G.scene.enemyBuildings);
    if (G.scene.relayPositions) for (const [x, y] of G.scene.relayPositions) spawnBuilding('relay', ENEMY, x, y, { completed: true });
    // starting harvesters for completed refineries
    for (const b of G.buildings.slice()) if (b.owner === PLAYER && b.type === 'refinery' && b.completed) spawnHarvesterFor(b);
    spawnPlayerArmy();
    spawnEnemyGuards();
    queueEnemyWaves();
    queueReinforcements();
    G.lowPowerPrev = powerStats(PLAYER).low;
    clearComms();
    initWeather(G.scene);
    const hq = playerHq();
    const anchor = BASE_ANCHOR[PLAYER];
    if (hq) centerCamera(hq.x, hq.y, 0.52); else centerCamera((anchor.x + 7) * TILE, (anchor.y + 6) * TILE, 0.52);
    clearDeckDom();
    updateTitlePrompt();
  }
  function placeStartingBuildings(owner, list) {
    const counts = {};
    for (const type of list || []) {
      const idxN = counts[type] || 0; counts[type] = idxN + 1;
      const pos = layoutFor(owner, type, idxN);
      if (!pos) continue;
      // Skip if overlapping (defensive). Water structures need open water, everything else open land.
      const waterOnly = !!BUILDINGS[type].waterOnly;
      let blocked = false;
      for (let y = pos.ty; y < pos.ty + pos.h; y++) for (let x = pos.tx; x < pos.tx + pos.w; x++) {
        if (!inMap(x, y)) { blocked = true; continue; }
        if (waterOnly) { if (!isWaterTile(x, y) || G.buildBlock[idx(x, y)] !== 0) blocked = true; }
        else if (!isWalkable(x, y)) blocked = true;
      }
      if (blocked) continue;
      spawnBuilding(type, owner, pos.tx, pos.ty, { completed: true });
    }
  }

  function startMission(index) {
    if (!SCENES[index] || !unlockedScene(index)) { showToast('Clear the previous front to unlock this one.', 'warn'); return; }
    A.ensure();
    A.startMusic();
    closeMissionDialogForStart();
    initWorld(index);
    G.state = 'playing';
    G.paused = false;
    G.result = null;
    G.time = 0;
    G.started = true;
    SAVE.lastScene = index;
    persist();
    currentSceneSelection = index;
    clearDeckDom();
    buildDeck();
    updateUiMode();
    updateHud(true);
    showToast(`OP ${String(SCENES[index].n).padStart(2, '0')} · ${SCENES[index].objective.toUpperCase()}`, '', 3600);
    pushComms(`${SCENES[index].name} — ${SCENES[index].objective}. ${SCENES[index].difficulty} front.`, 'info', { tag: 'HQ', ms: 6200, sfx: false });
    canvas.focus({ preventScroll: true });
    A.sfx('select');
    syncAmbience();
  }
  function retryMission() { const i = G.result ? G.result.sceneIndex : G.sceneIndex; startMission(i); }
  function nextMission() {
    const i = G.result ? G.result.sceneIndex + 1 : G.sceneIndex + 1;
    if (i < SCENES.length && unlockedScene(i)) startMission(i);
    else showToast('No further front is available.', 'warn');
  }
  function returnToMissionsFromGame() {
    resultOverlay.hidden = true; pauseOverlay.hidden = true;
    G.state = 'title'; G.paused = false; G.result = null; G.placing = null; G.attackMoveMode = false; G.drag = null; G.keys.clear();
    currentSceneSelection = clamp(SAVE.lastScene || 0, 0, SCENES.length - 1);
    initWorld(currentSceneSelection);
    G.state = 'title';
    updateUiMode();
    openMissions();
  }
  function togglePause(force) {
    if (G.state !== 'playing') return;
    const next = force == null ? !G.paused : !!force;
    if (next === G.paused) return;
    G.paused = next;
    G.keys.clear();
    G.drag = null;
    if (next) G.attackMoveMode = false;
    updateUiMode();
    A.sfx('click');
    if (!next) canvas.focus({ preventScroll: true });
  }

  function showResult(res) {
    $id('resultKicker').textContent = res.kind === 'victory' ? 'OPERATION COMPLETE' : 'OPERATION FAILED';
    const title = $id('resultTitle');
    title.textContent = res.kind === 'victory' ? 'VICTORY' : 'DEFEAT';
    title.className = res.kind === 'victory' ? 'win' : 'loss';
    let sub;
    if (res.kind === 'victory') {
      sub = `${res.sceneName} — ${res.place} is yours.` + (res.newBest ? ' New best time.' : '') + (res.hasNext ? ' The next front is unlocked.' : ' The last front has fallen.');
    } else {
      sub = `Your Command Post fell at ${res.place}. The Directorate holds the field — regroup and try again.`;
    }
    $id('resultSub').textContent = sub;
    $id('resultStats').innerHTML = [
      ['TIME', fmtTime(res.stats.time || res.time)],
      ['UNITS BUILT', res.stats.built],
      ['TARGETS DOWN', res.stats.kills],
      ['UNITS LOST', res.stats.lost],
    ].map(([l, v]) => `<div class="rstat"><span>${l}</span><b>${v}</b></div>`).join('');
    const actions = [];
    if (res.kind === 'victory' && res.hasNext) actions.push({ act: 'next', label: 'Next Front', primary: true });
    actions.push({ act: 'retry', label: 'Retry Mission', primary: res.kind !== 'victory' || !res.hasNext });
    actions.push({ act: 'missions', label: 'Mission Select' });
    $id('resultActions').innerHTML = actions.map((a) => `<button type="button" class="btn${a.primary ? ' btn-gold' : ''}" data-result-action="${a.act}">${a.label}</button>`).join('');
  }
  function handleResultAction(act) {
    if (act === 'next') nextMission();
    else if (act === 'retry') retryMission();
    else if (act === 'missions') returnToMissionsFromGame();
  }
  function updateSpeedButtons() {
    const root = document.querySelectorAll('[data-speed]');
    root.forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.speed) === Number(G.speed) ? 'true' : 'false'));
  }
  function setSpeed(value) {
    if (!SPEEDS.some((s) => s.value === value)) return;
    if (G.speed === value) return;
    G.speed = value;
    SAVE.speed = value;
    persist();
    updateSpeedButtons();
    const item = SPEEDS.find((s) => s.value === value);
    showToast(`Speed ${item ? item.label : value}`, '', 900);
    A.ensure(); A.sfx('click');
  }
  function cycleSpeed(dir) {
    const idxN = SPEEDS.findIndex((s) => s.value === G.speed);
    const next = clamp((idxN < 0 ? 1 : idxN) + dir, 0, SPEEDS.length - 1);
    setSpeed(SPEEDS[next].value);
  }
  function showToast(text, tone, ms) {
    if (!toastEl) return;
    toastEl.textContent = text;
    toastEl.className = 'toast show' + (tone ? ' ' + tone : '');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.classList.remove('show'); }, ms == null ? 2200 : ms);
  }
  function updateUiMode() {
    const inGame = G.state === 'playing' || G.state === 'result';
    hudTop.hidden = !inGame;
    commandDeck.hidden = !inGame;
    pauseOverlay.hidden = !(G.state === 'playing' && G.paused);
    resultOverlay.hidden = G.state !== 'result';
    document.body.classList.toggle('in-game', inGame);
    document.body.classList.toggle('resulting', G.state === 'result');
    document.body.classList.toggle('paused', !!(G.state === 'playing' && G.paused));
    const pauseBtn = document.querySelector('[data-action="pause"]');
    if (pauseBtn) { pauseBtn.textContent = G.paused ? 'Resume' : 'Pause'; pauseBtn.setAttribute('aria-pressed', G.paused ? 'true' : 'false'); }
    if (!inGame) document.body.classList.remove('building-selected');
    updateSpeedButtons();
    updateTitlePrompt();
    updateSuperPrompt();
  }
  function updateSuperPrompt() {
    const el = $id('superPrompt');
    if (!el) return;
    if (!G || G.state !== 'playing' || G.paused || anyDialogOpen()) { el.hidden = true; if (G) G.superTargeting = null; return; }
    if (G.superTargeting) {
      const sb = G.buildings.find((b) => b.id === G.superTargeting && !b.dead && b.chargeReady && b.owner === PLAYER);
      if (!sb) G.superTargeting = null;
    }
    const b = playerSuperweapon();
    if (!b) { el.hidden = true; return; }
    el.hidden = false;
    const armed = G.superTargeting === b.id;
    el.classList.toggle('armed', armed);
    el.classList.toggle('pulse', !armed);
    const kicker = el.querySelector('.sp-kicker');
    if (kicker) kicker.textContent = armed ? 'TARGETING · G / ESC / RIGHT-CLICK CANCELS' : 'SUPERWEAPON READY';
    const txt = $id('superPromptText');
    if (txt) txt.textContent = armed ? 'ORBITAL LANCE — TAP / CLICK TARGET' : 'ORBITAL LANCE — TAP / CLICK TO TARGET';
  }
  function armSuperweapon(force) {
    if (!G || G.state !== 'playing' || G.paused || anyDialogOpen()) return;
    const b = playerSuperweapon();
    if (!b) { if (!force) showToast('No superweapon ready — build and charge an Orbital Lance', 'warn', 1900); return; }
    const armed = G.superTargeting === b.id;
    if (armed || force === false) {
      G.superTargeting = null; updateSuperPrompt();
      if (armed) { showToast('Targeting cancelled', '', 1200); A.sfx('click'); }
      return;
    }
    G.superTargeting = b.id; G.placing = null; G.attackMoveMode = false;
    updateItemStates(); updateCmdButtons(); updateSuperPrompt(); A.sfx('click');
    showToast('Orbital Lance armed — choose a target. Right-click or Esc cancels.', '', 2700);
  }


  // -------------------------------------------------------------------------
  // Selection, commands, HUD and the command deck
  // -------------------------------------------------------------------------
  function selectedUnits() { return G.units.filter((u) => u.selected && !u.dead); }
  function selectedCombatUnits() {
    if (G.selection.buildingId) return [];
    return G.units.filter((u) => u.owner === PLAYER && u.selected && !u.dead && !u.def.support);
  }
  function syncSelection() {
    for (const u of G.units) u.selected = G.selection.unitIds.has(u.id);
    for (const b of G.buildings) b.selected = b.id === G.selection.buildingId;
  }
  function pruneSelection() {
    for (const id of Array.from(G.selection.unitIds)) if (!G.units.some((u) => u.id === id && !u.dead)) G.selection.unitIds.delete(id);
    if (G.selection.buildingId && !G.buildings.some((b) => b.id === G.selection.buildingId && !b.dead)) G.selection.buildingId = null;
    syncSelection();
  }
  function clearSelection() {
    G.selection.unitIds.clear(); G.selection.buildingId = null; syncSelection();
    updateHud();
  }
  function selectHit(hit, additive) {
    if (!hit) return;
    if (hit.kind === 'unit') {
      G.selection.buildingId = null;
      if (additive) {
        if (G.selection.unitIds.has(hit.entity.id)) G.selection.unitIds.delete(hit.entity.id); else G.selection.unitIds.add(hit.entity.id);
      } else {
        G.selection.unitIds.clear(); G.selection.unitIds.add(hit.entity.id);
      }
      A.sfx('select');
    } else {
      if (!additive) G.selection.unitIds.clear();
      G.selection.buildingId = hit.entity.id;
      A.sfx('select');
    }
    G.attackMoveMode = false;
    syncSelection();
    updateHud();
  }
  function boxSelect(x1, y1, x2, y2, additive) {
    const left = Math.min(x1, x2), right = Math.max(x1, x2), top = Math.min(y1, y2), bottom = Math.max(y1, y2);
    if (!additive) { G.selection.unitIds.clear(); G.selection.buildingId = null; }
    let count = 0;
    for (const u of G.units) {
      if (u.dead || u.owner !== PLAYER || u.def.support) continue;
      if (u.x >= left && u.x <= right && u.y >= top && u.y <= bottom) { G.selection.unitIds.add(u.id); count++; }
    }
    syncSelection();
    if (count) A.sfx('select');
    updateHud();
  }
  function selectAllArmy() {
    if (G.state !== 'playing' || G.paused) return;
    G.selection.buildingId = null;
    G.selection.unitIds.clear();
    for (const u of G.units) if (!u.dead && u.owner === PLAYER && !u.def.support) G.selection.unitIds.add(u.id);
    syncSelection();
    const n = G.selection.unitIds.size;
    showToast(n ? `${n} combat units selected` : 'No combat units yet', n ? '' : 'warn', 1200);
    A.sfx(n ? 'select' : 'deny');
    updateHud();
  }
  function formationTargets(cx, cy, units, mode = 'land') {
    const n = units.length;
    const spacing = mode === 'air' ? 40 : 36;
    const cols = Math.max(1, Math.ceil(Math.sqrt(n)));
    const rows = Math.max(1, Math.ceil(n / cols));
    const out = [];
    let baseX = cx, baseY = cy;
    if (mode === 'water') {
      const wt = nearestWater(Math.floor(cx / TILE), Math.floor(cy / TILE), 12) || nearestWater(Math.floor(cx / TILE), Math.floor(cy / TILE), 40);
      if (!wt) return out;
      baseX = wt.tx * TILE + TILE / 2; baseY = wt.ty * TILE + TILE / 2;
    }
    let idxN = 0;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols && idxN < n; c++, idxN++) {
      const tx = baseX + (c - (cols - 1) / 2) * spacing;
      const ty = baseY + (r - (rows - 1) / 2) * spacing;
      if (mode === 'air') { out.push({ x: clamp(tx, 10, WORLD_W - 10), y: clamp(ty, 10, WORLD_H - 10) }); continue; }
      if (mode === 'water') {
        const wt = nearestWater(Math.floor(tx / TILE), Math.floor(ty / TILE), 8) || nearestWater(Math.floor(cx / TILE), Math.floor(cy / TILE), 40);
        if (wt) out.push({ x: wt.tx * TILE + TILE / 2, y: wt.ty * TILE + TILE / 2 });
        continue;
      }
      const wt = nearestWalkable(Math.floor(tx / TILE), Math.floor(ty / TILE), 6);
      if (wt) out.push({ x: wt.tx * TILE + TILE / 2, y: wt.ty * TILE + TILE / 2 });
      else out.push({ x: clamp(cx, 8, WORLD_W - 8), y: clamp(cy, 8, WORLD_H - 8) });
    }
    return out;
  }
  function issueMove(x, y, attackMove) {
    if (G.state !== 'playing' || G.paused) return;
    const units = selectedCombatUnits();
    if (!units.length) {
      if (selectedUnits().some((u) => u.def.support)) showToast('Harvesters work automatically — they do not take orders.', '', 1800);
      else { showToast('Select combat units first — press F for all army', 'warn', 1600); A.sfx('deny'); }
      return;
    }
    x = clamp(x, 8, WORLD_W - 8); y = clamp(y, 8, WORLD_H - 8);
    const groups = { land: [], air: [], naval: [] };
    for (const u of units) groups[unitDomain(u.def)].push(u);
    let assigned = 0;
    for (const mode of ['land', 'air', 'naval']) {
      const group = groups[mode];
      if (!group.length) continue;
      const spots = formationTargets(x, y, group, mode);
      if (!spots.length) continue;
      const ordered = group.slice().sort((a, b) => dist(a.x, a.y, x, y) - dist(b.x, b.y, x, y));
      ordered.forEach((u, i) => {
        const spot = spots[Math.min(i, spots.length - 1)];
        setOrder(u, { type: attackMove ? 'attackMove' : 'move', x: spot.x, y: spot.y });
        assigned++;
      });
    }
    if (!assigned) { showToast('No navigable destination for those units', 'warn', 1700); A.sfx('deny'); return; }
    addEffect('ring', x, y, { r: 8, r1: 32, life: 0.42, maxLife: 0.42, color: attackMove ? '#ffd08a' : '#9fe4ff' });
    addEffect('flash', x, y, { r: 12, life: 0.14, maxLife: 0.14, color: attackMove ? '#ffe0a8' : '#c8f1ff' });
    G.attackMoveMode = false;
    updateCmdButtons();
    A.sfx('move');
  }
  function issueAttack(target) {
    if (G.state !== 'playing' || G.paused) return;
    const all = selectedCombatUnits();
    if (!all.length) { showToast('Select combat units first', 'warn', 1500); A.sfx('deny'); return; }
    const units = all.filter((u) => canAttackTarget(u.def, target));
    if (!units.length) {
      const air = target.kind === 'unit' && target.def.flying;
      showToast(air ? 'No anti-air units selected — use Rocket Troopers, Lancers, Rocket Batteries, Kestrels, Destroyers or an Arc Pylon.' : 'Those units cannot attack that target', 'warn', 2400);
      A.sfx('deny');
      return;
    }
    for (const u of units) setOrder(u, { type: 'attack', target });
    const tc = entityCenter(target);
    addEffect('ring', tc.x, tc.y, { r: 10, r1: 34, life: 0.42, maxLife: 0.42, color: '#ff9d8d' });
    G.attackMoveMode = false;
    updateCmdButtons();
    A.sfx('move');
  }
  function stopSelected() {
    if (G.state !== 'playing' || G.paused) return;
    const units = selectedCombatUnits();
    if (!units.length) { showToast('No combat units selected', 'warn', 1200); A.sfx('deny'); return; }
    for (const u of units) { setOrder(u, { type: 'idle' }); }
    A.sfx('click');
    showToast('Hold position', '', 1000);
  }
  function toggleAttackMove(force) {
    if (G.state !== 'playing' || G.paused) return;
    const next = force == null ? !G.attackMoveMode : !!force;
    if (next) {
      if (!selectedCombatUnits().length) { showToast('Select combat units first — press F for all army', 'warn', 1700); A.sfx('deny'); return; }
      if (G.placing) cancelPlacement();
      G.attackMoveMode = true;
      showToast('Attack-move armed — click / tap a destination or enemy', '', 2200);
    } else {
      G.attackMoveMode = false;
    }
    updateCmdButtons();
    A.sfx('click');
    updateHud();
  }
  function updateCmdButtons() {
    const btn = document.querySelector('[data-cmd="attackmove"]');
    if (btn) btn.setAttribute('aria-pressed', G.attackMoveMode ? 'true' : 'false');
    const rep = document.querySelector('[data-cmd="repair"]');
    const ob = selectedOwnBuilding();
    if (rep) rep.setAttribute('aria-pressed', ob && ob.repairing ? 'true' : 'false');
  }

  let itemButtons = [];
  function clearDeckDom() {
    const grid = $id('itemGrid'); if (grid) grid.innerHTML = '';
    itemButtons = [];
    const ps = $id('prodStatus'); if (ps) ps.textContent = '';
  }
  function updateTabs() {
    document.querySelectorAll('.tab-btn').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === G.tab ? 'true' : 'false'));
  }
  function buildDeck() {
    updateTabs();
    rebuildItemGrid();
    updateCmdButtons();
  }
  function tabDefs(tab) {
    const g = BUILD_GROUPS.find((x) => x.id === tab);
    if (!g) return [];
    return g.items.map((type) => BUILDINGS[type]
      ? { kind: 'structure', type, def: BUILDINGS[type] }
      : { kind: 'unit', type, def: UNITS[type] }).filter((it) => !!it.def);
  }
  function rebuildItemGrid() {
    const grid = $id('itemGrid');
    if (!grid || !G.scene) return;
    const items = tabDefs(G.tab);
    grid.innerHTML = items.map((it, i) => {
      const def = it.def;
      let role;
      if (it.kind === 'structure') {
        if (def.power > 0) role = `PWR +${def.power}`;
        else if (def.power < 0) role = `PWR ${def.power}`;
        else role = 'COMMAND';
        if (def.defense) role = 'DEFENCE';
        if (def.superweapon) role = 'SUPERWEAPON';
        if (def.roleLabel) role = def.roleLabel.toUpperCase();
      } else role = def.role.toUpperCase();
      return `<button type="button" class="item-btn" data-kind="${it.kind}" data-type="${it.type}" title="${def.desc.replace(/"/g, '&quot;')}" aria-label="${def.name} — $${def.cost} — ${def.desc.replace(/"/g, '&quot;')}">
        <span class="item-top"><span class="item-icon">${def.icon}</span><span class="item-name">${def.name}</span></span>
        <span class="item-meta"><span class="item-cost">${def.cost ? '$' + def.cost : 'FREE'}</span><span class="item-role">${role}</span></span>
        <span class="item-lock"></span><span class="item-progress"></span><span class="item-queue" style="display:none"></span><span class="item-hotkey">${BUILD_KEYS[i] || ''}</span>
      </button>`;
    }).join('');
    itemButtons = Array.from(grid.querySelectorAll('.item-btn')).map((el) => ({
      el, kind: el.dataset.kind, type: el.dataset.type,
      lockEl: el.querySelector('.item-lock'), costEl: el.querySelector('.item-cost'),
      progEl: el.querySelector('.item-progress'), queueEl: el.querySelector('.item-queue'), hotEl: el.querySelector('.item-hotkey'),
    }));
    updateItemStates();
  }
  function setTab(tab) {
    if (!BUILD_GROUPS.some((g) => g.id === tab)) return;
    G.tab = tab;
    updateTabs();
    rebuildItemGrid();
    A.sfx('click');
  }
  function updateItemStates() {
    if (!G || !G.scene) return;
    const low = powerStats(PLAYER).low;
    for (const it of itemButtons) {
      let lock = '';
      if (it.kind === 'structure') {
        lock = structureLockReason(it.type);
        it.el.classList.toggle('locked', !!lock);
        it.el.setAttribute('aria-pressed', G.placing === it.type ? 'true' : 'false');
        it.el.classList.toggle('queued', false);
        it.lockEl.textContent = lock;
        it.queueEl.style.display = 'none';
        it.progEl.style.width = '0%';
        it.el.classList.toggle('insufficient', G.credits < BUILDINGS[it.type].cost);
      } else {
        lock = unitLockReason(it.type);
        const cat = unitCategory(it.type);
        const q = G.prod[cat];
        const count = q.queue.filter((i) => i.type === it.type).length;
        const active = q.queue.length && q.queue[0].type === it.type && !!producerFor(cat);
        it.el.classList.toggle('locked', !!lock);
        it.el.classList.toggle('queued', count > 0);
        it.el.classList.toggle('insufficient', G.credits < UNITS[it.type].cost && count === 0);
        it.lockEl.textContent = lock;
        it.queueEl.textContent = count > 0 ? '×' + count : '';
        it.queueEl.style.display = count > 0 ? 'block' : 'none';
        it.progEl.style.width = active ? Math.round(clamp(q.progress, 0, 1) * 100) + '%' : '0%';
        it.el.removeAttribute('aria-pressed');
      }
    }
    const parts = [];
    const catLabels = { infantry: 'INF', vehicles: 'VEH', naval: 'SEA', air: 'AIR' };
    for (const cat of PRODUCTION_CATEGORIES) {
      const q = G.prod[cat];
      if (!q.queue.length) continue;
      const it = q.queue[0];
      const prod = producerFor(cat);
      parts.push(`${catLabels[cat] || cat.toUpperCase()} · ${UNITS[it.type].name} ${Math.floor(q.progress * 100)}%${q.queue.length > 1 ? ' +' + (q.queue.length - 1) : ''}${prod ? '' : ' (paused)'}`);
    }
    let status = parts.join('  ·  ');
    if (low) status = status ? 'LOW POWER · ' + status : 'LOW POWER — production 55%';
    const ps = $id('prodStatus'); if (ps) ps.textContent = status;
  }
  function typeSummary(units) {
    const counts = {};
    for (const u of units) counts[u.def.name] = (counts[u.def.name] || 0) + 1;
    return Object.entries(counts).map(([name, n]) => n > 1 ? `${name} ×${n}` : name).join(' · ');
  }
  function updateHud() {
    if (!G || !G.scene) return;
    const scene = G.scene;
    const kicker = $id('hudScene'), objective = $id('hudObjective');
    let kick = `OP ${String(scene.n).padStart(2, '0')} · ${scene.name.toUpperCase()} · ${fmtTime(G.time)}`;
    const stormB = enemySuperweapon();
    if (stormB) {
      if (stormB.chargeReady) kick += ' · STORM IMPACT';
      else if (stormB.charge > 0.02) kick += ` · STORM ${fmtDuration((1 - stormB.charge) * stormB.def.superweapon.charge)}`;
    }
    if (kicker) kicker.textContent = kick;
    if (objective) {
      if (scene.objectiveType === 'relays') {
        const total = (scene.relayPositions || []).length;
        const alive = G.buildings.filter((b) => b.owner === ENEMY && b.type === 'relay' && !b.dead).length;
        objective.textContent = `${scene.objective} (${total - alive}/${total})`;
      } else objective.textContent = scene.objective;
    }
    const creditsEl = $id('hudCredits'); if (creditsEl) creditsEl.textContent = fmtNum(G.credits);
    const pw = powerStats(PLAYER);
    const powerEl = $id('hudPower'); if (powerEl) {
      powerEl.textContent = `${pw.produced}/${pw.used}`;
      const box = powerEl.closest('.res'); if (box) box.classList.toggle('low', pw.low);
    }
    updateSpeedButtons();
    const pauseBtn = document.querySelector('[data-action="pause"]');
    if (pauseBtn) { pauseBtn.textContent = G.paused ? 'Resume' : 'Pause'; pauseBtn.setAttribute('aria-pressed', G.paused ? 'true' : 'false'); }
    pruneSelection();
    const ownB = selectedOwnBuilding();
    document.body.classList.toggle('building-selected', !!ownB);
    updateCmdButtons();
    updateSuperPrompt();
    const selTitle = $id('selTitle'), selDetail = $id('selDetail');
    if (selTitle && selDetail) {
      if (G.placing) {
        const def = BUILDINGS[G.placing];
        selTitle.textContent = `Placing · ${def.name}`;
        selDetail.textContent = `$${def.cost} · near base · ${COARSE ? 'tap open ground' : 'click open ground'} · Esc / right-click cancels`;
      } else if (G.selection.buildingId) {
        const b = G.buildings.find((x) => x.id === G.selection.buildingId && !x.dead);
        if (b) {
          selTitle.textContent = `${b.def.name}${b.owner === ENEMY ? ' (Crimson)' : ''}`;
          if (!b.completed) selDetail.textContent = `Building · ${Math.max(0, Math.ceil((1 - b.buildLeft / Math.max(0.01, b.def.time)) * 100))}% · ${Math.ceil(b.hp)} HP`;
          else if (b.owner === PLAYER) {
            const parts = [`${Math.ceil(b.hp)}/${b.maxHp} HP`];
            if (b.repairing) parts.push('REPAIRING');
            if (b.def.superweapon) parts.push(b.chargeReady ? 'READY — fire with G' : `charging ${Math.floor(b.charge * 100)}%`);
            if (isRallyBuilding(b.type)) parts.push(b.type === 'drydock' ? (COARSE ? 'tap water to set rally' : 'right-click water to set rally') : (COARSE ? 'tap ground to set rally' : 'right-click ground to set rally'));
            if (b.type === 'hq') parts.push('keep it standing');
            selDetail.textContent = parts.join(' · ');
          } else selDetail.textContent = `${Math.ceil(b.hp)}/${b.maxHp} HP · hostile`;
        } else { selTitle.textContent = 'No selection'; selDetail.textContent = COARSE ? 'Tap a unit · then tap ground' : 'Click a unit · drag to box-select'; }
      } else if (G.selection.unitIds.size) {
        const units = selectedUnits();
        const combat = units.filter((u) => !u.def.support);
        if (units.length === 1) {
          const u = units[0];
          selTitle.textContent = u.def.name + (u.def.support ? ' · auto' : '');
          const rankTxt = (u.rank || 0) > 0 ? ` · ${rankName(u.rank)}` : '';
          selDetail.textContent = u.def.support ? `${Math.ceil(u.hp)}/${u.maxHp} HP · cargo ${Math.round(u.cargo || 0)}/${u.maxCargo}` : `${Math.ceil(u.hp)}/${u.maxHp} HP · ${u.def.role}${rankTxt}`;
        } else if (!combat.length) {
          selTitle.textContent = `${units.length} harvesters`;
          selDetail.textContent = 'Harvesters run automatically';
        } else {
          selTitle.textContent = `${combat.length} combat unit${combat.length > 1 ? 's' : ''}${units.length > combat.length ? ' + harvesters' : ''}`;
          selDetail.textContent = typeSummary(combat.length ? combat : units);
        }
      } else {
        selTitle.textContent = 'No selection';
        selDetail.textContent = G.attackMoveMode ? 'Attack-move armed — pick a target area' : COARSE ? 'Tap a unit · then tap ground to move' : 'Click a unit · drag to box-select';
      }
    }
    updateItemStates();
  }


  // -------------------------------------------------------------------------
  // Pointer input
  // -------------------------------------------------------------------------
  function eventToWorld(e) {
    const r = canvas.getBoundingClientRect();
    const sx = ((e.clientX - r.left) / r.width) * VIEW_W;
    const sy = ((e.clientY - r.top) / r.height) * VIEW_H;
    return { x: sx + G.camera.x, y: sy + G.camera.y, sx, sy };
  }
  function updatePointerFromEvent(e) {
    const r = canvas.getBoundingClientRect();
    const sx = ((e.clientX - r.left) / r.width) * VIEW_W;
    const sy = ((e.clientY - r.top) / r.height) * VIEW_H;
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    G.pointer = { cx: e.clientX, cy: e.clientY, sx, sy, x: sx + G.camera.x, y: sy + G.camera.y, inside, overCanvas: e.target === canvas, type: e.pointerType || 'mouse' };
    G.pointerWorld = { x: G.pointer.x, y: G.pointer.y };
    if (e.pointerType === 'mouse') {
      G.hover.x = G.pointer.x; G.hover.y = G.pointer.y; G.hover.type = 'mouse';
      G.hover.active = inside && e.target === canvas && G.state === 'playing' && !G.paused && !anyDialogOpen();
    }
  }
  function hitTestUnitAt(x, y, owner, pad) {
    let best = null, bestD = Infinity;
    for (const u of G.units) {
      if (u.dead || u.owner !== owner) continue;
      const d = dist(x, y, u.x, u.y);
      const maxD = u.radius + pad;
      if (d <= maxD && d < bestD) { bestD = d; best = u; }
    }
    return best;
  }
  function hitTestBuildingAt(x, y, owner) {
    for (let i = G.buildings.length - 1; i >= 0; i--) {
      const b = G.buildings[i];
      if (b.dead || b.owner !== owner) continue;
      if (x >= b.left - 2 && x <= b.left + b.w + 2 && y >= b.top - 2 && y <= b.top + b.h + 2) return b;
    }
    return null;
  }
  function hitTestOwn(x, y) {
    const u = hitTestUnitAt(x, y, PLAYER, 12);
    if (u) return { kind: 'unit', entity: u };
    const b = hitTestBuildingAt(x, y, PLAYER);
    if (b) return { kind: 'building', entity: b };
    return null;
  }
  function hitTestEnemy(x, y) {
    const u = hitTestUnitAt(x, y, ENEMY, 10);
    if (u) return { kind: 'unit', entity: u };
    const b = hitTestBuildingAt(x, y, ENEMY);
    if (b) return { kind: 'building', entity: b };
    return null;
  }
  function trySetRallyAt(x, y) {
    const b = selectedOwnBuilding();
    if (b && isRallyBuilding(b.type)) { setRallyPoint(b, x, y); return true; }
    return false;
  }
  function setControlGroup(n, ids) {
    G.groups[n] = Array.from(new Set(ids));
    showToast(`Control group ${n} assigned — ${G.groups[n].length} unit${G.groups[n].length === 1 ? '' : 's'}`, '', 1500);
    A.sfx('click');
  }
  function addControlGroup(n, ids) {
    const existing = G.groups[n] || [];
    G.groups[n] = Array.from(new Set([...existing, ...ids]));
    showToast(`Added to control group ${n} — ${G.groups[n].length} unit${G.groups[n].length === 1 ? '' : 's'}`, '', 1500);
    A.sfx('click');
  }
  function selectControlGroup(n) {
    const ids = (G.groups[n] || []).filter((id) => G.units.some((u) => u.id === id && !u.dead && u.owner === PLAYER));
    if (!ids.length) { showToast(`Control group ${n} is empty`, '', 1300); A.sfx('deny'); return; }
    G.selection.buildingId = null; G.selection.unitIds.clear();
    ids.forEach((id) => G.selection.unitIds.add(id));
    G.attackMoveMode = false;
    syncSelection();
    updateCmdButtons(); updateHud(); A.sfx('select');
    showToast(`Group ${n} — ${ids.length} unit${ids.length === 1 ? '' : 's'}`, '', 1100);
  }
  function handleTap(x, y) {
    if (G.state !== 'playing' || G.paused || anyDialogOpen()) return;
    if (G.superTargeting) {
      const b = G.buildings.find((z) => z.id === G.superTargeting && !z.dead && z.chargeReady);
      if (b) firePlayerSuperweapon(b, x, y); else { G.superTargeting = null; updateSuperPrompt(); }
      return;
    }
    if (G.placing) { placeStructureAt(x, y); return; }
    if (G.attackMoveMode) { issueMove(x, y, true); return; }
    const own = hitTestOwn(x, y);
    if (own) { selectHit(own, false); return; }
    const enemy = hitTestEnemy(x, y);
    if (selectedCombatUnits().length) {
      if (enemy) issueAttack(enemy.entity); else issueMove(x, y, false);
      return;
    }
    if (enemy) return;
    if (trySetRallyAt(x, y)) return;
    clearSelection();
  }
  function onPointerDown(e) {
    A.ensure();
    if (anyDialogOpen()) return;
    if (G.state === 'title') { openMissions(); return; }
    if (G.state !== 'playing' || G.paused) return;
    if (e.isPrimary === false) return;
    const p = eventToWorld(e);
    G.pointer = { cx: e.clientX, cy: e.clientY, sx: p.sx, sy: p.sy, x: p.x, y: p.y, inside: true, overCanvas: true, type: e.pointerType || 'mouse' };
    G.pointerWorld = { x: p.x, y: p.y };
    if (e.pointerType === 'mouse') {
      if (e.button === 1) {
        e.preventDefault();
        G.drag = { type: 'pan', id: e.pointerId, clientX: e.clientX, clientY: e.clientY, camX: G.camera.x, camY: G.camera.y };
        try { canvas.setPointerCapture(e.pointerId); } catch (_e2) { /* noop */ }
        return;
      }
      if (G.superTargeting && e.button === 0) {
        e.preventDefault();
        const sb = G.buildings.find((z) => z.id === G.superTargeting && !z.dead && z.chargeReady);
        if (sb) firePlayerSuperweapon(sb, p.x, p.y);
        else { G.superTargeting = null; updateSuperPrompt(); }
        return;
      }
      if (G.superTargeting && e.button === 2) {
        e.preventDefault(); G.superTargeting = null; showToast('Targeting cancelled', '', 1100); updateSuperPrompt(); return;
      }
      if (e.button === 2) {
        e.preventDefault();
        if (G.placing) { cancelPlacement(); return; }
        if (G.attackMoveMode) { toggleAttackMove(false); return; }
        const enemy = hitTestEnemy(p.x, p.y);
        if (enemy) { issueAttack(enemy.entity); return; }
        if (trySetRallyAt(p.x, p.y)) return;
        issueMove(p.x, p.y, false);
        return;
      }
      if (e.button !== 0) return;
      if (G.placing) { placeStructureAt(p.x, p.y); return; }
      if (G.attackMoveMode) { issueMove(p.x, p.y, true); return; }
      const own = hitTestOwn(p.x, p.y);
      if (own) {
        if (e.shiftKey) selectHit(own, true);
        else selectHit(own, false);
        return;
      }
      G.drag = { type: 'box', id: e.pointerId, startClientX: e.clientX, startClientY: e.clientY, startWorld: { x: p.x, y: p.y }, shift: !!e.shiftKey, moved: false };
      try { canvas.setPointerCapture(e.pointerId); } catch (_e3) { /* noop */ }
      return;
    }
    // touch / pen: drag pans, tap selects or commands
    G.drag = { type: 'touch', id: e.pointerId, clientX: e.clientX, clientY: e.clientY, camX: G.camera.x, camY: G.camera.y, moved: false, pointerType: e.pointerType };
    try { canvas.setPointerCapture(e.pointerId); } catch (_e4) { /* noop */ }
  }
  function onPointerMove(e) {
    updatePointerFromEvent(e);
    if (!G || !G.scene) return;
    if (G.hover.active) { G.hover.valid = G.placing ? canPlaceStructure(G.placing, Math.round(G.hover.x / TILE - BUILDINGS[G.placing].size / 2), Math.round(G.hover.y / TILE - BUILDINGS[G.placing].size / 2)).ok : false; }
    else if (e.pointerType === 'mouse' && G.hover.type === 'mouse') G.hover.active = false;
    if (!G.drag || G.drag.id !== e.pointerId) return;
    if (e.pointerType === 'mouse' && G.drag.type === 'box') {
      if (Math.hypot(e.clientX - G.drag.startClientX, e.clientY - G.drag.startClientY) > 5) G.drag.moved = true;
      return;
    }
    if (G.drag.type === 'pan') {
      const r = canvas.getBoundingClientRect(), k = VIEW_W / r.width;
      G.camera.x = clamp(G.drag.camX - (e.clientX - G.drag.clientX) * k, 0, WORLD_W - VIEW_W);
      G.camera.y = clamp(G.drag.camY - (e.clientY - G.drag.clientY) * k, 0, WORLD_H - VIEW_H);
      if (G.placing && G.hover.type === 'mouse') { /* ghost moves with camera; keep hover world update on next move */ }
      return;
    }
    if (G.drag.type === 'touch') {
      const d = Math.hypot(e.clientX - G.drag.clientX, e.clientY - G.drag.clientY);
      if (d > 10) {
        G.drag.moved = true;
        const r = canvas.getBoundingClientRect(), k = VIEW_W / r.width;
        G.camera.x = clamp(G.drag.camX - (e.clientX - G.drag.clientX) * k, 0, WORLD_W - VIEW_W);
        G.camera.y = clamp(G.drag.camY - (e.clientY - G.drag.clientY) * k, 0, WORLD_H - VIEW_H);
      }
    }
  }
  function endPointerDrag(e, cancelled) {
    if (!G || !G.drag || G.drag.id !== e.pointerId) return;
    const d = G.drag; G.drag = null;
    try { canvas.releasePointerCapture(e.pointerId); } catch (_e5) { /* noop */ }
    if (cancelled) return;
    if (d.type === 'box') {
      if (d.moved) {
        const p = eventToWorld(e);
        boxSelect(d.startWorld.x, d.startWorld.y, p.x, p.y, d.shift);
      } else if (!d.shift) {
        clearSelection();
      }
      return;
    }
    if (d.type === 'touch') {
      if (!d.moved) {
        const p = eventToWorld(e);
        handleTap(p.x, p.y);
      }
    }
  }
  function onPointerUp(e) { endPointerDrag(e, false); }
  function onPointerCancel(e) { endPointerDrag(e, true); }

  // minimap navigation
  function minimapNavigate(e) {
    if (!G || G.state !== 'playing' || G.paused || anyDialogOpen()) return;
    const r = minimap.getBoundingClientRect();
    const x = clamp((e.clientX - r.left) / r.width, 0, 1) * WORLD_W;
    const y = clamp((e.clientY - r.top) / r.height, 0, 1) * WORLD_H;
    centerCamera(x, y, 0.5);
    A.ensure();
  }
  function centerBase() {
    if (!G.scene) return;
    const hq = G.buildings.find((b) => b.owner === PLAYER && b.type === 'hq' && !b.dead);
    if (hq) centerCamera(hq.x, hq.y, 0.52);
    else centerCamera((BASE_ANCHOR[PLAYER].x + 6) * TILE, (BASE_ANCHOR[PLAYER].y + 6) * TILE, 0.52);
  }

  // -------------------------------------------------------------------------
  // Keyboard + UI wiring
  // -------------------------------------------------------------------------
  function anyDialogOpen() { return !!(missionDialog && missionDialog.open) || !!(guideDialog && guideDialog.open); }
  function startPlacement(type) {
    if (G.state !== 'playing' || G.paused) return;
    const def = BUILDINGS[type];
    if (!def || !def.buildable) return;
    if (G.placing === type) { cancelPlacement(); return; }
    const lock = structureLockReason(type);
    if (lock) { showToast(lock.replace('NEED ', 'Requires ').replace(/^./, (c) => c.toUpperCase()), 'warn'); A.sfx('deny'); return; }
    if (G.credits < def.cost) { showToast(`Not enough credits — need $${def.cost}`, 'warn'); A.sfx('deny'); return; }
    G.placing = type;
    G.attackMoveMode = false;
    A.sfx('click');
    showToast(`${def.name} — ${COARSE ? 'tap open ground near your base' : 'click open ground near your base'} · tap/click back here or Esc to cancel`, '', 2600);
    updateItemStates(); updateCmdButtons(); updateHud();
  }
  function toggleMute() {
    SAVE.muted = !SAVE.muted; A.setMuted(SAVE.muted); persist();
    if (!SAVE.muted) A.startMusic();
    showToast(SAVE.muted ? 'Sound muted' : 'Sound on', '', 1200);
  }
  function updateCamera(dt) {
    if (!G || G.state !== 'playing' || G.paused || anyDialogOpen()) return;
    let dx = 0, dy = 0;
    if (G.keys.has('ArrowLeft')) dx -= 1; if (G.keys.has('ArrowRight')) dx += 1;
    if (G.keys.has('ArrowUp')) dy -= 1; if (G.keys.has('ArrowDown')) dy += 1;
    const p = G.pointer;
    if (!G.drag && p && p.type === 'mouse' && p.inside && p.overCanvas) {
      const edge = 26;
      if (p.sx < edge) dx -= 1; if (p.sx > VIEW_W - edge) dx += 1;
      if (p.sy < edge) dy -= 1; if (p.sy > VIEW_H - edge) dy += 1;
    }
    if (dx || dy) {
      const len = Math.hypot(dx, dy) || 1;
      G.camera.x = clamp(G.camera.x + (dx / len) * 780 * dt, 0, WORLD_W - VIEW_W);
      G.camera.y = clamp(G.camera.y + (dy / len) * 780 * dt, 0, WORLD_H - VIEW_H);
    }
  }
  function onKeyDown(e) {
    const code = e.code;
    if (guideDialog.open) {
      if (code === 'KeyH' || code === 'Escape') { e.preventDefault(); guideDialog.close('key'); }
      return;
    }
    if (missionDialog.open) return;
    if (G.state === 'title') {
      if (code === 'Enter' || code === 'Space') { e.preventDefault(); openMissions(); }
      return;
    }
    if (G.state === 'result') {
      if (code === 'Enter') {
        e.preventDefault();
        const first = document.querySelector('#resultActions [data-result-action]');
        if (first) handleResultAction(first.dataset.resultAction);
      } else if (code === 'KeyR') { e.preventDefault(); retryMission(); }
      return;
    }
    if (G.state !== 'playing') return;
    A.ensure();
    if (code === 'KeyH') { e.preventDefault(); if (!e.repeat) openGuide('game'); return; }
    if (code === 'KeyM') { e.preventDefault(); if (!e.repeat) toggleMute(); return; }
    if (code === 'KeyP') { e.preventDefault(); if (!e.repeat) togglePause(); return; }
    if (code === 'Escape') {
      if (G.paused) { togglePause(false); return; }
      if (G.superTargeting) { G.superTargeting = null; updateSuperPrompt(); showToast('Targeting cancelled', '', 1100); return; }
      if (G.placing) { cancelPlacement(); return; }
      if (G.attackMoveMode) { toggleAttackMove(false); return; }
      if (G.selection.unitIds.size || G.selection.buildingId) { clearSelection(); return; }
      return;
    }
    if (G.paused) return;
    if (code === 'Minus' || code === 'NumpadSubtract') { e.preventDefault(); if (!e.repeat) cycleSpeed(-1); return; }
    if (code === 'Equal' || code === 'NumpadAdd') { e.preventDefault(); if (!e.repeat) cycleSpeed(1); return; }
    if (code === 'ArrowLeft' || code === 'ArrowRight' || code === 'ArrowUp' || code === 'ArrowDown') { G.keys.add(code); e.preventDefault(); return; }
    if (e.repeat) return;
    if (code === 'KeyA') { e.preventDefault(); toggleAttackMove(); }
    else if (code === 'KeyS') { e.preventDefault(); stopSelected(); }
    else if (code === 'KeyF') { e.preventDefault(); selectAllArmy(); }
    else if (code === 'KeyC') { e.preventDefault(); centerBase(); }
    else if (code === 'KeyG') { e.preventDefault(); armSuperweapon(); }
    else if (code === 'KeyV') { e.preventDefault(); toggleRepair(); }
    else if (code === 'KeyX') { e.preventDefault(); sellSelectedBuilding(); }
    else if (code === 'Tab') {
      e.preventDefault();
      const tabs = BUILD_GROUPS.map((g) => g.id);
      setTab(tabs[(tabs.indexOf(G.tab) + 1) % tabs.length]);
    } else if (/^Digit[1-9]$/.test(code)) {
      e.preventDefault();
      const n = Number(code.slice(5));
      if (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const ids = selectedUnits().filter((u) => u.owner === PLAYER).map((u) => u.id);
        if (!ids.length) { showToast('Select units before assigning a control group', 'warn', 1500); return; }
        addControlGroup(n, ids);
      } else if (e.ctrlKey || e.metaKey || e.altKey) {
        const ids = selectedUnits().filter((u) => u.owner === PLAYER).map((u) => u.id);
        if (!ids.length) { showToast('Select units before assigning a control group', 'warn', 1500); return; }
        setControlGroup(n, ids);
      } else {
        selectControlGroup(n);
      }
    } else if (!e.ctrlKey && !e.metaKey && !e.altKey) {
      const buildKeys = { KeyQ: 0, KeyW: 1, KeyE: 2, KeyR: 3, KeyT: 4, KeyY: 5 };
      const bi = buildKeys[code];
      if (bi != null) {
        const defs = tabDefs(G.tab);
        const it = defs[bi];
        if (!it) return;
        e.preventDefault();
        if (it.kind === 'structure') startPlacement(it.type); else queueUnit(it.type);
      }
    }
  }
  function onKeyUp(e) {
    G.keys.delete(e.code);
  }
  function wireUi() {
    // top HUD
    document.querySelectorAll('[data-speed]').forEach((b) => b.addEventListener('click', () => { A.ensure(); setSpeed(Number(b.dataset.speed)); }));
    document.querySelector('[data-action="pause"]').addEventListener('click', () => togglePause());
    document.querySelector('[data-action="guide"]').addEventListener('click', () => openGuide('game'));
    document.querySelectorAll('.tab-btn').forEach((b) => b.addEventListener('click', () => { A.ensure(); setTab(b.dataset.tab); }));
    const sp = $id('superPrompt');
    if (sp) sp.addEventListener('click', () => { A.ensure(); armSuperweapon(); });
    $id('itemGrid').addEventListener('click', (e) => {
      const btn = e.target.closest('.item-btn'); if (!btn) return;
      A.ensure();
      if (G.state !== 'playing' || G.paused) return;
      if (btn.dataset.kind === 'structure') startPlacement(btn.dataset.type); else queueUnit(btn.dataset.type);
    });
    commandDeck.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cmd]'); if (!btn) return;
      A.ensure();
      if (G.state !== 'playing') return;
      const cmd = btn.dataset.cmd;
      if (cmd === 'attackmove') toggleAttackMove();
      else if (cmd === 'stop') stopSelected();
      else if (cmd === 'repair') toggleRepair();
      else if (cmd === 'sell') sellSelectedBuilding();
      else if (cmd === 'all') selectAllArmy();
      else if (cmd === 'base') { centerBase(); A.sfx('click'); }
    });
    // pause overlay actions
    pauseOverlay.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-overlay-action]'); if (!btn) return;
      A.ensure();
      const act = btn.dataset.overlayAction;
      if (act === 'resume') togglePause(false);
      else if (act === 'guide') openGuide('pause');
      else if (act === 'restart') startMission(G.sceneIndex);
      else if (act === 'missions') returnToMissionsFromGame();
    });
    // result actions
    $id('resultActions').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-result-action]'); if (!btn) return;
      A.ensure(); handleResultAction(btn.dataset.resultAction);
    });
    // mission dialog
    $id('missionGrid').addEventListener('click', (e) => {
      const card = e.target.closest('.mission-card'); if (!card || card.disabled) return;
      A.ensure(); A.sfx('click'); selectSceneForDialog(Number(card.dataset.scene));
    });
    $id('missionGrid').addEventListener('dblclick', (e) => {
      const card = e.target.closest('.mission-card'); if (!card || card.disabled) return;
      const i = Number(card.dataset.scene);
      if (unlockedScene(i)) { currentSceneSelection = i; startMission(i); }
    });
    $id('missionStart').addEventListener('click', () => { A.ensure(); startMission(currentSceneSelection); });
    document.querySelectorAll('[data-close-missions]').forEach((b) => b.addEventListener('click', () => missionDialog.close('cancel')));
    $id('missionGuideBtn').addEventListener('click', () => {
      suppressMissionCloseUntil = performance.now() + 500;
      if (missionDialog.open) missionDialog.close('guide');
      openGuide('missions');
    });
    missionDialog.addEventListener('close', () => {
      G.keys.clear();
      if (performance.now() < suppressMissionCloseUntil) { updateUiMode(); return; }
      if (G.state === 'title') prepareTitle(currentSceneSelection);
      updateUiMode();
    });
    missionDialog.addEventListener('click', (e) => { if (e.target === missionDialog) missionDialog.close('cancel'); });
    // guide dialog
    document.querySelectorAll('[data-close-guide]').forEach((b) => b.addEventListener('click', () => closeGuide()));
    guideDialog.addEventListener('click', (e) => { if (e.target === guideDialog) closeGuide(); });
    guideDialog.addEventListener('close', () => {
      const origin = guideOrigin; guideOrigin = null; G.keys.clear();
      updateUiMode();
      if (origin === 'missions' && G.state === 'title') openMissions();
    });
    // canvas + pointers
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    document.addEventListener('pointerleave', () => { if (G && G.hover) G.hover.active = false; if (G && G.pointer) { G.pointer.inside = false; G.pointer.overCanvas = false; } });
    // minimap
    let miniDrag = false;
    minimap.addEventListener('pointerdown', (e) => { if (G.state !== 'playing' || G.paused) return; miniDrag = true; try { minimap.setPointerCapture(e.pointerId); } catch (_e6) { /* noop */ } minimapNavigate(e); e.preventDefault(); });
    minimap.addEventListener('pointermove', (e) => { if (miniDrag) minimapNavigate(e); });
    minimap.addEventListener('pointerup', () => { miniDrag = false; });
    minimap.addEventListener('pointercancel', () => { miniDrag = false; });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', () => { G.keys.clear(); if (G.drag) G.drag = null; });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && autoPauseOnHide && G.state === 'playing' && !G.paused && !anyDialogOpen()) togglePause(true);
    });
    // title prompt canvas click handled by onPointerDown; result overlay keyboard handled in onKeyDown.
  }

  // -------------------------------------------------------------------------
  // Simulation loop
  // -------------------------------------------------------------------------
  function simulate(dt) {
    if (!G || G.state !== 'playing' || G.paused) return;
    G.time += dt;
    updateConstruction(dt);
    updateRepairs(dt);
    if (G.state !== 'playing') return;
    updateProduction(dt);
    updateSuperweapons(dt);
    if (G.state !== 'playing') return;
    const lowNow = powerStats(PLAYER).low;
    if (lowNow !== G.lowPowerPrev) {
      G.lowPowerPrev = lowNow;
      if (lowNow) pushComms('Low power — production slowed', 'warn', { tag: 'HQ', ms: 5000 });
      else if (G.time > 2) pushComms('Power restored', 'good', { tag: 'HQ', ms: 4000, sfx: false });
    }
    updateUnits(dt);
    if (G.state !== 'playing') return;
    updateTurrets(dt);
    updateProjectiles(dt);
    if (G.state !== 'playing') return;
    updateWaves();
    updateReinforcements();
    updateEffects(dt);
  }
  const STEP = 1 / 60;
  let accumulator = 0;
  let lastFrame = performance.now();
  function syncAmbience() {
    if (!G || !G.scene) return;
    const units = G.units ? G.units.length : 0;
    A.ambience({
      active: G.state !== 'result',
      paused: G.state === 'title' ? !!anyDialogOpen() : (G.paused || G.state === 'paused' || anyDialogOpen()),
      rain: G.scene.theme.weather === 'rain' ? 1 : 0,
      snow: G.scene.theme.weather === 'snow' ? 1 : 0,
      sea: 0.72,
      battle: clamp(units / 34, 0, 1) * (G.state === 'playing' ? 1 : 0.35),
    });
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const dtReal = clamp((now - lastFrame) / 1000, 0, 0.1);
    lastFrame = now;
    if (G && G.state === 'playing' && !G.paused && !anyDialogOpen()) {
      accumulator += dtReal * G.speed;
      let steps = 0;
      while (accumulator >= STEP && steps < 12) {
        simulate(STEP);
        accumulator -= STEP;
        steps++;
        if (!G || G.state !== 'playing' || G.paused || anyDialogOpen()) { accumulator = 0; break; }
      }
      if (steps >= 12) accumulator = 0;
    } else {
      accumulator = 0;
    }
    updateCamera(dtReal);
    updateWeather(dtReal);
    if (G && G.scene) draw();
    uiAccum += dtReal;
    if (uiAccum >= 0.1) { uiAccum = 0; if (G && G.state === 'playing') updateHud(); }
    ambAccum += dtReal;
    if (ambAccum >= 0.35) { ambAccum = 0; syncAmbience(); }
  }

  // -------------------------------------------------------------------------
  // QA / automation hooks
  // -------------------------------------------------------------------------
  function qaSnapshot() {
    const pw = powerStats(PLAYER);
    return {
      state: G.state, paused: G.paused, speed: G.speed, scene: G.scene ? G.scene.id : null, sceneIndex: G.sceneIndex, time: +G.time.toFixed(2), credits: Math.floor(G.credits),
      power: pw, lowPower: pw.low, decals: G.decals ? G.decals.length : 0, wrecks: G.wrecks ? G.wrecks.length : 0,
      units: G.units.map((u) => ({ id: u.id, owner: u.owner, type: u.type, x: Math.round(u.x), y: Math.round(u.y), hp: Math.round(u.hp), maxHp: u.maxHp, order: u.order.type, selected: !!u.selected, cargo: Math.round(u.cargo || 0), phase: u.phase || null, rank: u.rank || 0, xp: Math.round(u.xp || 0) })),
      buildings: G.buildings.map((b) => ({ id: b.id, owner: b.owner, type: b.type, tx: b.tx, ty: b.ty, x: Math.round(b.x), y: Math.round(b.y), hp: Math.round(b.hp), maxHp: b.maxHp, completed: b.completed, buildLeft: b.buildLeft ? +b.buildLeft.toFixed(1) : 0, selected: !!b.selected, repairing: !!b.repairing, rally: b.rallyX != null ? [Math.round(b.rallyX), Math.round(b.rallyY)] : null, charge: b.def.superweapon ? +(b.charge || 0).toFixed(2) : null, chargeReady: !!b.chargeReady })),
      selection: { unitIds: Array.from(G.selection.unitIds), buildingId: G.selection.buildingId },
      placing: G.placing, attackMoveMode: G.attackMoveMode, tab: G.tab, selectionText: [$id('selTitle') && $id('selTitle').textContent, $id('selDetail') && $id('selDetail').textContent],
      queues: Object.fromEntries(PRODUCTION_CATEGORIES.map((cat) => [cat, { queue: G.prod[cat].queue.map((i) => i.type), progress: +G.prod[cat].progress.toFixed(2) }])),
      waves: G.waves.map((w) => ({ at: w.at, done: w.done })), waveIndex: G.waves.filter((w) => w.done).length,
      oreLeft: G.ore.reduce((s, o) => s + o.amount, 0), stats: { ...G.stats }, result: G.result ? { kind: G.result.kind, sceneIndex: G.result.sceneIndex } : null,
      superTargeting: G.superTargeting, groups: Object.fromEntries(Object.entries(G.groups || {}).map(([k, v]) => [k, v.length])), storm: (() => { const b = enemySuperweapon(); return b ? { charge: +(b.charge || 0).toFixed(2), ready: !!b.chargeReady, strikeTimer: +(b.strikeTimer || 0).toFixed(2) } : null; })(), lance: (() => { const b = playerSuperweapon(); return b ? { id: b.id, ready: true } : (G.buildings.find((x) => x.owner === PLAYER && x.type === 'lance') ? { id: G.buildings.find((x) => x.owner === PLAYER && x.type === 'lance').id, ready: false, charge: +(G.buildings.find((x) => x.owner === PLAYER && x.type === 'lance').charge || 0).toFixed(2) } : null); })(), camera: { x: Math.round(G.camera.x), y: Math.round(G.camera.y) }, missionDialogOpen: missionDialog.open, guideDialogOpen: guideDialog.open,
      titlePromptVisible: !titlePrompt.hidden, bodyClass: document.body.className, hudVisible: !hudTop.hidden, deckVisible: !commandDeck.hidden,
    };
  }
  function qaFastForward(seconds, opts = {}) {
    if (G.state !== 'playing') return qaSnapshot();
    if (G.paused) togglePause(false);
    const n = Math.min(opts.maxSteps || 60 * 60 * 8, Math.max(1, Math.round(seconds * 60)));
    for (let i = 0; i < n && G.state === 'playing'; i++) {
      if (!opts.ignoreWaves) simulate(STEP); else { const saved = G.waves; G.waves = []; simulate(STEP); G.waves = saved; }
    }
    updateHud();
    return qaSnapshot();
  }
  function qaClearSave() {
    try { localStorage.removeItem(SAVE_KEY); } catch (_e) { /* noop */ }
    SAVE = loadSave();
    A.setMuted(SAVE.muted);
    currentSceneSelection = 0;
    refreshMissionCards();
  }
  function qaExpose() {
    window.__crimson = {
      data: D,
      get state() { return G.state; },
      snapshot: qaSnapshot,
      start: (i) => startMission(i),
      retry: retryMission,
      next: nextMission,
      openMissions,
      closeMissions: () => { if (missionDialog.open) missionDialog.close('cancel'); },
      openGuide: (origin) => openGuide(origin || 'game'),
      closeGuide,
      setSpeed, cycleSpeed, togglePause,
      setAutoPause: (v) => { autoPauseOnHide = !!v; },
      addCredits: (n) => { G.credits += n; updateHud(); return Math.floor(G.credits); },
      spawnUnit: (type, owner, x, y, order) => {
        const u = spawnUnit(type, owner || PLAYER, x, y);
        if (order === 'attackMove') setOrder(u, { type: 'attackMove', x, y });
        return u.id;
      },
      unitIdAt: (owner, type) => { const u = G.units.find((x) => x.owner === (owner || PLAYER) && x.type === type && !x.dead); return u ? u.id : null; },
      buildingIdAt: (owner, type) => { const b = G.buildings.find((x) => x.owner === (owner || ENEMY) && x.type === type && !x.dead); return b ? b.id : null; },
      getEntity: (id) => { const u = G.units.find((x) => x.id === id); if (u) return { kind: 'unit', type: u.type, owner: u.owner, x: u.x, y: u.y, hp: u.hp, order: u.order }; const b = G.buildings.find((x) => x.id === id); if (b) return { kind: 'building', type: b.type, owner: b.owner, x: b.x, y: b.y, hp: b.hp, maxHp: b.maxHp, tx: b.tx, ty: b.ty, completed: b.completed }; return null; },
      hurt: (id, amount) => { const u = G.units.find((x) => x.id === id); if (u) { dealDamage(u, amount, PLAYER, {}); updateHud(); return qaSnapshot(); } const b = G.buildings.find((x) => x.id === id); if (b) { dealDamage(b, amount, PLAYER, {}); updateHud(); return qaSnapshot(); } return null; },
      kill: (id) => { const u = G.units.find((x) => x.id === id); if (u) { destroyEntity(u, PLAYER); updateHud(); return qaSnapshot(); } const b = G.buildings.find((x) => x.id === id); if (b) { destroyEntity(b, PLAYER); updateHud(); return qaSnapshot(); } return null; },
      finish: (kind) => { if (kind === 'victory') { for (const b of G.buildings.filter((x) => x.owner === ENEMY && x.type === 'hq')) { destroyEntity(b, PLAYER); } if (G.state === 'playing' && G.scene.objectiveType === 'relays') { for (const b of G.buildings.filter((x) => x.owner === ENEMY && x.type === 'relay')) destroyEntity(b, PLAYER); } } else { for (const b of G.buildings.filter((x) => x.owner === PLAYER && x.type === 'hq')) destroyEntity(b, ENEMY); } return qaSnapshot(); },
      unlockAll: () => { SAVE.missionsCleared = SCENES.map(() => true); persist(); refreshMissionCards(); return true; },
      clearSave: qaClearSave,
      fastForward: qaFastForward,
      step: (dt) => { simulate(dt || STEP); return qaSnapshot(); },
      deselect: clearSelection, selectAll: selectAllArmy,
      issueMove: (x, y, am) => { issueMove(x, y, !!am); return qaSnapshot(); },
      issueAttack: (id) => { const e = G.units.find((x) => x.id === id) || G.buildings.find((x) => x.id === id); if (e) issueAttack(e); return qaSnapshot(); },
      chooseScene: (i) => { if (G.state === 'title') { selectSceneForDialog(i); } },
      selectIds: (ids) => { G.selection.buildingId = null; G.selection.unitIds = new Set(ids); syncSelection(); updateHud(); return qaSnapshot(); },
      setCharge: (id, v) => { const b = G.buildings.find((x) => x.id === id && !x.dead); if (b && b.def.superweapon) { b.charge = clamp(v, 0, 1); b.chargeReady = v >= 1; if (b.chargeReady) b.strikeTimer = 0; updateHud(); } return qaSnapshot(); },
      fireLance: (x, y) => { const b = playerSuperweapon(); if (!b) return false; return firePlayerSuperweapon(b, x, y); },
      pathInfo: (x0, y0, x1, y1, mode) => { const p = findPath(x0, y0, x1, y1, mode || 'land'); return { len: p.length, first: p[0] || null, last: p[p.length - 1] || null }; },
      startSelected: () => startMission(currentSceneSelection),
      centerBase,
      get currentSceneSelection() { return currentSceneSelection; },
      get save() { return SAVE; },
      setCamera: (x, y) => { G.camera.x = clamp(x, 0, WORLD_W - VIEW_W); G.camera.y = clamp(y, 0, WORLD_H - VIEW_H); },
      mapInfo: () => ({ playerAnchor: BASE_ANCHOR.player, enemyAnchor: BASE_ANCHOR.enemy, ore: G.ore.map((o) => ({ x: o.x, y: o.y, amount: o.amount })) }),
    };
  }

  function initGame() {
    SAVE = loadSave();
    A.setMuted(SAVE.muted);
    G = createState();
    G.speed = SAVE.speed || 1;
    wireUi();
    qaExpose();
    currentSceneSelection = clamp(SAVE.lastScene || 0, 0, SCENES.length - 1);
    if (!unlockedScene(currentSceneSelection)) currentSceneSelection = 0;
    prepareTitle(currentSceneSelection);
    refreshMissionCards();
    lastFrame = performance.now();
    requestAnimationFrame(frame);
    setTimeout(() => { if (G && G.state === 'title' && !missionDialog.open && !guideDialog.open) openMissions(); }, 120);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initGame);
  else initGame();

})();
