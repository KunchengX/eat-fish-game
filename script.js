const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const scoreEl = document.getElementById("score");
const sizeEl = document.getElementById("size");
const statusEl = document.getElementById("status");
const overlayEl = document.getElementById("overlay");
const startButton = document.getElementById("startButton");

const world = {
  width: canvas.width,
  height: canvas.height,
};

const input = {
  up: false,
  down: false,
  left: false,
  right: false,
};

const config = {
  initialSize: 18,
  initialSpeed: 230,
  fishCount: 18,
  maxFish: 24,
  spawnEvery: 1.5,
  growthFactor: 0.85,
};

let player;
let fishes = [];
let score = 0;
let running = false;
let lastFrame = 0;
let spawnTimer = 0;

function randomBetween(min, max) {
  return Math.random() * (max - min) + min;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function createPlayer() {
  player = {
    x: world.width * 0.5,
    y: world.height * 0.5,
    size: config.initialSize,
    speed: config.initialSpeed,
    facing: 1,
  };
}

function createFish(safeRadius = 100) {
  let x = randomBetween(30, world.width - 30);
  let y = randomBetween(30, world.height - 30);
  let attempts = 0;

  while (player && Math.hypot(x - player.x, y - player.y) < safeRadius && attempts < 20) {
    x = randomBetween(30, world.width - 30);
    y = randomBetween(30, world.height - 30);
    attempts += 1;
  }

  const size = randomBetween(Math.max(8, player.size * 0.45), player.size * 1.75 + 10);
  const speed = clamp(175 - size * 2.1, 60, 170);

  return {
    x,
    y,
    size,
    speed,
    driftY: randomBetween(-18, 18),
    direction: Math.random() > 0.5 ? 1 : -1,
    hue: Math.floor(randomBetween(15, 210)),
  };
}

function seedFishes() {
  fishes = [];
  for (let i = 0; i < config.fishCount; i += 1) {
    fishes.push(createFish(140));
  }
}

function resetGame() {
  score = 0;
  spawnTimer = 0;
  createPlayer();
  seedFishes();
  updateHud();
  statusEl.textContent = "Swim and survive";
}

function updateHud() {
  scoreEl.textContent = String(score);
  sizeEl.textContent = player.size.toFixed(0);
}

function setOverlay(title, message, buttonText) {
  overlayEl.innerHTML = `
    <h1>${title}</h1>
    <p>${message}</p>
    <button id="startButton" type="button">${buttonText}</button>
  `;

  overlayEl.classList.remove("hidden");
  overlayEl.querySelector("button").addEventListener("click", startGame);
}

function startGame() {
  resetGame();
  running = true;
  lastFrame = performance.now();
  overlayEl.classList.add("hidden");
  requestAnimationFrame(loop);
}

function endGame() {
  running = false;
  statusEl.textContent = "Eaten by a larger fish";
  setOverlay("Game Over", `Final score: ${score}. Your fish reached size ${player.size.toFixed(0)}.`, "Play Again");
}

function handleInput(dt) {
  let dx = 0;
  let dy = 0;

  if (input.left) dx -= 1;
  if (input.right) dx += 1;
  if (input.up) dy -= 1;
  if (input.down) dy += 1;

  if (dx === 0 && dy === 0) {
    return;
  }

  const length = Math.hypot(dx, dy);
  dx /= length;
  dy /= length;

  player.x += dx * player.speed * dt;
  player.y += dy * player.speed * dt;
  player.facing = dx < 0 ? -1 : dx > 0 ? 1 : player.facing;

  player.x = clamp(player.x, player.size, world.width - player.size);
  player.y = clamp(player.y, player.size, world.height - player.size);
}

function updateFishes(dt) {
  for (const fish of fishes) {
    fish.x += fish.speed * fish.direction * dt;
    fish.y += fish.driftY * dt;

    if (fish.x < -fish.size - 10) {
      fish.x = world.width + fish.size + 10;
      fish.y = randomBetween(30, world.height - 30);
    }

    if (fish.x > world.width + fish.size + 10) {
      fish.x = -fish.size - 10;
      fish.y = randomBetween(30, world.height - 30);
    }

    if (fish.y < fish.size || fish.y > world.height - fish.size) {
      fish.driftY *= -1;
      fish.y = clamp(fish.y, fish.size, world.height - fish.size);
    }
  }
}

function handleCollisions() {
  fishes = fishes.filter((fish) => {
    const distance = Math.hypot(player.x - fish.x, player.y - fish.y);

    if (distance > player.size + fish.size * 0.72) {
      return true;
    }

    if (player.size >= fish.size + 2) {
      score += Math.ceil(fish.size);
      player.size += fish.size * config.growthFactor * 0.12;
      player.speed = clamp(config.initialSpeed - (player.size - config.initialSize) * 1.5, 110, config.initialSpeed);
      statusEl.textContent = "You ate a smaller fish";
      updateHud();
      return false;
    }

    if (fish.size > player.size) {
      endGame();
    }

    return true;
  });
}

function maybeSpawnFish(dt) {
  spawnTimer += dt;
  if (spawnTimer < config.spawnEvery || fishes.length >= config.maxFish) {
    return;
  }

  spawnTimer = 0;
  fishes.push(createFish(160));
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, 0, world.height);
  gradient.addColorStop(0, "#2f9fd0");
  gradient.addColorStop(0.55, "#12658a");
  gradient.addColorStop(1, "#04283d");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, world.width, world.height);

  for (let i = 0; i < 8; i += 1) {
    const x = ((i + 1) * world.width) / 9;
    const y = 80 + (i % 3) * 120;
    ctx.fillStyle = "rgba(255, 255, 255, 0.07)";
    ctx.beginPath();
    ctx.arc(x, y, 20 + (i % 4) * 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFish(fish, isPlayer = false) {
  ctx.save();
  ctx.translate(fish.x, fish.y);
  ctx.scale(isPlayer ? player.facing : fish.direction, 1);

  ctx.fillStyle = isPlayer ? "#ffd166" : `hsl(${fish.hue} 72% 62%)`;

  ctx.beginPath();
  ctx.ellipse(0, 0, fish.size * 1.25, fish.size * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-fish.size * 1.1, 0);
  ctx.lineTo(-fish.size * 1.9, -fish.size * 0.8);
  ctx.lineTo(-fish.size * 1.9, fish.size * 0.8);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "rgba(255,255,255,0.22)";
  ctx.beginPath();
  ctx.ellipse(fish.size * 0.2, -fish.size * 0.18, fish.size * 0.45, fish.size * 0.18, -0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#082030";
  ctx.beginPath();
  ctx.arc(fish.size * 0.75, -fish.size * 0.16, Math.max(2, fish.size * 0.1), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function draw() {
  drawBackground();
  for (const fish of fishes) {
    drawFish(fish);
  }
  drawFish(player, true);
}

function loop(timestamp) {
  if (!running) {
    return;
  }

  const dt = Math.min((timestamp - lastFrame) / 1000, 0.033);
  lastFrame = timestamp;

  handleInput(dt);
  updateFishes(dt);
  handleCollisions();
  maybeSpawnFish(dt);
  draw();

  if (running) {
    requestAnimationFrame(loop);
  }
}

const keyMap = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  w: "up",
  s: "down",
  a: "left",
  d: "right",
};

window.addEventListener("keydown", (event) => {
  const key = keyMap[event.key];
  if (!key) {
    return;
  }

  input[key] = true;
  event.preventDefault();
});

window.addEventListener("keyup", (event) => {
  const key = keyMap[event.key];
  if (!key) {
    return;
  }

  input[key] = false;
  event.preventDefault();
});

startButton.addEventListener("click", startGame);
drawBackground();
