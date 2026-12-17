const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const hudEl = document.getElementById('hud');

const COLS = 16;
const ROWS = 16;
const TILE = canvas.width / COLS;
const CASTLE = { r: 8, c: 8 };

const RES_ICON = { wood: '🌲', stone: '⛰', food: '🌾', gold: '💰' };
const res = { wood: 50, stone: 20, food: 30, gold: 30 };
let pop = 4;
let cap = 4;
let happy = 45;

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
    tiles[r][c] = { kind };
  }
}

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
    '<span>😊 ' + happy + '%</span>';
}

updateHud();
draw();
