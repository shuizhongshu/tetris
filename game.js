// game.js — 霓虹风暴 Tetris 主逻辑
(function () {
  'use strict';

  // ===== 常量 =====
  const COLS = 10;
  const ROWS = 20;
  const EMPTY = 0;
  const BASE_DROP = 800;
  const MIN_DROP = 80;
  const DAS_DELAY = 170;
  const DAS_REPEAT = 50;

  // 方块定义: [形状矩阵, 颜色]
  const PIECES = {
    I: { shapes: [
      [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],
      [[0,0,1,0],[0,0,1,0],[0,0,1,0],[0,0,1,0]],
      [[0,0,0,0],[0,0,0,0],[1,1,1,1],[0,0,0,0]],
      [[0,1,0,0],[0,1,0,0],[0,1,0,0],[0,1,0,0]]
    ], color: '#00f5ff' },
    O: { shapes: [
      [[1,1],[1,1]],
      [[1,1],[1,1]],
      [[1,1],[1,1]],
      [[1,1],[1,1]]
    ], color: '#ffd700' },
    T: { shapes: [
      [[0,1,0],[1,1,1],[0,0,0]],
      [[0,1,0],[0,1,1],[0,1,0]],
      [[0,0,0],[1,1,1],[0,1,0]],
      [[0,1,0],[1,1,0],[0,1,0]]
    ], color: '#bf00ff' },
    S: { shapes: [
      [[0,1,1],[1,1,0],[0,0,0]],
      [[0,1,0],[0,1,1],[0,0,1]],
      [[0,0,0],[0,1,1],[1,1,0]],
      [[1,0,0],[1,1,0],[0,1,0]]
    ], color: '#39ff14' },
    Z: { shapes: [
      [[1,1,0],[0,1,1],[0,0,0]],
      [[0,0,1],[0,1,1],[0,1,0]],
      [[0,0,0],[1,1,0],[0,1,1]],
      [[0,1,0],[1,1,0],[1,0,0]]
    ], color: '#ff073a' },
    L: { shapes: [
      [[0,0,1],[1,1,1],[0,0,0]],
      [[0,1,0],[0,1,0],[0,1,1]],
      [[0,0,0],[1,1,1],[1,0,0]],
      [[1,1,0],[0,1,0],[0,1,0]]
    ], color: '#ff6600' },
    J: { shapes: [
      [[1,0,0],[1,1,1],[0,0,0]],
      [[0,1,1],[0,1,0],[0,1,0]],
      [[0,0,0],[1,1,1],[0,0,1]],
      [[0,1,0],[0,1,0],[1,1,0]]
    ], color: '#0040ff' }
  };

  const PIECE_NAMES = ['I','O','T','S','Z','L','J'];

  // 段位定义
  const RANKS = [
    { name: '青铜 III', min: 0, cls: 'rank-bronze' },
    { name: '青铜 II', min: 1000, cls: 'rank-bronze' },
    { name: '青铜 I', min: 2500, cls: 'rank-bronze' },
    { name: '白银 III', min: 5000, cls: 'rank-silver' },
    { name: '白银 II', min: 8000, cls: 'rank-silver' },
    { name: '白银 I', min: 12000, cls: 'rank-silver' },
    { name: '黄金 III', min: 20000, cls: 'rank-gold' },
    { name: '黄金 II', min: 30000, cls: 'rank-gold' },
    { name: '黄金 I', min: 50000, cls: 'rank-gold' }
  ];

  // 成就定义
  const ACHIEVEMENTS = [
    { id: 'first_play', name: '初出茅庐', desc: '首次游戏', badge: '⭐' },
    { id: 'first_tetris', name: '完美消除', desc: '首次四行消除', badge: '💎' },
    { id: 'combo5', name: '连击之王', desc: 'Combo 达到 5', badge: '🔥' },
    { id: 'gold_rank', name: '霸主', desc: '达到黄金段位', badge: '👑' },
    { id: 'score_10000', name: '万分大师', desc: '单局 10000 分', badge: '🏆' },
    { id: 'lines_100', name: '百行达人', desc: '累计消除 100 行', badge: '🚀' }
  ];

  // ===== 工具函数 =====
  function $(id) { return document.getElementById(id); }

  // 带种子的伪随机（每日挑战用）
  class SeededRandom {
    constructor(seed) { this.seed = seed; }
    next() {
      this.seed = (this.seed * 1664525 + 1013904223) & 0xFFFFFFFF;
      return (this.seed >>> 0) / 0xFFFFFFFF;
    }
  }

  function dateSeed() {
    const d = new Date();
    return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  }

  // Bag 随机
  function createBag(random) {
    const bag = [...PIECE_NAMES];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(random.next() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    return bag;
  }

  // ===== 游戏状态 =====
  let canvas, ctx, nextCanvas, nextCtx, holdCanvas, holdCtx;
  let cellSize, boardOffsetX;
  let board, current, nextPiece, holdPiece, canHold;
  let score, level, linesCleared, combo, maxCombo;
  let gameState; // 'menu' | 'playing' | 'paused' | 'over'
  let dropTimer, dropAccum;
  let dasTimer, dasDir, dasActive;
  let particles, audio;
  let random, isDaily;
  let bagQueue;
  let totalLinesAllTime;
  let achievements; // { id: bool }
  let screenFlashTimer;
  let loopRunning = false;

  // ===== 初始化 =====
  function init() {
    canvas = $('gameCanvas');
    ctx = canvas.getContext('2d');
    nextCanvas = $('nextCanvas');
    nextCtx = nextCanvas.getContext('2d');
    holdCanvas = $('holdCanvas');
    holdCtx = holdCanvas.getContext('2d');

    particles = new ParticleSystem();
    audio = new AudioManager();

    // 加载持久化数据
    totalLinesAllTime = parseInt(localStorage.getItem('tetris_totalLines') || '0');
    achievements = JSON.parse(localStorage.getItem('tetris_achievements') || '{}');

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    bindEvents();
    updateStartRank();
    showScreen('startScreen');
  }

  function resizeCanvas() {
    const isMobile = window.innerWidth <= 768;
    if (isMobile) {
      const availH = window.innerHeight - 200;
      const availW = window.innerWidth - 20;
      cellSize = Math.floor(Math.min(availW / COLS, availH / ROWS));
    } else {
      cellSize = 30;
    }
    cellSize = Math.max(cellSize, 16);
    canvas.width = COLS * cellSize;
    canvas.height = ROWS * cellSize;
    boardOffsetX = 0;

    // 缩放预览 canvas
    const previewSize = cellSize * 4;
    nextCanvas.width = previewSize;
    nextCanvas.height = previewSize;
    holdCanvas.width = previewSize;
    holdCanvas.height = previewSize;
  }

  // ===== 屏幕管理 =====
  function showScreen(id) {
    ['startScreen','pauseScreen','gameOverScreen','leaderboardScreen'].forEach(s => {
      $(s).classList.toggle('hidden', s !== id);
    });
    $('gameContainer').classList.toggle('hidden', id !== null);
  }

  function updateStartRank() {
    const rank = getRank(score || 0);
    $('startRank').textContent = '段位：' + rank.name;
    $('startRank').className = 'rank-badge ' + rank.cls;
  }

  // ===== 游戏控制 =====
  function startGame(daily) {
    audio.init();
    isDaily = daily || false;
    random = isDaily ? new SeededRandom(dateSeed()) : { next: Math.random };
    bagQueue = [];
    board = Array.from({ length: ROWS }, () => new Array(COLS).fill(EMPTY));
    score = 0; level = 1; linesCleared = 0; combo = 0; maxCombo = 0;
    holdPiece = null; canHold = true;
    dropTimer = BASE_DROP;
    dropAccum = 0;
    dasTimer = 0; dasDir = 0; dasActive = false;
    screenFlashTimer = 0;
    gameState = 'playing';
    showScreen(null);
    // 容器显示后再调整 canvas 尺寸
    resizeCanvas();
    current = spawnPiece();
    nextPiece = getFromBag();
    updateUI();
    renderHold();

    // 启动游戏循环
    if (!loopRunning) {
      loopRunning = true;
      requestAnimationFrame(gameLoop);
    }

    // 成就：首次游戏
    unlockAchievement('first_play');
  }

  function getFromBag() {
    if (bagQueue.length < 7) bagQueue.push(...createBag(random));
    return bagQueue.shift();
  }

  function spawnPiece() {
    const name = nextPiece || getFromBag();
    nextPiece = getFromBag();
    renderNext();
    const p = PIECES[name];
    const shape = p.shapes[0];
    return {
      name,
      shape,
      rotation: 0,
      color: p.color,
      x: Math.floor((COLS - shape[0].length) / 2),
      y: name === 'I' ? -1 : 0
    };
  }

  // ===== 碰撞检测 =====
  function collides(shape, ox, oy) {
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const x = ox + c, y = oy + r;
        if (x < 0 || x >= COLS || y >= ROWS) return true;
        if (y >= 0 && board[y][x]) return true;
      }
    }
    return false;
  }

  // ===== 移动与旋转 =====
  function moveLeft() {
    if (collides(current.shape, current.x - 1, current.y)) return;
    current.x--;
    audio.move();
  }

  function moveRight() {
    if (collides(current.shape, current.x + 1, current.y)) return;
    current.x++;
    audio.move();
  }

  function moveDown() {
    if (collides(current.shape, current.x, current.y + 1)) {
      lockPiece();
      return false;
    }
    current.y++;
    return true;
  }

  function softDrop() {
    if (moveDown()) {
      score += 1;
      audio.softDrop();
      updateUI();
    }
  }

  function hardDrop() {
    let dropped = 0;
    while (!collides(current.shape, current.x, current.y + 1)) {
      current.y++;
      dropped++;
    }
    score += dropped * 2;
    audio.hardDrop();
    // 冲击波粒子
    const px = boardOffsetX + current.x * cellSize;
    const py = current.y * cellSize;
    particles.emitHardDrop(px, py, cellSize, current.color);
    lockPiece();
    updateUI();
  }

  function rotate(dir) {
    const p = PIECES[current.name];
    const newRot = (current.rotation + dir + 4) % 4;
    const newShape = p.shapes[newRot];

    // 尝试基本旋转
    if (!collides(newShape, current.x, current.y)) {
      current.shape = newShape;
      current.rotation = newRot;
      audio.rotate();
      return;
    }
    // 墙踢偏移
    const kicks = [[-1,0],[1,0],[0,-1],[-2,0],[2,0]];
    for (const [dx, dy] of kicks) {
      if (!collides(newShape, current.x + dx, current.y + dy)) {
        current.x += dx;
        current.y += dy;
        current.shape = newShape;
        current.rotation = newRot;
        audio.rotate();
        return;
      }
    }
  }

  function holdSwap() {
    if (!canHold) return;
    canHold = false;
    const name = current.name;
    if (holdPiece) {
      current = spawnPieceByName(holdPiece);
    } else {
      current = spawnPiece();
    }
    holdPiece = name;
    audio.rotate();
    renderHold();
  }

  function spawnPieceByName(name) {
    const p = PIECES[name];
    const shape = p.shapes[0];
    return {
      name, shape, rotation: 0, color: p.color,
      x: Math.floor((COLS - shape[0].length) / 2),
      y: name === 'I' ? -1 : 0
    };
  }

  // ===== 锁定与消行 =====
  function lockPiece() {
    for (let r = 0; r < current.shape.length; r++) {
      for (let c = 0; c < current.shape[r].length; c++) {
        if (!current.shape[r][c]) continue;
        const y = current.y + r, x = current.x + c;
        if (y < 0) { gameOver(); return; }
        board[y][x] = current.color;
      }
    }
    clearLines();
    canHold = true;
    current = spawnPiece();
    if (collides(current.shape, current.x, current.y)) {
      gameOver();
    }
  }

  function clearLines() {
    const fullRows = [];
    for (let r = 0; r < ROWS; r++) {
      if (board[r].every(c => c !== EMPTY)) fullRows.push(r);
    }
    if (fullRows.length === 0) {
      combo = 0;
      return;
    }

    // 粒子爆破
    fullRows.forEach(r => {
      const color = board[r][Math.floor(COLS / 2)];
      particles.emitLineClear(r, COLS, cellSize, boardOffsetX, color);
    });

    // 消除行
    fullRows.forEach(r => {
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(EMPTY));
    });

    const n = fullRows.length;
    linesCleared += n;
    totalLinesAllTime += n;
    localStorage.setItem('tetris_totalLines', totalLinesAllTime);

    // 得分
    const lineScores = [0, 100, 300, 500, 800];
    combo++;
    if (combo > maxCombo) maxCombo = combo;
    const comboBonus = combo > 1 ? combo * [0, 50, 100, 200, 400][n] : 0;
    score += (lineScores[n] * level) + comboBonus;

    // 音效
    if (n === 4) {
      audio.tetris();
      showTetrisFlash();
      unlockAchievement('first_tetris');
    } else {
      audio.clear(n);
    }
    if (combo > 1) {
      audio.combo();
      showCombo(combo);
      particles.emitCombo(canvas.width / 2, canvas.height / 2, combo);
    }

    // 等级
    const newLevel = Math.floor(linesCleared / 10) + 1;
    if (newLevel > level) {
      level = newLevel;
      dropTimer = Math.max(MIN_DROP, BASE_DROP - (level - 1) * 50);
      audio.levelUp();
    }

    // 成就
    if (combo >= 5) unlockAchievement('combo5');
    if (score >= 10000) unlockAchievement('score_10000');
    if (totalLinesAllTime >= 100) unlockAchievement('lines_100');
    if (getRank(score).name.startsWith('黄金')) unlockAchievement('gold_rank');

    updateUI();
  }

  // ===== 特效展示 =====
  function showTetrisFlash() {
    const el = $('tetrisFlash');
    el.classList.remove('hidden');
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    setTimeout(() => el.classList.add('hidden'), 1500);
    // 屏幕闪白
    const flash = document.createElement('div');
    flash.className = 'screen-flash';
    document.body.appendChild(flash);
    setTimeout(() => flash.remove(), 300);
    // 震动
    canvas.parentElement.classList.add('shake');
    setTimeout(() => canvas.parentElement.classList.remove('shake'), 300);
  }

  function showCombo(n) {
    const el = $('comboPopup');
    el.textContent = `COMBO ×${n}`;
    el.style.color = n >= 5 ? '#ff073a' : n >= 3 ? '#ff6600' : '#ffd700';
    el.style.textShadow = `0 0 10px ${el.style.color}`;
    el.classList.remove('hidden');
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    setTimeout(() => el.classList.add('hidden'), 1200);
  }

  // ===== 游戏结束 =====
  function gameOver() {
    gameState = 'over';
    audio.gameOver();
    // 保存排行榜
    saveScore(score);
    // 显示结束界面
    $('finalScore').textContent = score;
    $('finalRank').textContent = getRank(score).name;
    $('finalLines').textContent = linesCleared;
    showScreen('gameOverScreen');
  }

  // ===== 渲染 =====
  function render() {
    if (!ctx || canvas.width === 0 || canvas.height === 0) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 背景网格
    ctx.strokeStyle = 'rgba(255,255,255,0.03)';
    ctx.lineWidth = 1;
    for (let r = 0; r <= ROWS; r++) {
      ctx.beginPath();
      ctx.moveTo(0, r * cellSize);
      ctx.lineTo(canvas.width, r * cellSize);
      ctx.stroke();
    }
    for (let c = 0; c <= COLS; c++) {
      ctx.beginPath();
      ctx.moveTo(c * cellSize, 0);
      ctx.lineTo(c * cellSize, canvas.height);
      ctx.stroke();
    }

    // 已锁定的方块
    if (board) {
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (board[r][c]) {
            drawCell(ctx, c, r, board[r][c]);
          }
        }
      }
    }

    if (gameState === 'playing' && current) {
      // 幽灵方块
      let ghostY = current.y;
      while (!collides(current.shape, current.x, ghostY + 1)) ghostY++;
      drawPieceShape(ctx, current.shape, current.x, ghostY, current.color, 0.2);

      // 当前方块
      drawPieceShape(ctx, current.shape, current.x, current.y, current.color, 1);
    }

    // 粒子
    particles.update();
    particles.draw(ctx);

    // 星空背景粒子（持续补充）
    if (Math.random() < 0.05) {
      particles.emitStars(canvas.width, canvas.height);
    }
  }

  function drawCell(context, col, row, color, alpha = 1) {
    const x = col * cellSize;
    const y = row * cellSize;
    const s = cellSize;
    const pad = 1;

    context.save();
    context.globalAlpha = alpha;
    // 填充
    context.fillStyle = color;
    context.fillRect(x + pad, y + pad, s - pad * 2, s - pad * 2);
    // 高光
    context.fillStyle = 'rgba(255,255,255,0.2)';
    context.fillRect(x + pad, y + pad, s - pad * 2, 3);
    context.fillRect(x + pad, y + pad, 3, s - pad * 2);
    // 发光
    context.shadowColor = color;
    context.shadowBlur = 6 * alpha;
    context.strokeStyle = color;
    context.lineWidth = 1;
    context.strokeRect(x + pad + 0.5, y + pad + 0.5, s - pad * 2 - 1, s - pad * 2 - 1);
    context.restore();
  }

  function drawPieceShape(context, shape, ox, oy, color, alpha) {
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const y = oy + r;
        if (y >= 0) drawCell(context, ox + c, y, color, alpha);
      }
    }
  }

  function renderNext() {
    renderPreview(nextCtx, nextCanvas, nextPiece);
  }

  function renderHold() {
    renderPreview(holdCtx, holdCanvas, holdPiece);
  }

  function renderPreview(context, cvs, pieceName) {
    context.clearRect(0, 0, cvs.width, cvs.height);
    if (!pieceName) return;
    const p = PIECES[pieceName];
    const shape = p.shapes[0];
    const previewCell = Math.floor(cvs.width / 5);
    const ox = Math.floor((cvs.width - shape[0].length * previewCell) / 2);
    const oy = Math.floor((cvs.height - shape.length * previewCell) / 2);

    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const x = ox + c * previewCell;
        const y = oy + r * previewCell;
        context.fillStyle = p.color;
        context.fillRect(x + 1, y + 1, previewCell - 2, previewCell - 2);
        context.save();
        context.shadowColor = p.color;
        context.shadowBlur = 6;
        context.strokeStyle = p.color;
        context.lineWidth = 1;
        context.strokeRect(x + 1.5, y + 1.5, previewCell - 3, previewCell - 3);
        context.restore();
      }
    }
  }

  // ===== UI 更新 =====
  function updateUI() {
    const rank = getRank(score);
    const rankEl = $('rankDisplay');
    rankEl.textContent = rank.name;
    rankEl.className = 'stat-value ' + rank.cls;
    $('scoreDisplay').textContent = score;
    $('levelDisplay').textContent = level;
    $('linesDisplay').textContent = linesCleared;
    $('comboDisplay').textContent = combo > 1 ? `×${combo}` : '×1';
  }

  function getRank(s) {
    for (let i = RANKS.length - 1; i >= 0; i--) {
      if (s >= RANKS[i].min) return RANKS[i];
    }
    return RANKS[0];
  }

  // ===== 排行榜 =====
  function saveScore(s) {
    if (s <= 0) return;
    const key = isDaily ? `tetris_lb_daily_${dateSeed()}` : 'tetris_lb';
    const lb = JSON.parse(localStorage.getItem(key) || '[]');
    lb.push({ score: s, rank: getRank(s).name, date: new Date().toLocaleDateString() });
    lb.sort((a, b) => b.score - a.score);
    if (lb.length > 10) lb.length = 10;
    localStorage.setItem(key, JSON.stringify(lb));
    renderMiniLeaderboard();
  }

  function renderMiniLeaderboard() {
    const key = 'tetris_lb';
    const lb = JSON.parse(localStorage.getItem(key) || '[]');
    const el = $('miniLeaderboard');
    el.innerHTML = lb.slice(0, 5).map((e, i) =>
      `<div class="lb-entry"><span class="lb-rank">${i + 1}.</span><span class="lb-score">${e.score}</span></div>`
    ).join('') || '<div style="color:var(--text-dim);font-size:0.75rem;">暂无记录</div>';
  }

  function renderFullLeaderboard(tab) {
    const key = tab === 'daily' ? `tetris_lb_daily_${dateSeed()}` : 'tetris_lb';
    const lb = JSON.parse(localStorage.getItem(key) || '[]');
    const el = $('lbList');
    el.innerHTML = lb.map((e, i) =>
      `<div class="lb-entry">
        <span class="lb-rank">${i + 1}.</span>
        <span class="lb-score">${e.score}</span>
        <span class="lb-rank-badge">${e.rank}</span>
      </div>`
    ).join('') || '<div style="color:var(--text-dim);padding:20px;">暂无记录</div>';
  }

  // ===== 成就 =====
  function unlockAchievement(id) {
    if (achievements[id]) return;
    achievements[id] = true;
    localStorage.setItem('tetris_achievements', JSON.stringify(achievements));
    const a = ACHIEVEMENTS.find(a => a.id === id);
    if (a) {
      audio.achievement();
      const el = $('achievementPopup');
      el.textContent = `${a.badge} ${a.name}：${a.desc}`;
      el.classList.remove('hidden');
      setTimeout(() => el.classList.add('hidden'), 3000);
    }
  }

  // ===== DAS 处理 =====
  function updateDAS(dt) {
    if (dasDir === 0 || gameState !== 'playing') return;
    dasTimer += dt;
    if (!dasActive && dasTimer >= DAS_DELAY) {
      dasActive = true;
      dasTimer = 0;
    }
    if (dasActive && dasTimer >= DAS_REPEAT) {
      dasTimer = 0;
      if (dasDir === -1) moveLeft();
      else if (dasDir === 1) moveRight();
    }
  }

  // ===== 游戏循环 =====
  function gameLoop(timestamp) {
    const dt = gameLoop._last ? (timestamp - gameLoop._last) : 16;
    gameLoop._last = timestamp;

    if (gameState === 'playing') {
      // 限制单帧最大 dt，防止切 tab 后异常
      const cappedDt = Math.min(dt, 100);
      updateDAS(cappedDt);
      dropAccum += cappedDt;
      if (dropAccum >= dropTimer) {
        dropAccum -= dropTimer;
        moveDown();
      }
    }

    render();
    requestAnimationFrame(gameLoop);
  }

  // ===== 事件绑定 =====
  function bindEvents() {
    // 键盘
    document.addEventListener('keydown', e => {
      if (gameState === 'playing') {
        switch (e.code) {
          case 'ArrowLeft':
          case 'KeyA':
            e.preventDefault();
            moveLeft();
            dasDir = -1; dasTimer = 0; dasActive = false;
            break;
          case 'ArrowRight':
          case 'KeyD':
            e.preventDefault();
            moveRight();
            dasDir = 1; dasTimer = 0; dasActive = false;
            break;
          case 'ArrowDown':
          case 'KeyS':
            e.preventDefault();
            softDrop();
            break;
          case 'ArrowUp':
          case 'KeyW':
            e.preventDefault();
            rotate(1);
            break;
          case 'KeyZ':
            e.preventDefault();
            rotate(-1);
            break;
          case 'Space':
            e.preventDefault();
            hardDrop();
            break;
          case 'KeyC':
          case 'ShiftLeft':
            e.preventDefault();
            holdSwap();
            break;
          case 'KeyP':
          case 'Escape':
            e.preventDefault();
            pauseGame();
            break;
        }
      } else if (gameState === 'paused') {
        if (e.code === 'KeyP' || e.code === 'Escape') {
          e.preventDefault();
          resumeGame();
        }
      }
    });

    document.addEventListener('keyup', e => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') { if (dasDir === -1) dasDir = 0; }
      if (e.code === 'ArrowRight' || e.code === 'KeyD') { if (dasDir === 1) dasDir = 0; }
    });

    // 按钮
    $('btnStart').addEventListener('click', () => startGame(false));
    $('btnDaily').addEventListener('click', () => startGame(true));
    $('btnResume').addEventListener('click', resumeGame);
    $('btnRestart').addEventListener('click', () => startGame(isDaily));
    $('btnPause').addEventListener('click', () => {
      if (gameState === 'playing') pauseGame();
      else if (gameState === 'paused') resumeGame();
    });
    $('btnSound').addEventListener('click', () => {
      audio.init();
      const muted = audio.toggleMute();
      $('btnSound').textContent = muted ? '🔇' : '🔊';
    });
    $('btnLeaderboard').addEventListener('click', () => {
      renderFullLeaderboard('allTime');
      showScreen('leaderboardScreen');
    });
    $('btnCloseLB').addEventListener('click', () => showScreen('gameOverScreen'));

    // 排行榜 Tab
    document.querySelectorAll('.lb-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.lb-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        renderFullLeaderboard(tab.dataset.tab);
      });
    });

    // 手机端按钮
    document.querySelectorAll('.ctrl-btn').forEach(btn => {
      const action = btn.dataset.action;
      const handler = e => {
        e.preventDefault();
        if (gameState !== 'playing') return;
        switch (action) {
          case 'left': moveLeft(); dasDir = -1; dasTimer = 0; dasActive = false; break;
          case 'right': moveRight(); dasDir = 1; dasTimer = 0; dasActive = false; break;
          case 'down': softDrop(); break;
          case 'rotate': rotate(1); break;
          case 'hardDrop': hardDrop(); break;
          case 'hold': holdSwap(); break;
        }
      };
      btn.addEventListener('touchstart', handler, { passive: false });
      btn.addEventListener('mousedown', handler);
      const stopHandler = () => { dasDir = 0; };
      btn.addEventListener('touchend', stopHandler);
      btn.addEventListener('mouseup', stopHandler);
      btn.addEventListener('touchcancel', stopHandler);
    });

    // 手势（滑动操作）
    let touchStartX = 0, touchStartY = 0, touchStartTime = 0;
    canvas.addEventListener('touchstart', e => {
      const t = e.touches[0];
      touchStartX = t.clientX;
      touchStartY = t.clientY;
      touchStartTime = Date.now();
    }, { passive: true });

    canvas.addEventListener('touchend', e => {
      if (gameState !== 'playing') return;
      const t = e.changedTouches[0];
      const dx = t.clientX - touchStartX;
      const dy = t.clientY - touchStartY;
      const dt = Date.now() - touchStartTime;
      if (dt > 300) return; // 太慢不算滑动

      const absDx = Math.abs(dx), absDy = Math.abs(dy);
      if (absDx < 20 && absDy < 20) {
        // 点击 → 旋转
        rotate(1);
        return;
      }
      if (absDy > absDx) {
        if (dy > 30) hardDrop(); // 下滑 → 硬降
        else if (dy < -30) rotate(1); // 上滑 → 旋转
      } else {
        if (dx > 30) moveRight();
        else if (dx < -30) moveLeft();
      }
    }, { passive: true });

    renderMiniLeaderboard();
  }

  function pauseGame() {
    if (gameState !== 'playing') return;
    gameState = 'paused';
    showScreen('pauseScreen');
  }

  function resumeGame() {
    if (gameState !== 'paused') return;
    gameState = 'playing';
    dropAccum = 0;
    gameLoop._last = 0;
    showScreen(null);
  }

  // ===== 启动 =====
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
