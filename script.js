// ★ 숫자를 바꿔 보세요
const GRAVITY = 0.3;   // 아래로 당기는 힘
const POWER = 0.16;    // 새총의 힘
const SHOTS = 5;       // 눈덩이 개수
const COLORS = { "지각": "#845ef7", "결석": "#2f9e44", "조퇴": "#f76707" };  // 몬스터 색

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const GROUND = 400;                  // 땅 높이
const START = { x: 140, y: 310 };    // 새총 위치

// ★ 단계: [가로 위치, 얼음 개수, 몬스터 이름]
const STAGES = [
  [[550, 0, "지각"]],
  [[500, 1, "지각"], [660, 1, "조퇴"]],
  [[500, 1, "지각"], [600, 2, "결석"], [700, 1, "조퇴"]],
  [[470, 2, "지각"], [560, 0, "조퇴"], [640, 3, "결석"], [730, 0, "지각"]],
  [[450, 1, "지각"], [520, 3, "결석"], [600, 2, "조퇴"], [670, 4, "결석"], [745, 1, "지각"]],
];

let ball, things, score, left, dragging, puffs, stage, startScore;

// 처음부터
function reset() {
  stage = 0;
  score = 0;
  loadStage();
}
// 지금 단계 만들기
function loadStage() {
  startScore = score;
  left = SHOTS;
  dragging = false;
  puffs = [];
  newBall();
  things = [];
  for (const [x, count, name] of STAGES[stage]) {
    for (let i = 1; i <= count; i++) things.push(ice(x, GROUND - 60 * i));
    things.push(monster(x, GROUND - 60 * count - 56, name));
  }
  showScore();
}
function cleared() { return monstersLeft() === 0; }
function failed()  { return !cleared() && left === 0 && !ball.flying; }
function lastStage() { return stage === STAGES.length - 1; }
// 같은 단계 다시
function retry() {
  score = startScore;
  loadStage();
}
function ice(x, y)     { return { type: "ice", x: x, y: y, w: 46, h: 60, vy: 0 }; }
function monster(x, y, name) { return { type: "monster", name: name, x: x, y: y, w: 46, h: 56, vy: 0 }; }
function newBall()     { ball = { x: START.x, y: START.y, vx: 0, vy: 0, r: 16, flying: false }; }

function showScore() {
  document.getElementById("stage").textContent = stage + 1;
  document.getElementById("score").textContent = score;
  document.getElementById("left").textContent = left;
}
function monstersLeft() { return things.filter(t => t.type === "monster").length; }

// 마우스나 손가락 위치
function point(e) {
  const box = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - box.left) * canvas.width / box.width,
    y: (e.clientY - box.top) * canvas.height / box.height,
  };
}

// 당기기
canvas.onpointerdown = function (e) {
  if (cleared() && !lastStage()) { stage++; loadStage(); return; }  // 다음 단계
  if (failed()) { retry(); return; }
  const p = point(e);
  if (!ball.flying && left > 0 && monstersLeft() > 0 && Math.hypot(p.x - ball.x, p.y - ball.y) < 60) {
    dragging = true;
    canvas.setPointerCapture(e.pointerId);
  }
};
canvas.onpointermove = function (e) {
  if (!dragging) return;
  const p = point(e);
  const dx = p.x - START.x, dy = p.y - START.y;
  const far = Math.max(1, Math.hypot(dx, dy) / 90);   // 최대로 당기는 길이
  ball.x = START.x + dx / far;
  ball.y = START.y + dy / far;
};

// 놓으면 발사!
canvas.onpointerup = function () {
  if (!dragging) return;
  dragging = false;
  launch((START.x - ball.x) * POWER, (START.y - ball.y) * POWER);
};
function launch(vx, vy) {
  if (Math.hypot(vx, vy) < 2) { newBall(); return; }  // 살짝 당기면 취소
  ball.vx = vx;
  ball.vy = vy;
  ball.flying = true;
  left = left - 1;
  showScore();
}

// 눈이 튀는 효과
function puff(x, y) {
  for (let i = 0; i < 14; i++) {
    puffs.push({ x: x, y: y, vx: Math.random() * 6 - 3, vy: Math.random() * -5, life: 30 });
  }
}

// 1초에 60번: 움직이고 부딪히기
function update() {
  if (ball.flying) {
    ball.vy += GRAVITY;
    ball.x += ball.vx;
    ball.y += ball.vy;

    for (const t of [...things]) {
      const nx = Math.max(t.x, Math.min(ball.x, t.x + t.w));
      const ny = Math.max(t.y, Math.min(ball.y, t.y + t.h));
      if (Math.hypot(ball.x - nx, ball.y - ny) < ball.r) {    // 부딪혔다면
        things.splice(things.indexOf(t), 1);
        score += t.type === "monster" ? 100 : 30;
        ball.vx *= 0.7;
        ball.vy *= 0.7;
        puff(nx, ny);
        showScore();
      }
    }
    if (ball.y > GROUND || ball.x > canvas.width + 20 || ball.x < -20) {
      puff(ball.x, Math.min(ball.y, GROUND));
      newBall();
    }
  }

  // 받침이 없어지면 아래로 떨어지기
  for (const t of things) {
    let floor = GROUND;
    for (const u of things) {
      if (u !== t && u.x < t.x + t.w && u.x + u.w > t.x && u.y >= t.y + t.h - 1) floor = Math.min(floor, u.y);
    }
    if (t.y + t.h < floor) {
      t.vy += GRAVITY;
      t.y = Math.min(t.y + t.vy, floor - t.h);
    } else {
      t.vy = 0;
    }
  }

  for (const s of puffs) { s.x += s.vx; s.y += s.vy; s.vy += GRAVITY; s.life--; }
  puffs = puffs.filter(s => s.life > 0);
}

// 그리기
function circle(x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}
function line(x1, y1, x2, y2, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}
let time = 0;
function draw() {
  time++;
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
  sky.addColorStop(0, "#74c0fc");
  sky.addColorStop(1, "#e7f5ff");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 800, 450);
  circle(180, 520, 200, "#d0ebff");                 // 먼 언덕
  circle(620, 560, 240, "#d0ebff");
  ctx.fillStyle = "white";
  ctx.fillRect(0, GROUND, 800, 50);
  for (let i = 0; i < 60; i++) {                    // 내리는 눈
    circle((i * 137 + Math.sin((time + i * 9) / 40) * 20) % 800, (i * 71 + time) % GROUND, 2, "white");
  }

  // 새총
  line(START.x, GROUND, START.x, START.y + 40, "#8d5524", 12);
  line(START.x, START.y + 40, START.x - 22, START.y, "#8d5524", 10);
  line(START.x, START.y + 40, START.x + 22, START.y, "#8d5524", 10);
  if (!ball.flying) {
    line(START.x - 22, START.y, ball.x, ball.y, "#c92a2a", 5);
    line(START.x + 22, START.y, ball.x, ball.y, "#c92a2a", 5);
  }

  // 날아갈 길 미리 보기
  if (dragging) {
    let x = ball.x, y = ball.y;
    const vx = (START.x - ball.x) * POWER;
    let vy = (START.y - ball.y) * POWER;
    for (let i = 0; i < 24; i++) {
      vy += GRAVITY; x += vx; y += vy;
      if (i % 3 === 0) circle(x, y, 4, "#1864ab");
    }
  }

  for (const t of things) {
    const cx = t.x + t.w / 2;
    if (t.type === "ice") {
      ctx.fillStyle = "#99e9f2";
      ctx.fillRect(t.x, t.y, t.w, t.h);
      ctx.strokeStyle = "#1098ad";
      ctx.lineWidth = 3;
      ctx.strokeRect(t.x, t.y, t.w, t.h);
      line(t.x + 8, t.y + 24, t.x + 22, t.y + 10, "white", 4);
    } else {
      const color = COLORS[t.name];
      line(cx - 12, t.y + 16, cx - 18, t.y + 2, color, 7);    // 뿔
      line(cx + 12, t.y + 16, cx + 18, t.y + 2, color, 7);
      circle(cx, t.y + 32, 24, color);                        // 몸
      circle(cx - 8, t.y + 26, 6, "white");                   // 눈
      circle(cx + 8, t.y + 26, 6, "white");
      circle(cx - 7, t.y + 27, 3, "black");
      circle(cx + 7, t.y + 27, 3, "black");
      line(cx - 16, t.y + 17, cx - 3, t.y + 22, "black", 3);  // 눈썹
      line(cx + 16, t.y + 17, cx + 3, t.y + 22, "black", 3);
      line(cx - 8, t.y + 43, cx + 8, t.y + 43, "black", 3);   // 입
      ctx.font = "bold 18px sans-serif";                      // 이름표
      ctx.textAlign = "center";
      ctx.fillStyle = "#1b2a4a";
      ctx.fillText(t.name, cx, t.y - 6);
    }
  }

  circle(ball.x, ball.y, ball.r, "white");
  ctx.strokeStyle = "#4dabf7";
  ctx.lineWidth = 2;
  ctx.stroke();
  for (const s of puffs) circle(s.x, s.y, 3, "white");

  // 결과
  let message = "", guide = "";
  if (cleared()) {
    message = lastStage() ? "🎉 개근 성공!" : (stage + 1) + "단계 성공!";
    guide = lastStage() ? "다시 하기를 누르면 처음부터" : "화면을 누르면 다음 단계";
  } else if (failed()) {
    message = "아쉬워요!";
    guide = "화면을 누르면 다시 도전";
  }
  if (message) {
    ctx.fillStyle = "#1b2a4a";
    ctx.font = "bold 52px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(message, 400, 130);
    ctx.font = "24px sans-serif";
    ctx.fillText(guide, 400, 175);
  }
}

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}
document.getElementById("again").onclick = function () {
  if (cleared() && lastStage()) reset();  // 끝까지 깼으면 처음부터
  else retry();
};
reset();
loop();
