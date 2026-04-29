const SAVE_KEY = "cloud-pop-express-save-v1";
const MAX_DPR = 2;
const PLAY_PADDING = 28;
const SAFE_TOP = 92;
const ORB_BASE_RADIUS = 74;
const BONUS_RADIUS = 48;

const upgradeDefinitions = [
  {
    id: "tap",
    name: "Tap Power",
    description: "+1 star every time you pop the cloud.",
    baseCost: 25,
    apply(state) {
      state.tapPower += 1;
    },
  },
  {
    id: "auto",
    name: "Auto Pop",
    description: "+0.8 stars each second, even while you miss.",
    baseCost: 50,
    apply(state) {
      state.autoPopRate += 0.8;
    },
  },
  {
    id: "combo",
    name: "Combo Saver",
    description: "+0.25 seconds to the combo timer.",
    baseCost: 82,
    apply(state) {
      state.comboWindow += 0.25;
    },
  },
  {
    id: "orb",
    name: "Orb Size",
    description: "Makes the cloud orb easier to hit.",
    baseCost: 115,
    apply(state) {
      state.orbRadiusBonus += 10;
    },
  },
];

const ui = {
  canvas: document.querySelector("#gameCanvas"),
  starsValue: document.querySelector("#starsValue"),
  comboValue: document.querySelector("#comboValue"),
  tapValue: document.querySelector("#tapValue"),
  autoValue: document.querySelector("#autoValue"),
  bestComboValue: document.querySelector("#bestComboValue"),
  lifetimeValue: document.querySelector("#lifetimeValue"),
  comboTimeValue: document.querySelector("#comboTimeValue"),
  orbSizeValue: document.querySelector("#orbSizeValue"),
  statusText: document.querySelector("#statusText"),
  saveState: document.querySelector("#saveState"),
  upgradeList: document.querySelector("#upgradeList"),
  resetProgress: document.querySelector("#resetProgress"),
  mobileResetButton: document.querySelector("#mobileResetButton"),
  mobileShopToggle: document.querySelector("#mobileShopToggle"),
  floatingUpgradeButton: document.querySelector("#floatingUpgradeButton"),
  drawerBackdrop: document.querySelector("#drawerBackdrop"),
  shopPanel: document.querySelector("#shopPanel"),
};

const ctx = ui.canvas.getContext("2d");

const state = createInitialState(loadSave());
const stage = {
  width: 960,
  height: 600,
  dpr: 1,
};

const upgradeButtons = new Map();
let animationFrame = 0;
let lastTimestamp = performance.now();
let lastUiRefresh = 0;
let lastSaveTime = 0;
let saveDirty = false;
let drawerOpen = false;

buildUpgradeButtons();
attachEvents();
resizeCanvas(true);
refreshUi(true);
animationFrame = requestAnimationFrame(tick);

function createInitialState(saved) {
  const baseState = {
    stars: 0,
    lifetimeStars: 0,
    tapPower: 1,
    autoPopRate: 0,
    combo: 1,
    bestCombo: 1,
    comboTimer: 0,
    comboWindow: 1.1,
    orbRadiusBonus: 0,
    bonusSpawnInterval: 7,
    bonusSpawnTimer: 4,
    bonusLife: 0,
    bonusVisible: false,
    orb: {
      x: 0,
      y: 0,
      vx: 212,
      vy: 154,
      radius: ORB_BASE_RADIUS,
    },
    bonus: {
      x: 0,
      y: 0,
      radius: BONUS_RADIUS,
    },
    particles: [],
    upgrades: Object.fromEntries(upgradeDefinitions.map((upgrade) => [upgrade.id, 0])),
    driftSeed: Math.random() * 1000,
  };

  if (!saved) {
    return baseState;
  }

  baseState.stars = numberOr(saved.stars, baseState.stars);
  baseState.lifetimeStars = numberOr(saved.lifetimeStars, baseState.lifetimeStars);
  baseState.tapPower = Math.max(1, numberOr(saved.tapPower, baseState.tapPower));
  baseState.autoPopRate = Math.max(0, numberOr(saved.autoPopRate, baseState.autoPopRate));
  baseState.bestCombo = Math.max(1, Math.floor(numberOr(saved.bestCombo, baseState.bestCombo)));
  baseState.comboWindow = Math.max(0.7, numberOr(saved.comboWindow, baseState.comboWindow));
  baseState.orbRadiusBonus = Math.max(0, numberOr(saved.orbRadiusBonus, baseState.orbRadiusBonus));

  for (const definition of upgradeDefinitions) {
    baseState.upgrades[definition.id] = Math.max(
      0,
      Math.floor(numberOr(saved.upgrades?.[definition.id], baseState.upgrades[definition.id]))
    );
  }

  return baseState;
}

function buildUpgradeButtons() {
  for (const upgrade of upgradeDefinitions) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "upgrade-button";
    button.addEventListener("click", () => purchaseUpgrade(upgrade.id));
    ui.upgradeList.appendChild(button);
    upgradeButtons.set(upgrade.id, button);
  }
}

function attachEvents() {
  window.addEventListener("resize", () => resizeCanvas(false));
  window.addEventListener("beforeunload", saveProgress);
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      setDrawerOpen(false);
    }
  });

  ui.canvas.addEventListener("pointerdown", (event) => {
    const pointer = getPointerPosition(event);
    handlePointer(pointer.x, pointer.y);
  });

  ui.canvas.addEventListener("contextmenu", (event) => event.preventDefault());

  ui.resetProgress.addEventListener("click", resetProgress);
  ui.mobileResetButton.addEventListener("click", resetProgress);
  ui.mobileShopToggle.addEventListener("click", () => setDrawerOpen(!drawerOpen));
  ui.floatingUpgradeButton.addEventListener("click", () => setDrawerOpen(!drawerOpen));
  ui.drawerBackdrop.addEventListener("click", () => setDrawerOpen(false));
}

function resetProgress() {
  const confirmed = window.confirm("Reset your Cloud Pop Express progress?");
  if (!confirmed) {
    return;
  }

  localStorage.removeItem(SAVE_KEY);
  const freshState = createInitialState(null);
  copyState(freshState, state);
  saveDirty = false;
  resizeCanvas(true);
  refreshUi(true);
  setDrawerOpen(false);
  ui.saveState.textContent = "Progress reset.";
}

function tick(timestamp) {
  const delta = Math.min((timestamp - lastTimestamp) / 1000, 0.05);
  lastTimestamp = timestamp;

  update(delta, timestamp);
  render(timestamp);

  animationFrame = requestAnimationFrame(tick);
}

function update(delta, timestamp) {
  if (state.autoPopRate > 0) {
    grantStars(state.autoPopRate * delta);
  }

  if (state.comboTimer > 0) {
    state.comboTimer -= delta;
    if (state.comboTimer <= 0) {
      state.comboTimer = 0;
      state.combo = 1;
    }
  }

  moveOrb(delta);
  updateBonus(delta);
  updateParticles(delta);

  if (timestamp - lastUiRefresh > 80) {
    refreshUi(false);
    lastUiRefresh = timestamp;
  }

  if (saveDirty && timestamp - lastSaveTime > 2000) {
    saveProgress();
    lastSaveTime = timestamp;
  }
}

function render(timestamp) {
  ctx.setTransform(stage.dpr, 0, 0, stage.dpr, 0, 0);
  ctx.clearRect(0, 0, stage.width, stage.height);

  drawBackdrop(timestamp);
  drawBonus();
  drawOrb(timestamp);
  drawParticles();
}

function drawBackdrop(timestamp) {
  const gradient = ctx.createLinearGradient(0, 0, 0, stage.height);
  gradient.addColorStop(0, "#4fa0db");
  gradient.addColorStop(0.42, "#2b6b9a");
  gradient.addColorStop(1, "#14324c");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, stage.width, stage.height);

  const sunGradient = ctx.createRadialGradient(stage.width * 0.78, stage.height * 0.2, 20, stage.width * 0.78, stage.height * 0.2, 170);
  sunGradient.addColorStop(0, "rgba(255, 246, 196, 0.96)");
  sunGradient.addColorStop(0.25, "rgba(255, 230, 160, 0.5)");
  sunGradient.addColorStop(1, "rgba(255, 230, 160, 0)");
  ctx.fillStyle = sunGradient;
  ctx.beginPath();
  ctx.arc(stage.width * 0.78, stage.height * 0.2, 170, 0, Math.PI * 2);
  ctx.fill();

  for (let index = 0; index < 5; index += 1) {
    const drift = ((timestamp * 0.012 + index * 90 + state.driftSeed) % (stage.width + 220)) - 110;
    const y = stage.height * (0.18 + index * 0.12);
    drawBackgroundCloud(drift, y, 0.42 + index * 0.08, 0.1 + index * 0.03);
  }

  ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
  ctx.fillRect(0, stage.height - 96, stage.width, 96);
}

function drawBackgroundCloud(x, y, scale, opacity) {
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(x + 35 * scale, y, 26 * scale, Math.PI * 0.5, Math.PI * 1.5);
  ctx.arc(x + 65 * scale, y - 18 * scale, 32 * scale, Math.PI, Math.PI * 2);
  ctx.arc(x + 98 * scale, y - 6 * scale, 27 * scale, Math.PI * 1.5, Math.PI * 0.5);
  ctx.arc(x + 72 * scale, y + 14 * scale, 32 * scale, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawOrb(timestamp) {
  const orb = state.orb;
  const glow = ctx.createRadialGradient(orb.x, orb.y, orb.radius * 0.32, orb.x, orb.y, orb.radius * 1.32);
  glow.addColorStop(0, "rgba(226, 255, 238, 0.96)");
  glow.addColorStop(0.45, "rgba(134, 239, 172, 0.88)");
  glow.addColorStop(1, "rgba(33, 182, 101, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(orb.x, orb.y, orb.radius * 1.34, 0, Math.PI * 2);
  ctx.fill();

  const bob = Math.sin(timestamp * 0.0046) * 3.4;
  drawCloudShape(orb.x, orb.y + bob, orb.radius, "#d9fbe7", "#7de7a5");

  ctx.fillStyle = "#0f4423";
  ctx.font = `700 ${Math.max(18, orb.radius * 0.34)}px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("POP", orb.x, orb.y + bob + 2);

  if (state.comboTimer > 0 && state.combo > 1) {
    const progress = state.comboTimer / state.comboWindow;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, orb.radius + 16, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * progress);
    ctx.stroke();
  }
}

function drawCloudShape(x, y, radius, fillColor, outlineColor) {
  ctx.save();
  ctx.fillStyle = fillColor;
  ctx.strokeStyle = outlineColor;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x - radius * 0.28, y + radius * 0.06, radius * 0.42, Math.PI * 0.65, Math.PI * 1.85);
  ctx.arc(x, y - radius * 0.15, radius * 0.5, Math.PI, Math.PI * 1.95);
  ctx.arc(x + radius * 0.3, y, radius * 0.42, Math.PI * 1.1, Math.PI * 0.25);
  ctx.arc(x, y + radius * 0.18, radius * 0.56, Math.PI * 0.2, Math.PI * 0.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawBonus() {
  if (!state.bonusVisible) {
    return;
  }

  const bonus = state.bonus;
  const glow = ctx.createRadialGradient(bonus.x, bonus.y, bonus.radius * 0.22, bonus.x, bonus.y, bonus.radius * 1.35);
  glow.addColorStop(0, "rgba(255, 255, 240, 0.98)");
  glow.addColorStop(0.42, "rgba(253, 230, 138, 0.92)");
  glow.addColorStop(1, "rgba(245, 158, 11, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(bonus.x, bonus.y, bonus.radius * 1.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#fde68a";
  ctx.strokeStyle = "#f59e0b";
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let point = 0; point < 10; point += 1) {
    const angle = -Math.PI * 0.5 + (Math.PI / 5) * point;
    const length = point % 2 === 0 ? bonus.radius : bonus.radius * 0.46;
    const px = bonus.x + Math.cos(angle) * length;
    const py = bonus.y + Math.sin(angle) * length;
    if (point === 0) {
      ctx.moveTo(px, py);
    } else {
      ctx.lineTo(px, py);
    }
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#5a2d0c";
  ctx.font = `700 ${Math.max(12, bonus.radius * 0.4)}px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("GOLD", bonus.x, bonus.y + 1);
}

function drawParticles() {
  for (const particle of state.particles) {
    const alpha = particle.life / particle.maxLife;
    ctx.save();
    ctx.globalAlpha = alpha;
    if (particle.kind === "text") {
      ctx.fillStyle = particle.color;
      ctx.font = `700 ${particle.size}px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(particle.text, particle.x, particle.y);
    } else {
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size * alpha, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function moveOrb(delta) {
  state.orb.x += state.orb.vx * delta;
  state.orb.y += state.orb.vy * delta;

  const radius = currentOrbRadius();
  const minX = PLAY_PADDING + radius;
  const maxX = stage.width - PLAY_PADDING - radius;
  const minY = currentSafeTop() + radius;
  const maxY = stage.height - PLAY_PADDING - radius;

  if (state.orb.x < minX || state.orb.x > maxX) {
    state.orb.x = clamp(state.orb.x, minX, maxX);
    state.orb.vx *= -1;
  }

  if (state.orb.y < minY || state.orb.y > maxY) {
    state.orb.y = clamp(state.orb.y, minY, maxY);
    state.orb.vy *= -1;
  }
}

function updateBonus(delta) {
  if (state.bonusVisible) {
    state.bonusLife -= delta;
    if (state.bonusLife <= 0) {
      hideBonus();
    }
    return;
  }

  state.bonusSpawnTimer -= delta;
  if (state.bonusSpawnTimer <= 0) {
    spawnBonus();
  }
}

function updateParticles(delta) {
  state.particles = state.particles.filter((particle) => {
    particle.life -= delta;
    if (particle.life <= 0) {
      return false;
    }

    particle.x += particle.vx * delta;
    particle.y += particle.vy * delta;
    particle.vy += particle.gravity * delta;
    return true;
  });
}

function handlePointer(x, y) {
  if (state.bonusVisible && distanceSquared(x, y, state.bonus.x, state.bonus.y) <= state.bonus.radius ** 2) {
    hitBonus();
    return;
  }

  if (distanceSquared(x, y, state.orb.x, state.orb.y) <= currentOrbRadius() ** 2) {
    hitOrb();
  }
}

function hitOrb() {
  const gained = state.tapPower * state.combo;
  grantStars(gained);
  state.comboTimer = state.comboWindow;
  state.combo = Math.min(state.combo + 1, 30);
  state.bestCombo = Math.max(state.bestCombo, state.combo);

  spawnText(`+${formatNumber(gained)}`, state.orb.x, state.orb.y - 12, "#ecfeff", 22);
  spawnBurst(state.orb.x, state.orb.y, "#9ef3bf", 12);

  state.orb.vx += randomBetween(-26, 26);
  state.orb.vy += randomBetween(-20, 20);
  const speed = clamp(Math.hypot(state.orb.vx, state.orb.vy), 180, 365);
  const angle = Math.atan2(state.orb.vy, state.orb.vx);
  state.orb.vx = Math.cos(angle) * speed;
  state.orb.vy = Math.sin(angle) * speed;
}

function hitBonus() {
  const gained = Math.max(24, 18 + state.combo * 6);
  grantStars(gained);
  state.comboTimer = state.comboWindow + 0.2;
  state.combo = Math.min(state.combo + 2, 30);
  state.bestCombo = Math.max(state.bestCombo, state.combo);

  spawnText(`+${formatNumber(gained)}`, state.bonus.x, state.bonus.y - 10, "#fff2b7", 24);
  spawnBurst(state.bonus.x, state.bonus.y, "#ffd978", 18);
  hideBonus();
}

function grantStars(amount) {
  state.stars += amount;
  state.lifetimeStars += amount;
  saveDirty = true;
}

function purchaseUpgrade(id) {
  const definition = upgradeDefinitions.find((item) => item.id === id);
  if (!definition) {
    return;
  }

  const cost = upgradeCost(id);
  if (state.stars < cost) {
    return;
  }

  state.stars -= cost;
  state.upgrades[id] += 1;
  definition.apply(state);

  if (id === "orb") {
    clampOrbAndBonus();
  }

  saveDirty = true;
  refreshUi(true);
}

function upgradeCost(id) {
  const definition = upgradeDefinitions.find((item) => item.id === id);
  const owned = state.upgrades[id] ?? 0;
  return Math.round(definition.baseCost * Math.pow(1.58, owned));
}

function refreshUi(force) {
  syncResponsiveUi();
  ui.starsValue.textContent = formatNumber(state.stars);
  ui.comboValue.textContent = `x${state.combo}`;
  ui.tapValue.textContent = formatNumber(state.tapPower);
  ui.autoValue.textContent = `${formatNumber(state.autoPopRate)}/s`;
  ui.bestComboValue.textContent = `x${state.bestCombo}`;
  ui.lifetimeValue.textContent = formatNumber(state.lifetimeStars);
  ui.comboTimeValue.textContent = `${state.comboWindow.toFixed(1)}s`;
  ui.orbSizeValue.textContent = state.orbRadiusBonus > 0 ? `+${state.orbRadiusBonus}px` : "Base";

  if (state.comboTimer > 0 && state.combo > 1) {
    ui.statusText.textContent = `Combo live for ${state.comboTimer.toFixed(1)}s. Keep the rhythm going and grab gold drops.`;
  } else {
    ui.statusText.textContent = "Tap the cloud orb, keep your combo alive, and use upgrades to scale faster.";
  }

  for (const definition of upgradeDefinitions) {
    const button = upgradeButtons.get(definition.id);
    const owned = state.upgrades[definition.id];
    const cost = upgradeCost(definition.id);
    const affordable = state.stars >= cost;
    button.disabled = !affordable;
    button.innerHTML = `
      <span class="upgrade-name">
        <span>${definition.name}</span>
        <span>${owned}</span>
      </span>
      <span class="upgrade-desc">${definition.description}</span>
      <span class="upgrade-cost">${affordable ? "Buy" : "Need"} ${formatNumber(cost)} stars</span>
    `;
  }

  if (force) {
    ui.saveState.textContent = saveDirty ? "Progress pending save..." : "Saved.";
  }
}

function spawnBonus() {
  state.bonusVisible = true;
  state.bonusLife = 2.8;
  state.bonusSpawnTimer = state.bonusSpawnInterval * randomBetween(0.8, 1.2);
  state.bonus.x = randomBetween(PLAY_PADDING + state.bonus.radius, stage.width - PLAY_PADDING - state.bonus.radius);
  state.bonus.y = randomBetween(currentSafeTop() + state.bonus.radius, stage.height - PLAY_PADDING - state.bonus.radius);
}

function hideBonus() {
  state.bonusVisible = false;
  state.bonusLife = 0;
}

function spawnBurst(x, y, color, count) {
  for (let index = 0; index < count; index += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = randomBetween(44, 168);
    state.particles.push({
      kind: "orb",
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 14,
      gravity: 72,
      size: randomBetween(4, 9),
      life: randomBetween(0.35, 0.75),
      maxLife: 0.75,
      color,
    });
  }
}

function spawnText(text, x, y, color, size) {
  state.particles.push({
    kind: "text",
    text,
    x,
    y,
    vx: randomBetween(-10, 10),
    vy: -44,
    gravity: -10,
    size,
    life: 0.9,
    maxLife: 0.9,
    color,
  });
}

function getPointerPosition(event) {
  const rect = ui.canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * stage.width,
    y: ((event.clientY - rect.top) / rect.height) * stage.height,
  };
}

function resizeCanvas(forceCenter) {
  const rect = ui.canvas.getBoundingClientRect();
  stage.width = Math.max(320, rect.width || 320);
  stage.height = Math.max(360, rect.height || 360);
  stage.dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);

  ui.canvas.width = Math.round(stage.width * stage.dpr);
  ui.canvas.height = Math.round(stage.height * stage.dpr);

  if (forceCenter || state.orb.x === 0) {
    state.orb.x = stage.width * 0.4;
    state.orb.y = stage.height * 0.48;
  }

  clampOrbAndBonus();
  syncResponsiveUi();
}

function clampOrbAndBonus() {
  state.orb.radius = currentOrbRadius();
  state.bonus.radius = currentBonusRadius();

  const orbMinX = PLAY_PADDING + state.orb.radius;
  const orbMaxX = stage.width - PLAY_PADDING - state.orb.radius;
  const orbMinY = currentSafeTop() + state.orb.radius;
  const orbMaxY = stage.height - PLAY_PADDING - state.orb.radius;

  state.orb.x = clamp(state.orb.x, orbMinX, orbMaxX);
  state.orb.y = clamp(state.orb.y, orbMinY, orbMaxY);

  const bonusMinX = PLAY_PADDING + state.bonus.radius;
  const bonusMaxX = stage.width - PLAY_PADDING - state.bonus.radius;
  const bonusMinY = currentSafeTop() + state.bonus.radius;
  const bonusMaxY = stage.height - PLAY_PADDING - state.bonus.radius;

  state.bonus.x = clamp(state.bonus.x || stage.width * 0.68, bonusMinX, bonusMaxX);
  state.bonus.y = clamp(state.bonus.y || stage.height * 0.34, bonusMinY, bonusMaxY);
}

function currentOrbRadius() {
  const scaledBase = clamp(stage.width * 0.16, 60, ORB_BASE_RADIUS);
  return scaledBase + state.orbRadiusBonus;
}

function currentBonusRadius() {
  return clamp(stage.width * 0.1, 36, BONUS_RADIUS);
}

function currentSafeTop() {
  return stage.width < 480 ? 76 : SAFE_TOP;
}

function syncResponsiveUi() {
  const mobile = window.matchMedia("(max-width: 720px)").matches;
  if (!mobile && drawerOpen) {
    setDrawerOpen(false, true);
  }

  ui.mobileShopToggle.hidden = !mobile;
  ui.mobileResetButton.hidden = !mobile;
  ui.floatingUpgradeButton.hidden = !mobile;
  ui.drawerBackdrop.hidden = !mobile || !drawerOpen;
}

function setDrawerOpen(open, silent = false) {
  const mobile = window.matchMedia("(max-width: 720px)").matches;
  drawerOpen = mobile ? open : false;

  ui.shopPanel.dataset.open = drawerOpen ? "true" : "false";
  ui.mobileShopToggle.setAttribute("aria-expanded", String(drawerOpen));
  ui.floatingUpgradeButton.setAttribute("aria-expanded", String(drawerOpen));
  ui.drawerBackdrop.hidden = !mobile || !drawerOpen;
  document.body.classList.toggle("drawer-open", mobile && drawerOpen);

  if (!silent && mobile) {
    ui.saveState.textContent = drawerOpen ? "Upgrade drawer open." : saveDirty ? "Progress pending save..." : "Saved.";
  }
}

function saveProgress() {
  const payload = {
    stars: state.stars,
    lifetimeStars: state.lifetimeStars,
    tapPower: state.tapPower,
    autoPopRate: state.autoPopRate,
    bestCombo: state.bestCombo,
    comboWindow: state.comboWindow,
    orbRadiusBonus: state.orbRadiusBonus,
    upgrades: state.upgrades,
  };

  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    saveDirty = false;
    ui.saveState.textContent = "Saved locally.";
  } catch (error) {
    ui.saveState.textContent = "Save blocked by browser.";
  }
}

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    return null;
  }
}

function copyState(source, target) {
  for (const key of Object.keys(target)) {
    delete target[key];
  }
  Object.assign(target, source);
}

function formatNumber(value) {
  if (value >= 1000000) {
    return `${(value / 1000000).toFixed(2)}M`;
  }
  if (value >= 1000) {
    return `${(value / 1000).toFixed(1)}K`;
  }
  if (Math.abs(value - Math.round(value)) < 0.05) {
    return `${Math.round(value)}`;
  }
  return value.toFixed(1);
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function numberOr(value, fallback) {
  return Number.isFinite(value) ? value : fallback;
}

function distanceSquared(ax, ay, bx, by) {
  return (ax - bx) ** 2 + (ay - by) ** 2;
}
