const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const hudEl = document.getElementById('hud');
const msgEl = document.getElementById('msg');
const menuEl = document.getElementById('menu');

const COLS = 16;
const ROWS = 16;
const TILE = canvas.width / COLS;
const CASTLE = { r: 8, c: 8 };
const TICK_MS = 3000;
const GOAL_POP = 40;

const RES_ICON = { wood: '🌲', stone: '⛰', food: '🌾', gold: '💰' };
const res = { wood: 50, stone: 20, food: 30, gold: 30 };
let pop = 4;
let cap = 4;
let happy = 45;
let jobsUsed = 0;
let starving = false;
let won = false;

const BUILDINGS = {
  house: { icon: '🏠', name: 'خانوو', cost: { wood: 15, stone: 5 }, color: '#8d6e63' },
  woodcutter: { icon: '🪓', name: 'دارتاش', cost: { wood: 10, gold: 5 }, color: '#6d4c41', producer: true },
  quarry: { icon: '⛏️', name: 'بەردکێش', cost: { wood: 15, gold: 10 }, color: '#78909c', producer: true },
  farm: { icon: '🌾', name: 'کێڵگە', cost: { wood: 20, gold: 10 }, color: '#c0a030', producer: true },
  teahouse: { icon: '☕', name: 'چایخانە', cost: { wood: 25, stone: 10, gold: 20 }, color: '#a1665a' },
  garden: { icon: '🌷', name: 'باخچە', cost: { wood: 10, stone: 5, gold: 15 }, color: '#66bb6a' }
};

let selected = null;
let msgTimer = null;

const tiles = [];
for (let r = 0; r < ROWS; r++) {
  tiles[r] = [];
  for (let c = 0; c < COLS; c++) {
    const nearCastle = Math.abs(r - CASTLE.r) <= 2 && Math.abs(c - CASTLE.c) <= 2;
    let kind = 'grass';
    if (r === CASTLE.r && c === CASTLE.c) {
      kind = 'castle';
    } else if (!nearCastle) {
      const x = Math.random();
      if (x < 0.22) kind = 'tree';
      else if (x < 0.30) kind = 'rock';
    }
    tiles[r][c] = { kind: kind, type: null, active: false };
  }
}

function inBounds(r, c) {
  return r >= 0 && c >= 0 && r < ROWS && c < COLS;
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
  }, 2500);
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

function tick() {
  let workers = pop;
  let houses = 0;
  let teas = 0;
  let gardens = 0;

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

      if (workers <= 0) {
        t.active = false;
        continue;
      }

      if (t.type === 'woodcutter') {
        const n = countNear(r, c, 'tree', 2);
        if (n > 0) {
          workers--;
          t.active = true;
          res.wood += Math.min(n, 3);
          if (Math.random() < 0.25) removeNear(r, c, 'tree', 2);
        } else {
          t.active = false;
        }
      } else if (t.type === 'quarry') {
        const n = countNear(r, c, 'rock', 2);
        if (n > 0) {
          workers--;
          t.active = true;
          res.stone += Math.min(n, 2);
          if (Math.random() < 0.2) removeNear(r, c, 'rock', 2);
        } else {
          t.active = false;
        }
      } else if (t.type === 'farm') {
        workers--;
        t.active = true;
        res.food += 4;
      }
    }
  }

  jobsUsed = pop - workers;
  cap = 4 + houses * 4;

  res.food -= pop * 0.25;
  starving = false;
  if (res.food < 0) {
    res.food = 0;
    starving = true;
  }

  happy = 45 + Math.min(teas, 3) * 15 + Math.min(gardens, 3) * 10 - (starving ? 30 : 0);
  happy = Math.max(0, Math.min(100, happy));

  res.gold += pop * 0.5 * (happy / 100);

  if (starving) {
    if (pop > 1 && Math.random() < 0.5) {
      pop--;
      showMsg('خەڵک برسین! کێڵگە زیاد بکە');
    }
  } else if (pop < cap && res.food >= 5 && happy >= 40) {
    pop++;
  } else if (pop > cap) {
    pop = cap;
  }

  if (!won && pop >= GOAL_POP) {
    won = true;
    showMsg('سەرکەوتی! شارەکەت گەیشتە ' + GOAL_POP + ' هاووڵاتی');
  }

  updateHud();
  draw();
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
    updateHud();
    draw();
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
  updateHud();
  draw();
}

canvas.addEventListener('pointerdown', function (e) {
  e.preventDefault();
  const rect = canvas.getBoundingClientRect();
  const c = Math.floor((e.clientX - rect.left) / rect.width * COLS);
  const r = Math.floor((e.clientY - rect.top) / rect.height * ROWS);
  clickTile(r, c);
});

function drawEmoji(icon, x, y, size) {
  ctx.font = size + 'px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.fillText(icon, x + TILE / 2, y + TILE / 2 + 1);
}

function draw() {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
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
      } else if (t.kind === 'building') {
        const def = BUILDINGS[t.type];
        ctx.fillStyle = def.color;
        ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
        drawEmoji(def.icon, x, y, TILE * 0.7);
        if (def.producer && !t.active) {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
          ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
        }
      }
    }
  }
}

function updateHud() {
  hudEl.innerHTML =
    '<span>' + RES_ICON.wood + ' ' + Math.floor(res.wood) + '</span>' +
    '<span>' + RES_ICON.stone + ' ' + Math.floor(res.stone) + '</span>' +
    '<span>' + RES_ICON.food + ' ' + Math.floor(res.food) + '</span>' +
    '<span>' + RES_ICON.gold + ' ' + Math.floor(res.gold) + '</span>' +
    '<span>👥 ' + pop + '/' + cap + '</span>' +
    '<span>🛠 ' + jobsUsed + '/' + pop + '</span>' +
    '<span>😊 ' + Math.floor(happy) + '%</span>';
}

buildMenu();
updateHud();
draw();
setInterval(tick, TICK_MS);
