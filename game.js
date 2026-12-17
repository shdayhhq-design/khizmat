const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const hudEl = document.getElementById('hud');
const msgEl = document.getElementById('msg');
const menuEl = document.getElementById('menu');
const statsEl = document.getElementById('stats');
const statsTextEl = document.getElementById('statsText');
const btnHome = document.getElementById('btnHome');
const btnPause = document.getElementById('btnPause');
const btnSpeed = document.getElementById('btnSpeed');
const btnDiff = document.getElementById('btnDiff');
const btnStats = document.getElementById('btnStats');
const btnNew = document.getElementById('btnNew');
const btnRes = document.getElementById('btnRes');
const btnRaid = document.getElementById('btnRaid');

const COLS = 1264;
const ROWS = 1264;
const TILE = 32;
const WORLD_W = COLS * TILE;
const WORLD_H = ROWS * TILE;
const CASTLE = { r: ROWS / 2, c: COLS / 2 };
const TICK_MS = 3000;
const PER_MIN = 60000 / TICK_MS;
const GOAL_POP = 40;
const GOAL_WAVE = 12;
const CLINIC_COVER = 12;
const SAVE_KEY = 'khizmat_save_v4';
const SIDE_NAMES = ['باکوور', 'ڕۆژهەڵات', 'باشوور', 'ڕۆژاوا'];

const CFG = {
  baseCap: 4,
  houseCap: 4,
  taxPerPerson: 0.15,
  foodPerPerson: 0.25,
  farmFood: 4,
  woodMax: 3,
  stoneMax: 2,
  treeDepleteChance: 0.08,
  rockDepleteChance: 0.06,
  growthChance: 0.3,
  soldierGold: 5,
  soldierFood: 2,
  soldierUpkeep: 0.4,
  soldierPerBarracks: 5,
  soldierDmg: 3,
  soldierSpeed: 1.6,
  towerDmg: 3,
  towerRange: 3.5,
  castleHp: 60,
  castleDmg: 3,
  castleRange: 3.5,
  buildingHp: 14,
  enemySpeed: 1.4,
  enemyHitBuilding: 1,
  enemyHitSoldier: 2,
  killReward: 3,
  epidemicChance: 0.04,
  epidemicCooldown: 20,
  raidBase: 1,
  raidPerWave: 1.25,
  hpBase: 5,
  hpPerWave: 1.85,
  maxEnemiesPerRaid: 20
};

const DIFFS = [
  { name: 'ئاسان', first: 70, every: 40, count: 0.7, hp: 0.8 },
  { name: 'ناوەند', first: 60, every: 35, count: 1, hp: 1 },
  { name: 'قورس', first: 55, every: 32, count: 1.1, hp: 1.03 }
];

const RES_ICON = { wood: '🌲', stone: '⛰', food: '🌾', gold: '💰' };
const res = { wood: 50, stone: 20, food: 30, gold: 30 };
let pop = 4;
let cap = 4;
let happy = 45;
let jobsUsed = 0;
let availWorkers = 4;
let starving = false;
let won = false;
let wonWave = false;
let gameOver = false;
let wave = 0;
let diff = 1;
let raidIn = DIFFS[1].first;
let soldierCap = 0;
let schools = 0;
let clinics = 0;
let towersCount = 0;
let epiCd = 0;
let playTime = 0;
let paused = false;
let speedMul = 1;
let tickAcc = 0;
const stats = { wood: 0, stone: 0, food: 0, gold: 0 };
const cam = { x: 0, y: 0 };

const enemies = [];
const soldiers = [];
const shots = [];

const BUILDINGS = {
  house: { icon: '🏠', name: 'خانوو', cost: { wood: 15, stone: 5 }, color: '#8d6e63' },
  woodcutter: { icon: '🪓', name: 'دارتاش', cost: { wood: 10, gold: 5 }, color: '#6d4c41', producer: true },
  quarry: { icon: '⛏️', name: 'بەردکێش', cost: { wood: 15, gold: 10 }, color: '#78909c', producer: true },
  farm: { icon: '🌾', name: 'کێڵگە', cost: { wood: 20, gold: 10 }, color: '#c0a030', producer: true },
  teahouse: { icon: '☕', name: 'چایخانە', cost: { wood: 25, stone: 10, gold: 20 }, color: '#a1665a' },
  garden: { icon: '🌷', name: 'باخچە', cost: { wood: 10, stone: 5, gold: 15 }, color: '#66bb6a' },
  school: { icon: '📚', name: 'قوتابخانە', cost: { wood: 30, stone: 20, gold: 30 }, color: '#7e57c2' },
  clinic: { icon: '🏥', name: 'نەخۆشخانە', cost: { wood: 30, stone: 25, gold: 40 }, color: '#e57373' },
  barracks: { icon: '🏯', name: 'بارەگا', cost: { wood: 30, stone: 20, gold: 30 }, color: '#5c6bc0', hp: 20 },
  tower: { icon: '🗼', name: 'تاوەر', cost: { wood: 20, stone: 25, gold: 20 }, color: '#8d8d8d', hp: 20 }
};

let selected = null;
let msgTimer = null;

const tiles = [];

function inBounds(r, c) {
  return r >= 0 && c >= 0 && r < ROWS && c < COLS;
}

function dist(x1, y1, x2, y2) {
  return Math.sqrt((x1 - x2) * (x1 - x2) + (y1 - y2) * (y1 - y2));
}

function clampCam() {
  cam.x = Math.max(0, Math.min(WORLD_W - canvas.width, cam.x));
  cam.y = Math.max(0, Math.min(WORLD_H - canvas.height, cam.y));
}

function centerCamera() {
  cam.x = (CASTLE.c + 0.5) * TILE - canvas.width / 2;
  cam.y = (CASTLE.r + 0.5) * TILE - canvas.height / 2;
  clampCam();
}

function hash(r, c, k) {
  let h = Math.imul(r + 11, 374761393) ^ Math.imul(c + 17, 668265263) ^ Math.imul(k + 5, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function makeNoise(cells) {
  const n = cells + 2;
  const lat = [];
  for (let i = 0; i < n * n; i++) lat.push(rand());
  return function (x, y) {
    const fx = x * cells;
    const fy = y * cells;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    let tx = fx - x0;
    let ty = fy - y0;
    tx = tx * tx * (3 - 2 * tx);
    ty = ty * ty * (3 - 2 * ty);
    const a = lat[y0 * n + x0];
    const b = lat[y0 * n + x0 + 1];
    const c = lat[(y0 + 1) * n + x0];
    const d = lat[(y0 + 1) * n + x0 + 1];
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
  };
}

function fbm(n, x, y) {
  return 0.55 * n[0](x, y) + 0.3 * n[1](x, y) + 0.15 * n[2](x, y);
}

function generateMap() {
  const SC = COLS / 32;
  const sc = function (n) {
    return Math.round(n * SC);
  };
  let ok = false;
  for (let attempt = 0; attempt < 10 && !ok; attempt++) {
    const nh = [makeNoise(sc(3)), makeNoise(sc(6)), makeNoise(sc(12))];
    const nf = [makeNoise(sc(4)), makeNoise(sc(8)), makeNoise(sc(16))];
    const nr = [makeNoise(sc(5)), makeNoise(sc(10)), makeNoise(sc(20))];
    const nv = makeNoise(sc(10));
    const side = rand() < 0.5 ? -1 : 1;
    const side2 = rand() < 0.5 ? -1 : 1;
    const phase = rand() * 6.28;
    const phase2 = rand() * 6.28;
    let water = 0;
    let trees = 0;
    let rocks = 0;

    for (let r = 0; r < ROWS; r++) {
      tiles[r] = [];
      for (let c = 0; c < COLS; c++) {
        const x = c / COLS;
        const y = r / ROWS;
        const d = Math.sqrt((r - CASTLE.r) * (r - CASTLE.r) + (c - CASTLE.c) * (c - CASTLE.c));
        const h = fbm(nh, x, y) + Math.max(0, 1 - d / 10) * 0.6;
        const rx = CASTLE.c + side * 10 + 3 * Math.sin(r * 0.28 + phase);
        const rw = 0.8 + 0.5 * Math.sin(r * 0.5 + phase * 2);
        const river1 = Math.abs(c + 0.5 - rx) < rw;
        let river2 = false;
        if (COLS > 40) {
          const ry = CASTLE.r + side2 * 14 + 3 * Math.sin(c * 0.25 + phase2);
          const rw2 = 0.8 + 0.5 * Math.sin(c * 0.45 + phase2 * 2);
          river2 = Math.abs(r + 0.5 - ry) < rw2;
        }
        const river = river1 || river2;
        const t = { kind: 'grass', type: null, active: false, hp: 0, maxHp: 0, cd: 0, g: 'grass', v: nv(x, y) };
        if (h < 0.33 || river) {
          t.kind = 'water';
          t.v = Math.min(1, Math.max(0, (0.33 - h) * 6 + (river ? 0.3 : 0)));
          water++;
        }
        tiles[r][c] = t;
      }
    }

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const t = tiles[r][c];
        if (t.kind === 'water') continue;
        let shore = false;
        const nb = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        for (let i = 0; i < 4; i++) {
          const rr = r + nb[i][0];
          const cc = c + nb[i][1];
          if (inBounds(rr, cc) && tiles[rr][cc].kind === 'water') shore = true;
        }
        if (shore && hash(r, c, 9) < 0.85) t.g = 'sand';
      }
    }

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const t = tiles[r][c];
        const dr = r - CASTLE.r;
        const dc = c - CASTLE.c;
        if (Math.abs(dr) <= 3 && Math.abs(dc) <= 3) {
          if (t.kind === 'water') {
            t.kind = 'grass';
            t.g = 'grass';
          }
          if (Math.sqrt(dr * dr + dc * dc) <= 1.5 || dr === 0 || dc === 0) t.g = 'dirt';
          continue;
        }
        if (t.kind !== 'grass' || t.g === 'sand') continue;
        const x = c / COLS;
        const y = r / ROWS;
        const f = fbm(nf, x, y);
        const k = fbm(nr, x, y);
        if (k > 0.66 && rand() < 0.55) {
          t.kind = 'rock';
          rocks++;
        } else if (f > 0.58 ? rand() < 0.72 : rand() < 0.03) {
          t.kind = 'tree';
          trees++;
        }
      }
    }

    const total = ROWS * COLS;
    if (water / total >= 0.05 && water / total <= 0.24 &&
        trees / total >= 0.13 && trees / total <= 0.26 &&
        rocks / total >= 0.04 && rocks / total <= 0.11) {
      ok = true;
    }
  }

  tiles[CASTLE.r][CASTLE.c].kind = 'castle';
  tiles[CASTLE.r][CASTLE.c].hp = CFG.castleHp;
  tiles[CASTLE.r][CASTLE.c].maxHp = CFG.castleHp;

  addBlob('tree', 6.5, 2.8, 0.8);
  addBlob('rock', 7.5, 2.3, 0.9);
  addBlob('tree', 13, 3.5, 0.75);
  addBlob('rock', 14, 2.8, 0.85);
}

function addBlob(kind, distance, radius, prob) {
  let best = null;
  let bestWater = 1e9;
  for (let i = 0; i < 16; i++) {
    const a = rand() * Math.PI * 2;
    const cr = CASTLE.r + Math.sin(a) * distance;
    const cc = CASTLE.c + Math.cos(a) * distance;
    let w = 0;
    for (let r = Math.floor(cr - radius); r <= Math.ceil(cr + radius); r++) {
      for (let c = Math.floor(cc - radius); c <= Math.ceil(cc + radius); c++) {
        if (inBounds(r, c) && tiles[r][c].kind === 'water') w++;
      }
    }
    if (w < bestWater) {
      bestWater = w;
      best = { r: cr, c: cc };
    }
  }
  for (let r = Math.floor(best.r - radius); r <= Math.ceil(best.r + radius); r++) {
    for (let c = Math.floor(best.c - radius); c <= Math.ceil(best.c + radius); c++) {
      if (!inBounds(r, c)) continue;
      const d = Math.sqrt((r - best.r) * (r - best.r) + (c - best.c) * (c - best.c));
      const t = tiles[r][c];
      if (d <= radius && t.kind === 'grass' && t.g !== 'dirt' && rand() < prob) {
        t.kind = kind;
        t.g = 'grass';
      }
    }
  }
}

let rngState = 1;
let mapSeed = 0;

function setSeed(s) {
  rngState = s >>> 0;
}

function rand() {
  rngState = (rngState + 0x6D2B79F5) | 0;
  let t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const structs = [];
let structsDirty = true;

function rebuildStructs() {
  structs.length = 0;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const t = tiles[r][c];
      if (t.kind === 'building' || t.kind === 'castle') structs.push({ r: r, c: c, t: t });
    }
  }
  structsDirty = false;
}

function newMap() {
  mapSeed = Math.floor(Math.random() * 2147483646) + 1;
  setSeed(mapSeed);
  generateMap();
  structsDirty = true;
}

function packTiles() {
  let kinds = '';
  const builds = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const t = tiles[r][c];
      if (t.kind === 'water') kinds += 'w';
      else if (t.kind === 'tree') kinds += 't';
      else if (t.kind === 'rock') kinds += 'r';
      else if (t.kind === 'castle') kinds += 'c';
      else if (t.kind === 'building') {
        kinds += 'b';
        builds.push({ r: r, c: c, type: t.type, hp: t.hp, maxHp: t.maxHp, cd: t.cd, active: t.active });
      } else kinds += 'g';
    }
  }
  return { kinds: kinds, builds: builds, castleHp: tiles[CASTLE.r][CASTLE.c].hp };
}

function unpackTiles(seed, packed) {
  mapSeed = seed;
  setSeed(seed);
  generateMap();
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const ch = packed.kinds.charAt(r * COLS + c);
      const t = tiles[r][c];
      if (ch === 'g' && (t.kind === 'tree' || t.kind === 'rock')) t.kind = 'grass';
    }
  }
  packed.builds.forEach(function (b) {
    const t = tiles[b.r][b.c];
    t.kind = 'building';
    t.type = b.type;
    t.hp = b.hp;
    t.maxHp = b.maxHp;
    t.cd = b.cd;
    t.active = b.active;
  });
  tiles[CASTLE.r][CASTLE.c].hp = packed.castleHp;
  structsDirty = true;
}

const MINI = 112;
const MINI_X = 6;
const MINI_Y = 6;
const miniCanvas = document.createElement('canvas');
miniCanvas.width = COLS;
miniCanvas.height = ROWS;
const miniCtx = miniCanvas.getContext('2d');
const miniImg = miniCtx.createImageData(COLS, ROWS);
let miniTimer = 1;
const MINI_COL = {
  water: [47, 111, 181],
  grass: [96, 150, 60],
  sand: [222, 204, 150],
  dirt: [140, 108, 72],
  tree: [28, 90, 36],
  rock: [140, 150, 156],
  building: [255, 214, 64],
  castle: [255, 255, 255]
};

function renderMini() {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const t = tiles[r][c];
      const key = t.kind === 'grass' ? t.g : t.kind;
      const col = MINI_COL[key] || MINI_COL.grass;
      const i = (r * COLS + c) * 4;
      miniImg.data[i] = col[0];
      miniImg.data[i + 1] = col[1];
      miniImg.data[i + 2] = col[2];
      miniImg.data[i + 3] = 255;
    }
  }
  miniCtx.putImageData(miniImg, 0, 0);
}

function drawMinimap() {
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = 0.92;
  ctx.drawImage(miniCanvas, MINI_X, MINI_Y, MINI, MINI);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.strokeRect(MINI_X - 1, MINI_Y - 1, MINI + 2, MINI + 2);
  ctx.strokeStyle = '#ffeb3b';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(
    MINI_X + cam.x / WORLD_W * MINI,
    MINI_Y + cam.y / WORLD_H * MINI,
    canvas.width / WORLD_W * MINI,
    canvas.height / WORLD_H * MINI
  );
  ctx.fillStyle = '#ff1744';
  for (let i = 0; i < enemies.length; i++) {
    ctx.fillRect(MINI_X + enemies[i].x / COLS * MINI - 1.5, MINI_Y + enemies[i].y / ROWS * MINI - 1.5, 3, 3);
  }
}

function inMinimap(cx, cy) {
  return cx >= MINI_X - 4 && cx <= MINI_X + MINI + 4 && cy >= MINI_Y - 4 && cy <= MINI_Y + MINI + 4;
}

function jumpMinimap(cx, cy) {
  cam.x = (cx - MINI_X) / MINI * WORLD_W - canvas.width / 2;
  cam.y = (cy - MINI_Y) / MINI * WORLD_H - canvas.height / 2;
  clampCam();
}

function saveGame() {
  if (gameOver) return;
  try {
    const packed = packTiles();
    const data = {
      v: 4,
      size: COLS,
      seed: mapSeed,
      kinds: packed.kinds,
      builds: packed.builds,
      castleHp: packed.castleHp,
      res: res,
      pop: pop,
      happy: happy,
      won: won,
      wonWave: wonWave,
      wave: wave,
      raidIn: raidIn,
      diff: diff,
      playTime: playTime,
      soldiers: soldiers,
      enemies: enemies
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch (err) {
  }
}

function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (!data || data.v !== 4 || data.size !== COLS || typeof data.kinds !== 'string') {
      return false;
    }

    unpackTiles(data.seed, { kinds: data.kinds, builds: data.builds, castleHp: data.castleHp });

    Object.assign(res, data.res);
    pop = data.pop;
    happy = data.happy;
    won = data.won;
    wonWave = data.wonWave === true;
    wave = data.wave;
    raidIn = data.raidIn;
    diff = data.diff !== undefined ? data.diff : 1;
    playTime = data.playTime !== undefined ? data.playTime : 0;

    soldiers.length = 0;
    data.soldiers.forEach(function (s) {
      soldiers.push(s);
    });
    enemies.length = 0;
    data.enemies.forEach(function (e) {
      enemies.push(e);
    });
    return true;
  } catch (err) {
    return false;
  }
}

function countNear(r, c, kind, rad) {
  let n = 0;
  for (let dr = -rad; dr <= rad; dr++) {
    for (let dc = -rad; dc <= rad; dc++) {
      const rr = r + dr;
      const cc = c + dc;
      if (inBounds(rr, cc) && tiles[rr][cc].kind === kind) n++;
    }
  }
  return n;
}

function removeNear(r, c, kind, rad) {
  const list = [];
  for (let dr = -rad; dr <= rad; dr++) {
    for (let dc = -rad; dc <= rad; dc++) {
      const rr = r + dr;
      const cc = c + dc;
      if (inBounds(rr, cc) && tiles[rr][cc].kind === kind) list.push(tiles[rr][cc]);
    }
  }
  if (list.length > 0) {
    const t = list[Math.floor(Math.random() * list.length)];
    t.kind = 'grass';
  }
}

function costText(cost) {
  return Object.keys(cost).map(function (k) {
    return RES_ICON[k] + cost[k];
  }).join(' ');
}

function canAfford(cost) {
  return Object.keys(cost).every(function (k) {
    return res[k] >= cost[k];
  });
}

function showMsg(text) {
  msgEl.textContent = text;
  clearTimeout(msgTimer);
  msgTimer = setTimeout(function () {
    msgEl.textContent = '';
  }, 3500);
}

function buildMenu() {
  menuEl.innerHTML = '';
  Object.keys(BUILDINGS).forEach(function (key) {
    const b = BUILDINGS[key];
    const btn = document.createElement('button');
    btn.dataset.key = key;
    btn.innerHTML = '<span class="ic">' + b.icon + '</span>' + b.name +
      '<br><small>' + costText(b.cost) + '</small>';
    btn.addEventListener('click', function () {
      select(key);
    });
    menuEl.appendChild(btn);
  });
  const del = document.createElement('button');
  del.dataset.key = 'demolish';
  del.className = 'del';
  del.innerHTML = '<span class="ic">🗑️</span>لابردن';
  del.addEventListener('click', function () {
    select('demolish');
  });
  menuEl.appendChild(del);
}

function select(key) {
  selected = selected === key ? null : key;
  for (let i = 0; i < menuEl.children.length; i++) {
    const btn = menuEl.children[i];
    btn.classList.toggle('sel', btn.dataset.key === selected);
  }
}

function updateDiffLabel() {
  btnDiff.textContent = '🎚 ' + DIFFS[diff].name;
}

btnHome.addEventListener('click', centerCamera);

btnPause.addEventListener('click', function () {
  paused = !paused;
  btnPause.textContent = paused ? '▶' : '⏸';
});

btnSpeed.addEventListener('click', function () {
  speedMul = speedMul === 1 ? 2 : 1;
  btnSpeed.textContent = speedMul === 1 ? '⏩ ×١' : '⏩ ×٢';
});

btnDiff.addEventListener('click', function () {
  diff = (diff + 1) % DIFFS.length;
  updateDiffLabel();
  showMsg('ئاست: ' + DIFFS[diff].name + ' (لە هێرشی داهاتووەوە کاردەکات)');
  saveGame();
});

btnStats.addEventListener('click', function () {
  statsEl.style.display = statsEl.style.display === 'block' ? 'none' : 'block';
  updateStats();
});

btnRes.addEventListener('click', function () {
  res.wood += 100;
  res.stone += 100;
  res.food += 100;
  res.gold += 100;
  updateHud();
});

btnRaid.addEventListener('click', function () {
  if (!gameOver) spawnRaid();
});

btnNew.addEventListener('click', function () {
  if (confirm('یاری نوێ دەست پێ بکرێت؟ پاشەکەوتکراوەکە دەسڕێتەوە')) {
    localStorage.removeItem(SAVE_KEY);
    gameOver = true;
    location.reload();
  }
});

function newSoldier(r, c) {
  return {
    x: c + 0.5,
    y: r + 0.5,
    hp: 10,
    maxHp: 10,
    cd: 0,
    homeR: r,
    homeC: c,
    ox: (Math.random() - 0.5) * 0.6,
    oy: (Math.random() - 0.5) * 0.6
  };
}

function raidInfo(w) {
  const d = DIFFS[diff];
  const n = Math.min(CFG.maxEnemiesPerRaid,
    Math.max(1, Math.round((CFG.raidBase + CFG.raidPerWave * w) * d.count)));
  const hp = Math.round((CFG.hpBase + CFG.hpPerWave * w) * d.hp);
  return { n: n, hp: hp };
}

function spawnRaid() {
  wave++;
  const info = raidInfo(wave);
  const side = Math.floor(Math.random() * 4);
  for (let i = 0; i < info.n; i++) {
    let x = 0;
    let y = 0;
    if (side === 0) {
      x = Math.random() * COLS;
      y = 0.2;
    } else if (side === 1) {
      x = COLS - 0.2;
      y = Math.random() * ROWS;
    } else if (side === 2) {
      x = Math.random() * COLS;
      y = ROWS - 0.2;
    } else {
      x = 0.2;
      y = Math.random() * ROWS;
    }
    enemies.push({ x: x, y: y, hp: info.hp, maxHp: info.hp, cd: 1 });
  }
  showMsg('⚠️ شەپۆلی ' + wave + ': چەتەکان لە ' + SIDE_NAMES[side] + 'ەوە دێن!');
  updateStats();
}

function tick() {
  if (gameOver) return;

  const barracks = [];
  let houses = 0;
  let teas = 0;
  let gardens = 0;
  let schoolCount = 0;
  let clinicCount = 0;
  let towerCount = 0;
  let prodWood = 0;
  let prodStone = 0;
  let prodFood = 0;
  let soldierSpend = 0;

  availWorkers = Math.max(0, pop - soldiers.length);
  let workers = availWorkers;

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const t = tiles[r][c];
      if (t.kind !== 'building') continue;

      if (t.type === 'house') {
        houses++;
        continue;
      }
      if (t.type === 'teahouse') {
        teas++;
        continue;
      }
      if (t.type === 'garden') {
        gardens++;
        continue;
      }
      if (t.type === 'school') {
        schoolCount++;
        continue;
      }
      if (t.type === 'clinic') {
        clinicCount++;
        continue;
      }
      if (t.type === 'barracks') {
        barracks.push({ r: r, c: c });
        continue;
      }
      if (t.type === 'tower') {
        towerCount++;
        continue;
      }

      if (workers <= 0) {
        t.active = false;
        continue;
      }

      if (t.type === 'woodcutter') {
        const n = countNear(r, c, 'tree', 2);
        if (n > 0) {
          workers--;
          t.active = true;
          const gain = Math.min(n, CFG.woodMax);
          res.wood += gain;
          prodWood += gain;
          if (Math.random() < CFG.treeDepleteChance) removeNear(r, c, 'tree', 2);
        } else {
          t.active = false;
        }
      } else if (t.type === 'quarry') {
        const n = countNear(r, c, 'rock', 2);
        if (n > 0) {
          workers--;
          t.active = true;
          const gain = Math.min(n, CFG.stoneMax);
          res.stone += gain;
          prodStone += gain;
          if (Math.random() < CFG.rockDepleteChance) removeNear(r, c, 'rock', 2);
        } else {
          t.active = false;
        }
      } else if (t.type === 'farm') {
        workers--;
        t.active = true;
        res.food += CFG.farmFood;
        prodFood += CFG.farmFood;
      }
    }
  }

  schools = schoolCount;
  clinics = clinicCount;
  towersCount = towerCount;
  jobsUsed = availWorkers - workers;
  cap = CFG.baseCap + houses * CFG.houseCap;
  soldierCap = barracks.length * CFG.soldierPerBarracks;

  if (barracks.length > 0 && soldiers.length < soldierCap &&
      res.gold >= CFG.soldierGold && res.food >= CFG.soldierFood &&
      pop - soldiers.length >= 2) {
    res.gold -= CFG.soldierGold;
    res.food -= CFG.soldierFood;
    soldierSpend = CFG.soldierGold;
    const b = barracks[Math.floor(Math.random() * barracks.length)];
    soldiers.push(newSoldier(b.r, b.c));
  }

  const eaten = pop * CFG.foodPerPerson;
  res.food -= eaten;
  starving = false;
  if (res.food < 0) {
    res.food = 0;
    starving = true;
  }

  happy = 45 +
    Math.min(teas, 3) * 15 +
    Math.min(gardens, 3) * 10 +
    Math.min(clinics, 2) * 8 +
    Math.min(schools, 2) * 6 -
    (starving ? 30 : 0);
  happy = Math.max(0, Math.min(100, happy));

  const taxIncome = pop * CFG.taxPerPerson * (happy / 100) * (1 + 0.25 * Math.min(schools, 2));
  const upkeep = soldiers.length * CFG.soldierUpkeep;
  res.gold += taxIncome;
  res.gold = Math.max(0, res.gold - upkeep);

  stats.wood = prodWood * PER_MIN;
  stats.stone = prodStone * PER_MIN;
  stats.food = (prodFood - eaten) * PER_MIN;
  stats.gold = (taxIncome - upkeep - soldierSpend) * PER_MIN;

  if (starving) {
    if (pop > 1 && Math.random() < 0.5) {
      pop--;
      showMsg('خەڵک برسین! کێڵگە زیاد بکە');
    }
  } else if (pop < cap && res.food >= 5 && happy >= 40 &&
             Math.random() < CFG.growthChance * happy / 100) {
    pop++;
  } else if (pop > cap) {
    pop = cap;
  }

  if (epiCd > 0) epiCd--;
  if (epiCd === 0 && pop >= 8 && pop > clinics * CLINIC_COVER &&
      Math.random() < CFG.epidemicChance * (1 - Math.min(1, clinics * CLINIC_COVER / pop))) {
    const loss = Math.max(1, Math.floor(pop * 0.1));
    pop = Math.max(1, pop - loss);
    epiCd = CFG.epidemicCooldown;
    showMsg('🤒 نەخۆشی بڵاو بووەوە و ' + loss + ' کەس مردن! نەخۆشخانە دروست بکە');
  }

  while (soldiers.length > pop) {
    soldiers.pop();
  }

  raidIn--;
  if (raidIn === 5) {
    showMsg('⚠️ چەتەکان لە ١٥ چرکەدا دێن!');
  }
  if (raidIn <= 0) {
    spawnRaid();
    raidIn = DIFFS[diff].every;
  }

  if (!won && pop >= GOAL_POP) {
    won = true;
    showMsg('🎉 شارەکەت گەیشتە ' + GOAL_POP + ' هاووڵاتی!');
  }
  if (!wonWave && wave >= GOAL_WAVE && enemies.length === 0) {
    wonWave = true;
    showMsg('🏆 سەرکەوتی! شەپۆلی ' + GOAL_WAVE + ' ت تێپەڕاند. دەتوانیت بەردەوام بیت.');
  }

  updateHud();
  saveGame();
}

function nearestTarget(x, y) {
  let best = null;
  let bd = 1e9;
  for (let i = 0; i < structs.length; i++) {
    const s = structs[i];
    if (s.t.kind !== 'building' && s.t.kind !== 'castle') continue;
    const d = dist(x, y, s.c + 0.5, s.r + 0.5);
    if (d < bd) {
      bd = d;
      best = { r: s.r, c: s.c, t: s.t, d: d };
    }
  }
  return best;
}

function nearestEnemy(x, y, maxD) {
  let best = null;
  let bd = maxD;
  for (let i = 0; i < enemies.length; i++) {
    const d = dist(x, y, enemies[i].x, enemies[i].y);
    if (d < bd) {
      bd = d;
      best = enemies[i];
    }
  }
  return best;
}

function moveToward(u, tx, ty, speed, dt) {
  const d = dist(u.x, u.y, tx, ty);
  if (d < 0.001) return;
  const step = Math.min(d, speed * dt);
  u.x += (tx - u.x) / d * step;
  u.y += (ty - u.y) / d * step;
}

function damageTile(target) {
  const t = target.t;
  t.hp -= CFG.enemyHitBuilding;
  if (t.hp <= 0) {
    if (t.kind === 'castle') {
      gameOver = true;
      t.hp = 0;
      localStorage.removeItem(SAVE_KEY);
    } else {
      t.kind = 'grass';
      t.type = null;
      t.active = false;
      t.hp = 0;
      structsDirty = true;
      miniTimer = 1;
      showMsg('چەتەکان بینایەکیان وێران کرد!');
      updateHud();
    }
  }
}

function update(dt) {
  playTime += dt;
  if (structsDirty) rebuildStructs();

  for (let i = shots.length - 1; i >= 0; i--) {
    shots[i].life -= dt;
    if (shots[i].life <= 0) shots.splice(i, 1);
  }

  for (let i = 0; i < structs.length; i++) {
    const s = structs[i];
    const t = s.t;
    const isTower = t.kind === 'building' && t.type === 'tower';
    const isCastle = t.kind === 'castle' && CFG.castleDmg > 0;
    if (!isTower && !isCastle) continue;
    t.cd -= dt;
    if (t.cd > 0) continue;
    const range = isTower ? CFG.towerRange : CFG.castleRange;
    const e = nearestEnemy(s.c + 0.5, s.r + 0.5, range);
    if (e) {
      e.hp -= isTower ? CFG.towerDmg : CFG.castleDmg;
      t.cd = 1;
      shots.push({ x1: s.c + 0.5, y1: s.r + 0.5, x2: e.x, y2: e.y, life: 0.15 });
    }
  }

  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    let foe = null;
    let fd = 0.9;
    for (let j = 0; j < soldiers.length; j++) {
      const d = dist(e.x, e.y, soldiers[j].x, soldiers[j].y);
      if (d < fd) {
        fd = d;
        foe = soldiers[j];
      }
    }
    if (foe) {
      e.cd -= dt;
      if (e.cd <= 0) {
        foe.hp -= CFG.enemyHitSoldier;
        e.cd = 1;
      }
      continue;
    }
    const target = nearestTarget(e.x, e.y);
    if (!target) continue;
    if (target.d < 0.75) {
      e.cd -= dt;
      if (e.cd <= 0) {
        e.cd = 1;
        damageTile(target);
      }
    } else {
      const er = Math.min(ROWS - 1, Math.max(0, Math.floor(e.y)));
      const ec = Math.min(COLS - 1, Math.max(0, Math.floor(e.x)));
      const slow = tiles[er][ec].kind === 'water' ? 0.5 : 1;
      moveToward(e, target.c + 0.5, target.r + 0.5, CFG.enemySpeed * slow, dt);
    }
  }

  for (let i = 0; i < soldiers.length; i++) {
    const s = soldiers[i];
    const e = nearestEnemy(s.x, s.y, 7);
    if (e) {
      const d = dist(s.x, s.y, e.x, e.y);
      if (d > 0.8) {
        moveToward(s, e.x, e.y, CFG.soldierSpeed, dt);
      } else {
        s.cd -= dt;
        if (s.cd <= 0) {
          e.hp -= CFG.soldierDmg;
          s.cd = 1;
        }
      }
    } else {
      let hr = s.homeR;
      let hc = s.homeC;
      const ht = tiles[hr][hc];
      if (ht.kind !== 'building' || ht.type !== 'barracks') {
        hr = CASTLE.r;
        hc = CASTLE.c;
        s.homeR = hr;
        s.homeC = hc;
      }
      moveToward(s, hc + 0.5 + s.ox, hr + 0.5 + s.oy, 1.2, dt);
      s.hp = Math.min(s.maxHp, s.hp + 0.5 * dt);
    }
  }

  let changed = false;
  for (let i = enemies.length - 1; i >= 0; i--) {
    if (enemies[i].hp <= 0) {
      enemies.splice(i, 1);
      res.gold += CFG.killReward;
      changed = true;
    }
  }
  for (let i = soldiers.length - 1; i >= 0; i--) {
    if (soldiers[i].hp <= 0) {
      soldiers.splice(i, 1);
      pop = Math.max(1, pop - 1);
      showMsg('سەربازێکت کوژرا');
      changed = true;
    }
  }
  if (changed) updateHud();
}

function clickTile(r, c) {
  if (!inBounds(r, c)) return;
  const t = tiles[r][c];

  if (!selected) {
    showMsg('سەرەتا بینایەک لە خوارەوە هەڵبژێرە');
    return;
  }

  if (selected === 'demolish') {
    if (t.kind !== 'building') {
      showMsg('لێرە بینا نییە');
      return;
    }
    const oldCost = BUILDINGS[t.type].cost;
    Object.keys(oldCost).forEach(function (k) {
      res[k] += Math.floor(oldCost[k] / 2);
    });
    t.kind = 'grass';
    t.type = null;
    t.active = false;
    t.hp = 0;
    structsDirty = true;
    miniTimer = 1;
    updateHud();
    saveGame();
    return;
  }

  const def = BUILDINGS[selected];

  if (t.kind === 'water') {
    showMsg('ناتوانیت لەسەر ئاو دروست بکەیت');
    return;
  }
  if (t.kind !== 'grass') {
    showMsg('ئەم شوێنە پڕە، گیا هەڵبژێرە');
    return;
  }
  if (!canAfford(def.cost)) {
    showMsg('سەرچاوەت بەس نییە');
    return;
  }
  if (selected === 'woodcutter' && countNear(r, c, 'tree', 2) === 0) {
    showMsg('دارتاش دەبێت لە نزیک دار بێت');
    return;
  }
  if (selected === 'quarry' && countNear(r, c, 'rock', 2) === 0) {
    showMsg('بەردکێش دەبێت لە نزیک بەرد بێت');
    return;
  }

  Object.keys(def.cost).forEach(function (k) {
    res[k] -= def.cost[k];
  });
  t.kind = 'building';
  t.type = selected;
  t.active = false;
  t.hp = def.hp || CFG.buildingHp;
  t.maxHp = t.hp;
  t.cd = 0;
  structsDirty = true;
  miniTimer = 1;
  updateHud();
  saveGame();
}

let drag = null;
let miniDrag = false;

function canvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  const scale = canvas.width / rect.width;
  return { x: (e.clientX - rect.left) * scale, y: (e.clientY - rect.top) * scale, scale: scale };
}

canvas.addEventListener('pointerdown', function (e) {
  e.preventDefault();
  if (gameOver) {
    location.reload();
    return;
  }
  if (drag || miniDrag) return;
  const p = canvasPoint(e);
  canvas.setPointerCapture(e.pointerId);
  if (inMinimap(p.x, p.y)) {
    miniDrag = true;
    drag = { id: e.pointerId, mini: true };
    jumpMinimap(p.x, p.y);
    return;
  }
  drag = {
    id: e.pointerId,
    sx: e.clientX,
    sy: e.clientY,
    cx: cam.x,
    cy: cam.y,
    moved: false,
    mini: false
  };
});

canvas.addEventListener('pointermove', function (e) {
  if (!drag || e.pointerId !== drag.id) return;
  if (drag.mini) {
    const p = canvasPoint(e);
    jumpMinimap(p.x, p.y);
    return;
  }
  const dx = e.clientX - drag.sx;
  const dy = e.clientY - drag.sy;
  if (!drag.moved && Math.sqrt(dx * dx + dy * dy) > 8) {
    drag.moved = true;
  }
  if (drag.moved) {
    const rect = canvas.getBoundingClientRect();
    const scale = canvas.width / rect.width;
    cam.x = drag.cx - dx * scale;
    cam.y = drag.cy - dy * scale;
    clampCam();
  }
});

canvas.addEventListener('pointerup', function (e) {
  if (!drag || e.pointerId !== drag.id) return;
  if (!drag.mini && !drag.moved) {
    const p = canvasPoint(e);
    const wx = p.x + cam.x;
    const wy = p.y + cam.y;
    clickTile(Math.floor(wy / TILE), Math.floor(wx / TILE));
  }
  drag = null;
  miniDrag = false;
});

canvas.addEventListener('pointercancel', function () {
  drag = null;
  miniDrag = false;
});

document.addEventListener('visibilitychange', function () {
  if (document.hidden) saveGame();
});
window.addEventListener('pagehide', saveGame);

function drawEmoji(icon, x, y, size) {
  ctx.font = size + 'px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.fillText(icon, x + TILE / 2, y + TILE / 2 + 1);
}

function drawHpBar(x, y, w, hp, maxHp, color) {
  ctx.fillStyle = '#000';
  ctx.fillRect(x, y, w, 4);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, hp) / maxHp, 4);
}

let animTime = 0;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function rgb(a, b, t) {
  return 'rgb(' + Math.round(lerp(a[0], b[0], t)) + ',' + Math.round(lerp(a[1], b[1], t)) + ',' + Math.round(lerp(a[2], b[2], t)) + ')';
}

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function isWaterAt(r, c) {
  return inBounds(r, c) && tiles[r][c].kind === 'water';
}

function drawGround(t, r, c, x, y) {
  const v = t.v === undefined ? 0.5 : t.v;

  if (t.kind === 'water') {
    ctx.fillStyle = rgb([84, 160, 222], [28, 84, 150], Math.min(1, v));
    ctx.fillRect(x, y, TILE, TILE);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 2; i++) {
      const ph = animTime * 0.7 + hash(r, c, 20 + i) * 6.28;
      const yy = y + 6 + i * 14 + Math.sin(ph) * 2;
      const ox = Math.cos(ph * 0.7) * 3;
      ctx.beginPath();
      ctx.moveTo(x + 4 + ox, yy);
      ctx.quadraticCurveTo(x + TILE / 2 + ox, yy - 3, x + TILE - 4 + ox, yy);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    if (inBounds(r - 1, c) && !isWaterAt(r - 1, c)) ctx.fillRect(x, y, TILE, 3);
    if (inBounds(r + 1, c) && !isWaterAt(r + 1, c)) ctx.fillRect(x, y + TILE - 3, TILE, 3);
    if (inBounds(r, c - 1) && !isWaterAt(r, c - 1)) ctx.fillRect(x, y, 3, TILE);
    if (inBounds(r, c + 1) && !isWaterAt(r, c + 1)) ctx.fillRect(x + TILE - 3, y, 3, TILE);
    return;
  }

  if (t.g === 'sand') {
    ctx.fillStyle = rgb([226, 208, 158], [206, 184, 128], hash(r, c, 1) * 0.6 + v * 0.4);
  } else if (t.g === 'dirt') {
    ctx.fillStyle = rgb([150, 118, 78], [128, 98, 62], hash(r, c, 1));
  } else {
    ctx.fillStyle = rgb([104, 170, 64], [70, 128, 44], Math.min(1, v * 0.7 + hash(r, c, 1) * 0.3));
  }
  ctx.fillRect(x, y, TILE, TILE);

  if (t.g === 'grass') {
    ctx.strokeStyle = 'rgba(40, 90, 30, 0.35)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const px = x + hash(r, c, 30 + i) * 28 + 2;
      const py = y + hash(r, c, 40 + i) * 26 + 4;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - 1.5, py - 4);
      ctx.moveTo(px, py);
      ctx.lineTo(px + 1.5, py - 4);
      ctx.stroke();
    }
    if (t.kind === 'grass' && hash(r, c, 7) > 0.93) {
      const cols = ['#fff176', '#f48fb1', '#ffffff', '#ce93d8'];
      ctx.fillStyle = cols[Math.floor(hash(r, c, 8) * 4)];
      ctx.beginPath();
      ctx.arc(x + 6 + hash(r, c, 50) * 20, y + 8 + hash(r, c, 51) * 18, 1.8, 0, 6.28);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = t.g === 'sand' ? 'rgba(140, 110, 60, 0.35)' : 'rgba(70, 50, 30, 0.3)';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(x + hash(r, c, 60 + i) * 29, y + hash(r, c, 70 + i) * 29, 2, 2);
    }
  }
}

function drawTree(r, c, x, y) {
  const h1 = hash(r, c, 1);
  const h2 = hash(r, c, 2);
  const h3 = hash(r, c, 3);
  const cx = x + TILE / 2 + (h1 - 0.5) * 6;
  const base = y + TILE * 0.82 + (h2 - 0.5) * 3;
  const s = 0.8 + h3 * 0.45;
  const sway = Math.sin(animTime * 1.2 + h1 * 6) * 1.2;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.ellipse(cx + 2, base, 9 * s, 3.5 * s, 0, 0, 6.28);
  ctx.fill();

  if (h2 > 0.5) {
    ctx.fillStyle = '#5d4037';
    ctx.fillRect(cx - 1.5, base - 5, 3, 6);
    const cols = ['#2e7d32', '#388e3c', '#43a047'];
    for (let i = 0; i < 3; i++) {
      const w = (17 - i * 3.5) * s;
      const top = base - 8 - (i + 1) * 7 * s;
      const bottom = base - 4 - i * 7 * s;
      ctx.fillStyle = cols[i];
      ctx.beginPath();
      ctx.moveTo(cx + sway * (i + 1) * 0.3, top);
      ctx.lineTo(cx + w / 2, bottom);
      ctx.lineTo(cx - w / 2, bottom);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#6d4c41';
    ctx.fillRect(cx - 2, base - 9 * s, 4, 10 * s);
    ctx.fillStyle = '#2e7d32';
    ctx.beginPath();
    ctx.arc(cx + sway * 0.5, base - 17 * s, 9 * s, 0, 6.28);
    ctx.fill();
    ctx.fillStyle = '#388e3c';
    ctx.beginPath();
    ctx.arc(cx - 5 * s + sway, base - 12 * s, 7 * s, 0, 6.28);
    ctx.fill();
    ctx.fillStyle = '#43a047';
    ctx.beginPath();
    ctx.arc(cx + 5 * s + sway, base - 12 * s, 7 * s, 0, 6.28);
    ctx.fill();
    ctx.fillStyle = 'rgba(200, 255, 180, 0.25)';
    ctx.beginPath();
    ctx.arc(cx - 2 * s + sway * 0.5, base - 19 * s, 4 * s, 0, 6.28);
    ctx.fill();
  }
}

function rockPoly(cx, cy, rad, seed1, seed2) {
  ctx.beginPath();
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * 6.28;
    const rr2 = rad * (0.75 + hash(seed1, seed2, 80 + i) * 0.4);
    const px = cx + Math.cos(a) * rr2;
    const py = cy + Math.sin(a) * rr2 * 0.75;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawRock(r, c, x, y) {
  const cx = x + TILE / 2 + (hash(r, c, 4) - 0.5) * 4;
  const cy = y + TILE * 0.62;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.ellipse(cx + 2, cy + 8, 13, 4, 0, 0, 6.28);
  ctx.fill();
  ctx.fillStyle = '#7b8a92';
  rockPoly(cx, cy, 12, r, c);
  ctx.fill();
  ctx.fillStyle = '#a7b5bc';
  rockPoly(cx - 2, cy - 3, 7, c, r);
  ctx.fill();
  if (hash(r, c, 5) > 0.45) {
    ctx.fillStyle = '#68777f';
    rockPoly(cx + 10, cy + 5, 5.5, r + 3, c + 1);
    ctx.fill();
  }
}

function drawBuilding(t, x, y) {
  const def = BUILDINGS[t.type];
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  rr(x + 3, y + 5, TILE - 4, TILE - 4, 6);
  ctx.fill();
  ctx.fillStyle = def.color;
  rr(x + 1, y + 1, TILE - 4, TILE - 5, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  rr(x + 3, y + 3, TILE - 8, 8, 4);
  ctx.fill();
  drawEmoji(def.icon, x - 1, y - 1, TILE * 0.66);
  if (def.producer && !t.active) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    rr(x + 1, y + 1, TILE - 4, TILE - 5, 6);
    ctx.fill();
  }
  if (t.hp < t.maxHp) drawHpBar(x + 2, y + 1, TILE - 6, t.hp, t.maxHp, '#ef5350');
}

function drawCastle(t, x, y) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(x + TILE / 2 + 2, y + TILE - 3, 16, 6, 0, 0, 6.28);
  ctx.fill();
  drawEmoji('🏰', x, y - 6, TILE * 1.25);
  if (t.hp < t.maxHp) drawHpBar(x + 2, y - 6, TILE - 4, t.hp, t.maxHp, '#ef5350');
}

const vignette = ctx.createRadialGradient(
  canvas.width / 2, canvas.height / 2, canvas.width * 0.3,
  canvas.width / 2, canvas.height / 2, canvas.width * 0.72
);
vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
vignette.addColorStop(1, 'rgba(0, 0, 0, 0.28)');

function draw() {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.translate(-Math.round(cam.x), -Math.round(cam.y));

  const c0 = Math.max(0, Math.floor(cam.x / TILE));
  const c1 = Math.min(COLS - 1, Math.floor((cam.x + canvas.width) / TILE));
  const r0 = Math.max(0, Math.floor(cam.y / TILE));
  const r1 = Math.min(ROWS - 1, Math.floor((cam.y + canvas.height) / TILE));
  const r2 = Math.min(ROWS - 1, r1 + 1);

  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      drawGround(tiles[r][c], r, c, c * TILE, r * TILE);
    }
  }

  for (let r = r0; r <= r2; r++) {
    for (let c = c0; c <= c1; c++) {
      const t = tiles[r][c];
      const x = c * TILE;
      const y = r * TILE;
      if (t.kind === 'tree') drawTree(r, c, x, y);
      else if (t.kind === 'rock') drawRock(r, c, x, y);
      else if (t.kind === 'building') drawBuilding(t, x, y);
      else if (t.kind === 'castle') drawCastle(t, x, y);
    }
  }

  ctx.strokeStyle = '#ffeb3b';
  ctx.lineWidth = 2;
  for (let i = 0; i < shots.length; i++) {
    ctx.beginPath();
    ctx.moveTo(shots[i].x1 * TILE, shots[i].y1 * TILE);
    ctx.lineTo(shots[i].x2 * TILE, shots[i].y2 * TILE);
    ctx.stroke();
  }

  for (let i = 0; i < soldiers.length; i++) {
    const s = soldiers[i];
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.ellipse(s.x * TILE, s.y * TILE + 8, 8, 3, 0, 0, 6.28);
    ctx.fill();
    drawEmoji('💂', s.x * TILE - TILE / 2, s.y * TILE - TILE / 2, TILE * 0.6);
    if (s.hp < s.maxHp) drawHpBar(s.x * TILE - 10, s.y * TILE - 14, 20, s.hp, s.maxHp, '#66bb6a');
  }

  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.ellipse(e.x * TILE, e.y * TILE + 8, 8, 3, 0, 0, 6.28);
    ctx.fill();
    drawEmoji('👺', e.x * TILE - TILE / 2, e.y * TILE - TILE / 2, TILE * 0.6);
    drawHpBar(e.x * TILE - 10, e.y * TILE - 14, 20, e.hp, e.maxHp, '#ef5350');
  }

  ctx.restore();

  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  drawMinimap();

  if (paused && !gameOver) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 32px sans-serif';
    ctx.fillText('⏸ ڕاگیراوە', canvas.width / 2, canvas.height / 2);
  }

  if (gameOver) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('کۆشک ڕووخا! یاری تەواو بوو', canvas.width / 2, canvas.height / 2 - 24);
    ctx.font = '18px sans-serif';
    ctx.fillText('شەپۆلی ' + wave + ' - ' + formatTime(playTime), canvas.width / 2, canvas.height / 2 + 8);
    ctx.fillText('دەست لێ بدە بۆ دووبارە یاریکردن', canvas.width / 2, canvas.height / 2 + 38);
  }
}

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return m + ':' + (s < 10 ? '0' : '') + s;
}

function signed(n) {
  const v = Math.round(n);
  return (v >= 0 ? '+' : '') + v;
}

function updateStats() {
  if (statsEl.style.display !== 'block') return;

  const next = raidInfo(wave + 1);
  const warns = [];
  if (stats.food < 0) warns.push('⚠️ خۆراک بەرەو کەمبوونەوەیە');
  if (pop >= 8 && pop > clinics * CLINIC_COVER) warns.push('⚠️ نەخۆشخانە بەس نییە');
  if (soldiers.length + towersCount < wave + 1) warns.push('⚠️ بەرگری لاوازە بۆ هێرشی داهاتوو');
  if (jobsUsed < availWorkers) warns.push('ℹ️ کرێکارێکی بێکار هەیە، بینای بەرهەمهێنەر زیاد بکە');

  let html =
    '⏱ ' + formatTime(playTime) + ' | شەپۆل ' + wave + '/' + GOAL_WAVE + ' | ئاست: ' + DIFFS[diff].name + '<br>' +
    '🌲 ' + signed(stats.wood) + '/خولەک | ⛰ ' + signed(stats.stone) + '/خولەک<br>' +
    '🌾 خالس ' + signed(stats.food) + '/خولەک | 💰 ' + signed(stats.gold) + '/خولەک<br>' +
    '⚔️ هێرشی داهاتوو: ' + next.n + ' چەتە × ' + next.hp + ' ژیان (دوای ' + (raidIn * TICK_MS / 1000) + ' چرکە)<br>' +
    '💂 ' + soldiers.length + ' سەرباز | 🗼 ' + towersCount + ' تاوەر | 👺 ' + enemies.length + ' چەتەی زیندوو';

  if (warns.length > 0) {
    html += '<br><span style="color:#ffd54f">' + warns.join('<br>') + '</span>';
  }
  statsTextEl.innerHTML = html;
}

function updateHud() {
  hudEl.innerHTML =
    '<span>' + RES_ICON.wood + ' ' + Math.floor(res.wood) + '</span>' +
    '<span>' + RES_ICON.stone + ' ' + Math.floor(res.stone) + '</span>' +
    '<span>' + RES_ICON.food + ' ' + Math.floor(res.food) + '</span>' +
    '<span>' + RES_ICON.gold + ' ' + Math.floor(res.gold) + '</span>' +
    '<span>👥 ' + pop + '/' + cap + '</span>' +
    '<span>🛠 ' + jobsUsed + '/' + availWorkers + '</span>' +
    '<span>😊 ' + Math.floor(happy) + '%</span>' +
    '<span>💂 ' + soldiers.length + '/' + soldierCap + '</span>' +
    '<span>📚 ' + schools + ' 🏥 ' + clinics * CLINIC_COVER + '</span>' +
    '<span>⚔️ ' + (raidIn * TICK_MS / 1000) + 'چ</span>';
  updateStats();
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  animTime = now / 1000;
  const eff = paused ? 0 : speedMul;
  if (!gameOver && eff > 0) {
    update(dt * eff);
    tickAcc += dt * eff * 1000;
    while (tickAcc >= TICK_MS) {
      tickAcc -= TICK_MS;
      tick();
    }
  }
  miniTimer += dt;
  if (miniTimer > 0.5) {
    renderMini();
    miniTimer = 0;
  }
  draw();
  requestAnimationFrame(loop);
}

buildMenu();
if (loadGame()) {
  showMsg('یاری پاشەکەوتکراو بارکرا');
} else {
  newMap();
}
updateDiffLabel();
centerCamera();
rebuildStructs();
tick();
requestAnimationFrame(loop);
