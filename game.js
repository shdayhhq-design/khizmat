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

const COLS = 32;
const ROWS = 32;
const TILE = 32;
const WORLD_W = COLS * TILE;
const WORLD_H = ROWS * TILE;
const CASTLE = { r: 16, c: 16 };
const TICK_MS = 3000;
const PER_MIN = 60000 / TICK_MS;
const GOAL_POP = 40;
const GOAL_WAVE = 12;
const CLINIC_COVER = 12;
const SAVE_KEY = 'khizmat_save_v2';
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
  enemySpeed: 0.9,
  enemyHitBuilding: 1,
  enemyHitSoldier: 2,
  killReward: 3,
  epidemicChance: 0.04,
  epidemicCooldown: 20,
  raidBase: 1,
  raidPerWave: 1.15,
  hpBase: 5,
  hpPerWave: 1.75,
  maxEnemiesPerRaid: 20
};

const DIFFS = [
  { name: 'ئاسان', first: 70, every: 40, count: 0.7, hp: 0.8 },
  { name: 'ناوەند', first: 60, every: 35, count: 1, hp: 1 },
  { name: 'قورس', first: 55, every: 32, count: 1.05, hp: 1 }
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
for (let r = 0; r < ROWS; r++) {
  tiles[r] = [];
  for (let c = 0; c < COLS; c++) {
    const nearCastle = Math.abs(r - CASTLE.r) <= 3 && Math.abs(c - CASTLE.c) <= 3;
    let kind = 'grass';
    let hp = 0;
    if (r === CASTLE.r && c === CASTLE.c) {
      kind = 'castle';
      hp = CFG.castleHp;
    } else if (!nearCastle) {
      const x = Math.random();
      if (x < 0.20) kind = 'tree';
      else if (x < 0.27) kind = 'rock';
    }
    tiles[r][c] = { kind: kind, type: null, active: false, hp: hp, maxHp: hp, cd: 0 };
  }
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

function saveGame() {
  if (gameOver) return;
  try {
    const data = {
      v: 2,
      res: res,
      pop: pop,
      happy: happy,
      won: won,
      wonWave: wonWave,
      wave: wave,
      raidIn: raidIn,
      diff: diff,
      playTime: playTime,
      tiles: tiles,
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
    if (!data || data.v !== 2 || data.tiles.length !== ROWS || data.tiles[0].length !== COLS) {
      return false;
    }

    Object.assign(res, data.res);
    pop = data.pop;
    happy = data.happy;
    won = data.won;
    wonWave = data.wonWave === true;
    wave = data.wave;
    raidIn = data.raidIn;
    diff = data.diff !== undefined ? data.diff : 1;
    playTime = data.playTime !== undefined ? data.playTime : 0;

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        Object.assign(tiles[r][c], data.tiles[r][c]);
      }
    }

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

function inBounds(r, c) {
  return r >= 0 && c >= 0 && r < ROWS && c < COLS;
}

function dist(x1, y1, x2, y2) {
  return Math.sqrt((x1 - x2) * (x1 - x2) + (y1 - y2) * (y1 - y2));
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
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const t = tiles[r][c];
      if (t.kind !== 'building' && t.kind !== 'castle') continue;
      const d = dist(x, y, c + 0.5, r + 0.5);
      if (d < bd) {
        bd = d;
        best = { r: r, c: c, t: t, d: d };
      }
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
      showMsg('چەتەکان بینایەکیان وێران کرد!');
      updateHud();
    }
  }
}

function update(dt) {
  playTime += dt;

  for (let i = shots.length - 1; i >= 0; i--) {
    shots[i].life -= dt;
    if (shots[i].life <= 0) shots.splice(i, 1);
  }

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const t = tiles[r][c];
      const isTower = t.kind === 'building' && t.type === 'tower';
      const isCastle = t.kind === 'castle' && CFG.castleDmg > 0;
      if (!isTower && !isCastle) continue;
      t.cd -= dt;
      if (t.cd > 0) continue;
      const range = isTower ? CFG.towerRange : CFG.castleRange;
      const e = nearestEnemy(c + 0.5, r + 0.5, range);
      if (e) {
        e.hp -= isTower ? CFG.towerDmg : CFG.castleDmg;
        t.cd = 1;
        shots.push({ x1: c + 0.5, y1: r + 0.5, x2: e.x, y2: e.y, life: 0.15 });
      }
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
      moveToward(e, target.c + 0.5, target.r + 0.5, CFG.enemySpeed, dt);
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
    updateHud();
    saveGame();
    return;
  }

  const def = BUILDINGS[selected];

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
  updateHud();
  saveGame();
}

let drag = null;

canvas.addEventListener('pointerdown', function (e) {
  e.preventDefault();
  if (gameOver) {
    location.reload();
    return;
  }
  if (drag) return;
  canvas.setPointerCapture(e.pointerId);
  drag = {
    id: e.pointerId,
    sx: e.clientX,
    sy: e.clientY,
    cx: cam.x,
    cy: cam.y,
    moved: false
  };
});

canvas.addEventListener('pointermove', function (e) {
  if (!drag || e.pointerId !== drag.id) return;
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
  if (!drag.moved) {
    const rect = canvas.getBoundingClientRect();
    const scale = canvas.width / rect.width;
    const wx = (e.clientX - rect.left) * scale + cam.x;
    const wy = (e.clientY - rect.top) * scale + cam.y;
    clickTile(Math.floor(wy / TILE), Math.floor(wx / TILE));
  }
  drag = null;
});

canvas.addEventListener('pointercancel', function () {
  drag = null;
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

function draw() {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.translate(-Math.round(cam.x), -Math.round(cam.y));

  const c0 = Math.max(0, Math.floor(cam.x / TILE));
  const c1 = Math.min(COLS - 1, Math.floor((cam.x + canvas.width) / TILE));
  const r0 = Math.max(0, Math.floor(cam.y / TILE));
  const r1 = Math.min(ROWS - 1, Math.floor((cam.y + canvas.height) / TILE));

  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const t = tiles[r][c];
      const x = c * TILE;
      const y = r * TILE;

      ctx.fillStyle = (r + c) % 2 === 0 ? '#43a047' : '#3b9640';
      ctx.fillRect(x, y, TILE, TILE);

      if (t.kind === 'tree') {
        drawEmoji('🌲', x, y, TILE * 0.8);
      } else if (t.kind === 'rock') {
        ctx.fillStyle = '#90a4ae';
        ctx.beginPath();
        ctx.ellipse(x + TILE / 2, y + TILE / 2 + 2, TILE * 0.36, TILE * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#b0bec5';
        ctx.beginPath();
        ctx.ellipse(x + TILE / 2 - 3, y + TILE / 2, TILE * 0.16, TILE * 0.12, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (t.kind === 'castle') {
        ctx.fillStyle = '#757575';
        ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
        drawEmoji('🏰', x, y, TILE * 0.8);
        if (t.hp < t.maxHp) drawHpBar(x + 2, y + 1, TILE - 4, t.hp, t.maxHp, '#ef5350');
      } else if (t.kind === 'building') {
        const def = BUILDINGS[t.type];
        ctx.fillStyle = def.color;
        ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
        drawEmoji(def.icon, x, y, TILE * 0.7);
        if (def.producer && !t.active) {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
          ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
        }
        if (t.hp < t.maxHp) drawHpBar(x + 2, y + 1, TILE - 4, t.hp, t.maxHp, '#ef5350');
      }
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
    drawEmoji('💂', s.x * TILE - TILE / 2, s.y * TILE - TILE / 2, TILE * 0.6);
    if (s.hp < s.maxHp) drawHpBar(s.x * TILE - 10, s.y * TILE - 14, 20, s.hp, s.maxHp, '#66bb6a');
  }

  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    drawEmoji('👺', e.x * TILE - TILE / 2, e.y * TILE - TILE / 2, TILE * 0.6);
    drawHpBar(e.x * TILE - 10, e.y * TILE - 14, 20, e.hp, e.maxHp, '#ef5350');
  }

  ctx.restore();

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
  const eff = paused ? 0 : speedMul;
  if (!gameOver && eff > 0) {
    update(dt * eff);
    tickAcc += dt * eff * 1000;
    while (tickAcc >= TICK_MS) {
      tickAcc -= TICK_MS;
      tick();
    }
  }
  draw();
  requestAnimationFrame(loop);
}

buildMenu();
if (loadGame()) {
  showMsg('یاری پاشەکەوتکراو بارکرا');
}
updateDiffLabel();
centerCamera();
tick();
requestAnimationFrame(loop);
