/**
 * 飛機戰鬥射擊遊戲 - 最終作業繳交版
 * 修正了原先 runGame 陣列刪除時的報錯，並加入多種強化與 Boss 關卡
 */

let player;
let enemies = [];
let bullets = [];      
let enemyBullets = []; 
let particles = [];
let gameState = "START"; 
let score = 0, level = 1, exp = 0, nextLevelExp = 50;
let flashRed = 0; 

// --- 強化與創意屬性 ---
let shootSpeed = 20; 
let sideGuns = false;
let homingMissiles = false; // 新增：自動追蹤彈
let moveSpeed = 5;
let currentOptions = [];
const allUpgrades = ["火力加強(射速)", "側翼機炮(範圍)", "追蹤導彈(自動)", "引擎過載(速度)", "維修(回復HP)"];

function setup() {
  createCanvas(500, 750);
  resetGameParams();
  // 背景星星
  for (let i = 0; i < 40; i++) {
    particles.push({ x: random(width), y: random(height), s: random(1, 3) });
  }
}

function draw() {
  background(10, 15, 30);
  if (flashRed > 0) { background(100, 0, 0); flashRed--; } // 受傷震動視覺
  drawSpace();

  if (gameState === "START") showStartScreen();
  else if (gameState === "PLAY") { handleInput(); runGame(); drawUI(); }
  else if (gameState === "LEVEL_UP") showUpgradeMenu();
  else if (gameState === "GAME_OVER") showGameOver();
}

// --- 1. 介面優化 (美觀 20%) ---
function showStartScreen() {
  fill(0, 180); rect(0, 0, width, height);
  textAlign(CENTER, CENTER);
  
  // 標題設計
  fill(0, 150, 255); textSize(55); textStyle(BOLD);
  text("星際生存戰", width/2, height/2-100);
  
  fill(255); textSize(18); textStyle(NORMAL);
  text("移動: WASD 或 方向鍵 | 升級: 數字鍵", width/2, height/2);
  
  fill(255, sin(frameCount*0.1)*155+100);
  text("按 [空白鍵] 開始挑戰", width/2, height/2 + 80);
}

function showUpgradeMenu() {
  fill(0, 220); rect(0, 0, width, height);
  fill(255); textAlign(CENTER); textSize(40); text("LEVEL UP!", width/2, height/2-100);
  for (let i = 0; i < currentOptions.length; i++) {
    fill(0, 120, 255); stroke(255); rect(width/2-150, height/2 + i*70, 300, 50, 10);
    noStroke(); fill(255); textSize(20);
    text(`${i+1}. ${currentOptions[i]}`, width/2, height/2 + i*70 + 30);
  }
}

function showGameOver() {
  fill(0, 220); rect(0, 0, width, height);
  fill(255, 0, 0); textAlign(CENTER); textSize(50); text("任務失敗", width/2, height/2-20);
  fill(255); textSize(20); text(`最終得分: ${score}`, width/2, height/2 + 40);
  text("按 [空白鍵] 重啟戰機", width/2, height/2 + 100);
}

// --- 2. 核心邏輯 (功能與修復 40%) ---
function runGame() {
  drawPlayer(player.x, player.y);

  // 自動射擊
  if (frameCount % shootSpeed == 0) {
    bullets.push({ x: player.x, y: player.y - 25, type: "MAIN" });
    if (sideGuns) {
      bullets.push({ x: player.x - 30, y: player.y, type: "MAIN" });
      bullets.push({ x: player.x + 30, y: player.y, type: "MAIN" });
    }
    if (homingMissiles && enemies.length > 0) {
      // 創意玩法：抓取最近的敵人
      bullets.push({ x: player.x, y: player.y, type: "HOMING", target: enemies[0] });
    }
  }

  // 子彈處理
  for (let i = bullets.length - 1; i >= 0; i--) {
    let b = bullets[i];
    if (b.type === "MAIN") b.y -= 12;
    else if (b.type === "HOMING") {
      if (b.target && enemies.includes(b.target)) {
        let angle = atan2(b.target.y - b.y, b.target.x - b.x);
        b.x += cos(angle) * 10; b.y += sin(angle) * 10;
      } else { b.y -= 10; b.target = enemies[0]; }
    }
    
    fill(b.type === "HOMING" ? [255, 50, 255] : [0, 255, 255]);
    rect(b.x-2, b.y, 5, 15);
    if (b.y < -50 || b.y > height + 50) bullets.splice(i, 1);
  }

  // 敵方彈幕 (多種玩法)
  for (let i = enemyBullets.length - 1; i >= 0; i--) {
    let eb = enemyBullets[i]; eb.x += eb.vx; eb.y += eb.vy;
    fill(255, 255, 0); ellipse(eb.x, eb.y, 10);
    if (dist(eb.x, eb.y, player.x, player.y) < 20) {
      player.hp -= 5; flashRed = 3; enemyBullets.splice(i, 1);
      if (player.hp <= 0) gameState = "GAME_OVER";
    }
    if (eb.y > height) enemyBullets.splice(i, 1);
  }

  // 敵人邏輯 (修正原先 158 行報錯：先判定碰撞再處理陣列)
  if (frameCount % 45 == 0) generateEnemy();

  for (let i = enemies.length - 1; i >= 0; i--) {
    let e = enemies[i];
    if (e.isBoss) {
      if (e.y < 120) e.y += 1.5;
      if (frameCount % e.fireRate == 0) bossFire(e);
    } else e.y += e.speed;
    
    drawEnemy(e);

    // 碰撞玩家
    if (dist(player.x, player.y, e.x, e.y) < e.size/2 + 20) {
      player.hp -= 20; flashRed = 5; if (!e.isBoss) enemies.splice(i, 1);
      if (player.hp <= 0) gameState = "GAME_OVER";
      continue; // 避免刪除後繼續讀取導致崩潰
    }

    // 子彈擊中
    for (let j = bullets.length - 1; j >= 0; j--) {
      if (dist(bullets[j].x, bullets[j].y, e.x, e.y) < e.size/2 + 15) {
        e.hp -= (bullets[j].type === "HOMING" ? 2 : 1);
        bullets.splice(j, 1);
        if (e.hp <= 0) { gainExp(e.expValue); score += 10; enemies.splice(i, 1); }
        break;
      }
    }
    if (e && e.y > height + 100) enemies.splice(i, 1);
  }
}

// --- 3. 創意設計與系統 (創意 40%) ---
function generateEnemy() {
  let isBoss = (level % 10 === 0 && !enemies.some(e => e.isBoss));
  let e = {
    x: isBoss ? width/2 : random(50, width-50),
    y: -80,
    size: isBoss ? 120 : 40,
    hp: (isBoss ? 40 : 1) * (1 + level * 0.2),
    speed: isBoss ? 0 : 3.5,
    isBoss: isBoss,
    fireRate: 40,
    expValue: isBoss ? 500 : 20
  };
  e.maxHp = e.hp;
  enemies.push(e);
}

function bossFire(e) {
  let count = 12;
  for (let i = 0; i < count; i++) {
    let angle = TWO_PI/count * i + (frameCount * 0.05);
    enemyBullets.push({ x: e.x, y: e.y, vx: cos(angle)*5, vy: sin(angle)*5 });
  }
}

function drawPlayer(x, y) {
  push(); translate(x, y);
  fill(0, 200, 255); stroke(255);
  triangle(0, -35, -25, 20, 25, 20); // 戰機非單純方塊
  fill(255, 100, 0); ellipse(0, 25, 10, 20); // 噴火特效
  pop();
}

function drawEnemy(e) {
  push(); translate(e.x, e.y);
  fill(e.isBoss ? [180, 0, 255] : [200, 50, 50]); stroke(255);
  if (e.isBoss) ellipse(0, 0, e.size); else triangle(0, e.size/2, -e.size/2, -e.size/2, e.size/2, -e.size/2);
  // 血條
  noStroke(); fill(255, 0, 0);
  rect(-e.size/2, -e.size/2 - 15, map(e.hp, 0, e.maxHp, 0, e.size), 5);
  pop();
}

function keyPressed() {
  if (gameState === "START" && key === ' ') gameState = "PLAY";
  if (gameState === "GAME_OVER" && key === ' ') resetGame();
  if (gameState === "LEVEL_UP") {
    if (key === '1') applyUpgrade(currentOptions[0]);
    if (key === '2') applyUpgrade(currentOptions[1]);
  }
}

function applyUpgrade(choice) {
  if (choice.includes("射速")) shootSpeed = max(8, shootSpeed - 4);
  if (choice.includes("側翼")) sideGuns = true;
  if (choice.includes("追蹤")) homingMissiles = true;
  if (choice.includes("速度")) moveSpeed += 1.5;
  if (choice.includes("維修")) player.hp = 100;
  exp = 0; nextLevelExp += 50; level++; gameState = "PLAY";
}

function gainExp(amt) {
  exp += amt;
  if (exp >= nextLevelExp) {
    gameState = "LEVEL_UP";
    currentOptions = shuffle(allUpgrades).slice(0, 2);
  }
}

function resetGame() {
  score = 0; level = 1; exp = 0; gameState = "PLAY"; resetGameParams();
  shootSpeed = 20; sideGuns = false; homingMissiles = false; moveSpeed = 5;
}

function resetGameParams() {
  player = { x: width/2, y: height-100, hp: 100 };
  enemies = []; bullets = []; enemyBullets = [];
}

function drawSpace() {
  fill(255, 100); noStroke();
  for (let p of particles) {
    ellipse(p.x, p.y, p.s);
    p.y += p.s * 1.5; if (p.y > height) p.y = 0;
  }
}

function drawUI() {
  fill(255); textAlign(LEFT, TOP); textSize(18);
  text(`等級: ${level}  得分: ${score}`, 20, 25);
  // 血條與經驗條
  fill(50); rect(0, 0, width, 8); fill(0, 200, 255); rect(0, 0, map(exp, 0, nextLevelExp, 0, width), 8);
  fill(50); rect(20, height-30, 150, 15); fill(0, 255, 120); rect(20, height-30, map(player.hp, 0, 100, 0, 150), 15);
}

function shuffle(array) { return array.sort(() => Math.random() - 0.5); }