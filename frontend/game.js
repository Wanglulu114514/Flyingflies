"use strict";

const $ = (id) => document.getElementById(id);
const ROUND_LENGTH = 30_000;
const HALFTIME = ROUND_LENGTH / 2;
const TAU = Math.PI * 2;
const shell = $("shell");
const arena = $("arena");
const field = $("field");
const drawing = field.getContext("2d");
const panel = $("panel");
const primary = $("primary");
const pauseButton = $("pause");
const sprayButton = $("spray");
const introFlight = $("intro-flight");
const feedback = $("feedback");
const soundButton = $("sound");
const bars = Array.from($("pressure-bars").children);
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const bugSprites = mosquitoArt.sprites();

let mode = "ready";
let width = 1;
let height = 1;
let deadline = 0;
let remaining = ROUND_LENGTH;
let round = 0;
let hits = 0;
let mosquitoes = [];
let hatching = [];
let effects = [];
let aim = null;
let pointerAim = null;
let dark = false;
let sprayArmed = false;
let sprayPending = false;
let resumeAfterShop = false;
let nextFeedback = 0;
let lastTick = 0;
let frame = 0;
let previousSeconds = -1;

function readMute() {
  try { return localStorage.getItem("mosquito-panic-muted") === "true"; }
  catch { return false; }
}

let muted = readMute();
let audioContext;
let audioBuffer;
let audioDecoding;
let audioFailed = false;
let audioOutput;
let voices = [];
const audioFile = fetch("./buzz.wav").then((response) => {
  if (!response.ok) throw new Error("Buzz asset unavailable");
  return response.arrayBuffer();
}).catch(() => null);

function updateSoundButton() {
  soundButton.disabled = audioFailed;
  soundButton.setAttribute("aria-pressed", String(muted));
  soundButton.setAttribute("aria-label", audioFailed ? "音效不可用" : muted ? "开启音效" : "静音");
  $("sound-label").textContent = audioFailed ? "音效不可用" : muted ? "已静音" : "音效开";
}

function refreshSound() {
  if (mode !== "running" || muted || !audioBuffer || audioContext.state !== "running") return;

  if (!audioOutput) {
    audioOutput = audioContext.createGain();
    audioOutput.gain.value = 0;
    audioOutput.connect(audioContext.destination);
    voices = [
      { rate: 1, pan: 0, offset: 0 },
      { rate: 0.91, pan: -0.55, offset: 0.31 },
      { rate: 1.08, pan: 0.6, offset: 0.58 },
      { rate: 0.82, pan: -0.25, offset: 0.17 },
      { rate: 1.15, pan: 0.35, offset: 0.76 },
    ].map(({ rate, pan, offset }) => {
      const sample = audioContext.createBufferSource();
      sample.buffer = audioBuffer;
      sample.loop = true;
      sample.playbackRate.value = rate;
      const level = audioContext.createGain();
      level.gain.value = 0;
      const stereo = audioContext.createStereoPanner();
      stereo.pan.value = pan;
      sample.connect(level).connect(stereo).connect(audioOutput);
      sample.start(audioContext.currentTime, offset * audioBuffer.duration);
      return { sample, level };
    });
  }

  const count = mosquitoes.length;
  const layers = 1 + [3, 7, 13, 23].filter((threshold) => count >= threshold).length;
  const now = audioContext.currentTime;
  audioOutput.gain.setTargetAtTime(count ? Math.min(0.43, 0.28 + count * 0.0065) : 0, now, 0.055);
  voices.forEach(({ level }, index) => {
    level.gain.setTargetAtTime(index < layers ? (index === 0 ? 0.64 : 0.28) / Math.sqrt(layers) : 0, now, 0.06);
  });
}

function stopSound() {
  if (!audioOutput) return;
  const output = audioOutput;
  const now = audioContext.currentTime;
  output.gain.setTargetAtTime(0, now, 0.018);
  const stopAt = now + 0.11;
  voices.forEach(({ sample }) => { sample.stop(stopAt); });
  voices[0].sample.addEventListener("ended", () => output.disconnect(), { once: true });
  audioOutput = null;
  voices = [];
}

async function unlockSound() {
  if (muted || audioFailed) return;
  try {
    const AudioEngine = window.AudioContext || window.webkitAudioContext;
    audioContext ??= new AudioEngine();
    if (audioContext.state !== "running") await audioContext.resume();
    audioDecoding ??= audioFile.then((bytes) => {
      if (!bytes) throw new Error("Buzz asset unavailable");
      return audioContext.decodeAudioData(bytes);
    });
    audioBuffer ??= await audioDecoding;
    refreshSound();
  } catch {
    audioFailed = true;
    updateSoundButton();
  }
}

function asCount(value) { return String(value).padStart(2, "0"); }

function updateTime() {
  const seconds = Math.ceil(remaining / 1000);
  if (previousSeconds === seconds) return;
  previousSeconds = seconds;
  $("time").textContent = asCount(seconds);
  $("time").parentElement.classList.toggle("urgent", seconds <= 5);
}

function updateStats() {
  updateTime();
  const count = mode === "ready" ? 1 : mosquitoes.length;
  $("score").textContent = asCount(hits);
  const pressure = Math.min(10, Math.ceil(count / 2));
  const label = $("pressure-label");
  bars.forEach((bar, index) => bar.classList.toggle("filled", index < pressure));
  $("pressure-meter").value = pressure;
  label.textContent = pressure >= 10 ? "彻底破防" : pressure >= 7 ? "快受不了了" : pressure >= 4 ? "开始烦躁" : pressure ? "还挺平静" : "暂时清静";
  label.dataset.level = pressure >= 7 ? "high" : pressure >= 4 ? "medium" : "low";
}

function updateEquipment(wallet = shop.wallet) {
  if (!wallet.spray) sprayArmed = false;
  sprayButton.hidden = wallet.spray === 0;
  sprayButton.setAttribute("aria-pressed", String(sprayArmed));
  $("spray-count").textContent = wallet.spray;
  $("equipped").textContent = sprayArmed ? "杀虫剂" : wallet.swatter ? "苍蝇拍" : "手拍";
  arena.dataset.aim = sprayArmed ? "spray" : "swat";
}

function clamp(value, minimum, maximum) { return Math.min(maximum, Math.max(minimum, value)); }

function createMosquito(x, y, angle) {
  return {
    x: clamp(x, 33, width - 33),
    y: clamp(y, 45, height - 34),
    angle,
    facing: Math.cos(angle) >= 0 ? 1 : -1,
    seed: Math.random() * TAU,
    speed: 42 + Math.random() * 36,
    scale: 0.88 + Math.random() * 0.22,
    trail: [],
    nextTrail: 0,
  };
}

function stepMosquito(bug, dt, now) {
  const agitation = Math.min(105, hits * 3.2);
  const turn = Math.sin(now * 0.0026 + bug.seed) * (1.4 + agitation / 92);
  bug.angle += turn * dt;
  const speed = bug.speed + agitation + Math.sin(now * 0.008 + bug.seed) * 17;
  bug.x += Math.cos(bug.angle) * speed * dt;
  bug.y += Math.sin(bug.angle) * speed * dt;

  if (bug.x < 31 || bug.x > width - 31) {
    bug.x = clamp(bug.x, 31, width - 31);
    bug.angle = Math.PI - bug.angle;
  }
  if (bug.y < 43 || bug.y > height - 32) {
    bug.y = clamp(bug.y, 43, height - 32);
    bug.angle = -bug.angle;
  }
  const horizontal = Math.cos(bug.angle);
  if (Math.abs(horizontal) > 0.18) bug.facing = horizontal >= 0 ? 1 : -1;
  if (dark && now >= bug.nextTrail) {
    bug.trail.push({ x: bug.x, y: bug.y });
    if (bug.trail.length > 9) bug.trail.shift();
    bug.nextTrail = now + 28;
  }
}

function drawTrail(bug, now) {
  const end = bug.trail.length - 2;
  if (end < 3) return;
  const start = Math.max(0, end - 5);
  const gap = Math.floor(now / 115 + bug.seed) % 3;
  drawing.save();
  drawing.lineCap = "round";
  drawing.lineWidth = 1.8;
  drawing.strokeStyle = "#d5c0f2";
  for (let index = start + 1; index <= end; index += 1) {
    if (index % 3 === gap) continue;
    const before = bug.trail[index - 1];
    const point = bug.trail[index];
    drawing.globalAlpha = 0.15 + ((index - start) / (end - start)) * 0.66;
    drawing.beginPath();
    drawing.moveTo(before.x, before.y);
    drawing.lineTo(point.x, point.y);
    drawing.stroke();
  }
  drawing.restore();
}

function render(now) {
  drawing.clearRect(0, 0, width, height);
  mosquitoes.forEach((bug) => {
    if (dark) {
      drawTrail(bug, now);
      return;
    }
    const index = reducedMotion.matches ? 1 : Math.floor(now / 52 + bug.seed) % bugSprites.length;
    drawing.save();
    drawing.translate(bug.x, bug.y);
    drawing.rotate(Math.sin(bug.angle) * 0.17);
    drawing.scale(bug.facing, 1);
    const size = bug.scale * (mosquitoes.length === 1 ? 1.12 : 1);
    drawing.drawImage(bugSprites[index], -37 * size, -29 * size, 76 * size, 57 * size);
    drawing.restore();
  });

  effects = effects.filter((effect) => now < effect.end);
  effects.forEach(({ x, y, end, duration, count, radius }) => {
    const progress = 1 - clamp((end - now) / duration, 0, 1);
    drawing.save();
    drawing.globalAlpha = 1 - progress;
    drawing.strokeStyle = count || radius ? "#dcfa78" : "#cbb6db";
    drawing.lineWidth = count ? 2.4 : 1.3;
    drawing.beginPath();
    drawing.arc(x, y, 7 + progress * (radius || (reducedMotion.matches ? 6 : 26)), 0, TAU);
    if (radius) {
      drawing.fillStyle = "#dcfa7826";
      drawing.fill();
    }
    drawing.stroke();
    if (count) {
      drawing.font = 'bold 15px "Cascadia Mono", monospace';
      drawing.fillStyle = "#edffa8";
      drawing.fillText(`+${count}`, x + 12, y - 14 - progress * 18);
    }
    drawing.restore();
  });

  const target = aim ?? (sprayArmed ? pointerAim : null);
  if (target && mode === "running") {
    drawing.strokeStyle = "#dcfa78";
    drawing.lineWidth = 1.5;
    drawing.beginPath();
    if (sprayArmed) drawing.setLineDash([5, 6]);
    drawing.arc(target.x, target.y, sprayArmed ? sprayRadius() : 15, 0, TAU);
    drawing.stroke();
    drawing.setLineDash([]);
    if (aim) {
      drawing.beginPath();
      drawing.moveTo(aim.x - 21, aim.y);
      drawing.lineTo(aim.x + 21, aim.y);
      drawing.moveTo(aim.x, aim.y - 21);
      drawing.lineTo(aim.x, aim.y + 21);
      drawing.stroke();
    }
  }
}

function resizeField() {
  const bounds = arena.getBoundingClientRect();
  const oldWidth = width;
  const oldHeight = height;
  width = Math.max(1, bounds.width);
  height = Math.max(1, bounds.height);
  const density = Math.min(2, window.devicePixelRatio || 1);
  field.width = Math.round(width * density);
  field.height = Math.round(height * density);
  drawing.setTransform(field.width / width, 0, 0, field.height / height, 0, 0);
  [...mosquitoes, ...hatching].forEach((bug) => {
    bug.x = clamp(bug.x / oldWidth * width, 31, width - 31);
    bug.y = clamp(bug.y / oldHeight * height, 43, height - 32);
    if (bug.trail) bug.trail.length = 0;
  });
  aim = null;
  pointerAim = null;
  render(performance.now());
}

function showFeedback(message, now) {
  feedback.textContent = message;
  feedback.hidden = false;
  nextFeedback = now + 950;
}

function sprayRadius() { return Math.min(102, width * 0.25); }

function nearestMosquitoes(x, y, radius, limit) {
  return mosquitoes.map((bug) => ({ bug, distance: Math.hypot(bug.x - x, bug.y - y) }))
    .filter(({ distance }) => distance <= radius)
    .sort((first, second) => first.distance - second.distance)
    .slice(0, limit).map(({ bug }) => bug);
}

function releaseHatching(elapsed) {
  if (!hatching.length) return false;
  const count = mosquitoes.length;
  hatching = hatching.filter(({ at, x, y, angle }) => {
    if (elapsed < at) return true;
    mosquitoes.push(createMosquito(x, y, angle));
    return false;
  });
  return mosquitoes.length !== count;
}

function defeat(targets, elapsed, sprayed) {
  if (!targets.length) return;
  const removed = new Set(targets);
  const children = elapsed < 6000 ? 1 : elapsed < HALFTIME ? 2 : 3;
  mosquitoes = mosquitoes.filter((bug) => !removed.has(bug));
  hits += targets.length;
  targets.forEach((bug) => {
    const startAngle = Math.random() * TAU;
    for (let child = 0; child < children; child += 1) {
      const angle = startAngle + child * TAU / children;
      hatching.push({
        at: elapsed + (sprayed ? 800 : 0) + child * 150,
        x: bug.x + Math.cos(angle) * 29,
        y: bug.y + Math.sin(angle) * 29,
        angle,
      });
    }
  });
  releaseHatching(elapsed);
  void shop.earn(targets.length);
  updateStats();
  refreshSound();
}

function updateRoundClock(now) {
  remaining = Math.max(0, deadline - now);
  if (!remaining) {
    finishRound();
    return false;
  }
  if (!dark && remaining <= HALFTIME) {
    showStory();
    return false;
  }
  return true;
}

async function fireSpray(x, y) {
  if (sprayPending) return;
  sprayPending = true;
  const firingRound = round;
  try {
    const used = await shop.useSpray(() => round === firingRound && mode === "running" && updateRoundClock(performance.now()));
    if (!used) return;
    sprayArmed = false;
    pointerAim = null;
    updateEquipment();
    const now = performance.now();
    const radius = sprayRadius();
    const targets = nearestMosquitoes(x, y, radius, 6);
    defeat(targets, ROUND_LENGTH - remaining, true);
    effects.push({ x, y, count: targets.length, radius, duration: 550, end: now + 550 });
    showFeedback(targets.length ? `喷中了 ${targets.length} 只！` : "喷空了。", now);
  } finally {
    sprayPending = false;
  }
}

function swat(x, y, touch = false) {
  if (mode !== "running") return;
  const now = performance.now();
  if (!updateRoundClock(now)) return;
  if (sprayArmed) {
    void fireSpray(x, y);
    return;
  }
  const radius = (touch ? 29 : 24) + (shop.wallet.swatter ? 16 : 0);
  const targets = nearestMosquitoes(x, y, radius, 1);
  defeat(targets, ROUND_LENGTH - remaining, false);
  if (targets.length) showFeedback("拍中了！", now);
  effects.push({ x, y, count: targets.length, duration: 360, end: now + 360 });
}

function tick(now) {
  if (mode !== "running") return;
  if (!updateRoundClock(now)) return;
  const elapsed = ROUND_LENGTH - remaining;
  const dt = clamp((now - lastTick) / 1000, 0, 0.038);
  lastTick = now;
  updateTime();
  if (releaseHatching(elapsed)) {
    updateStats();
    refreshSound();
  }
  if (elapsed >= 3700 && !introFlight.hidden) introFlight.hidden = true;
  mosquitoes.forEach((bug) => stepMosquito(bug, dt, now));
  if (now >= nextFeedback) feedback.hidden = true;
  render(now);
  frame = requestAnimationFrame(tick);
}

function setMode(nextMode) {
  mode = nextMode;
  arena.dataset.state = mode;
  panel.hidden = mode === "running";
  $("arena-actions").hidden = mode !== "running";
  $("art").hidden = mode !== "ready";
  field.tabIndex = mode === "running" ? 0 : -1;
  feedback.hidden = true;
}

function panelText(kicker, title, copy, button) {
  $("panel-kicker").textContent = kicker;
  $("panel-title").textContent = title;
  $("panel-copy").textContent = copy;
  primary.firstChild.textContent = `${button} `;
  $("announcer").textContent = `${title} ${copy}`;
}

function runRound() {
  setMode("running");
  lastTick = performance.now();
  deadline = lastTick + remaining;
  frame = requestAnimationFrame(tick);
  field.focus({ preventScroll: true });
  void unlockSound();
}

function startRound() {
  round += 1;
  hits = 0;
  remaining = ROUND_LENGTH;
  setDark(false);
  sprayArmed = false;
  updateEquipment();
  mosquitoes = [createMosquito(width * 0.51, height * 0.52, Math.random() > 0.5 ? 0.15 : Math.PI - 0.15)];
  hatching = [];
  effects = [];
  aim = null;
  pointerAim = null;
  introFlight.hidden = false;
  updateStats();
  runRound();
  render(lastTick);
}

function pauseRound(focus = true) {
  if (mode !== "running") return;
  remaining = Math.max(0, deadline - performance.now());
  if (!remaining) {
    finishRound();
    return;
  }
  cancelAnimationFrame(frame);
  stopSound();
  setMode("paused");
  updateTime();
  panelText("暂停中", "喘口气。", "准备好了就接着拍。", "继续拍蚊子");
  if (focus) primary.focus({ preventScroll: true });
}

function setDark(value) {
  dark = value;
  arena.dataset.dark = String(dark);
  $("room-light-status").textContent = dark ? "灯灭" : "灯亮";
}

function showStory() {
  cancelAnimationFrame(frame);
  stopSound();
  setMode("story");
  updateTime();
  panelText("门外 · 妈妈", "这么晚了，还不关灯？", "听见妈妈的脚步声了。熄灯后，循着一点飞行痕迹继续拍。", "关灯");
  primary.focus({ preventScroll: true });
}

function finishRound() {
  remaining = 0;
  cancelAnimationFrame(frame);
  stopSound();
  setMode("ended");
  introFlight.hidden = true;
  updateStats();
  const title = hits === 0 ? "今晚手下留蚊。" : "今晚拍到这儿。";
  panelText("本局结束", title, `你拍中了 ${hits} 只，挣到 ${hits} 点。`, "再拍一局");
  primary.focus({ preventScroll: true });
}

const shop = createShop({
  onOpen() {
    resumeAfterShop = mode === "running";
    if (resumeAfterShop) pauseRound(false);
  },
  onClose() {
    if (resumeAfterShop && mode === "paused" && !document.hidden) runRound();
    resumeAfterShop = false;
  },
  onChange: updateEquipment,
});

primary.addEventListener("click", () => {
  if (mode === "story") {
    effects = [];
    setDark(true);
    runRound();
    render(lastTick);
  } else if (mode === "paused") {
    runRound();
  }
  if (mode === "ready" || mode === "ended") startRound();
});
pauseButton.addEventListener("click", () => pauseRound());
sprayButton.addEventListener("click", () => {
  if (mode !== "running" || !shop.wallet.spray) return;
  sprayArmed = !sprayArmed;
  pointerAim = null;
  updateEquipment();
  if (sprayArmed) showFeedback("选一个位置喷洒。", performance.now());
  field.focus({ preventScroll: true });
});
document.addEventListener("visibilitychange", () => { if (document.hidden) pauseRound(); });

soundButton.addEventListener("click", () => {
  muted = !muted;
  try { localStorage.setItem("mosquito-panic-muted", String(muted)); } catch { /* Per-page state still works. */ }
  updateSoundButton();
  if (muted) stopSound();
  else if (mode === "running") void unlockSound();
});

field.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || mode !== "running") return;
  const bounds = field.getBoundingClientRect();
  aim = null;
  swat(event.clientX - bounds.left, event.clientY - bounds.top, event.pointerType === "touch");
});
field.addEventListener("pointermove", (event) => {
  if (!sprayArmed || event.pointerType === "touch") return;
  const bounds = field.getBoundingClientRect();
  aim = null;
  pointerAim = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
});
field.addEventListener("pointerleave", () => { pointerAim = null; });

document.addEventListener("keydown", (event) => {
  if (shop.isOpen) return;
  if (event.code === "Space" && (mode === "running" || mode === "paused")) {
    const otherButton = event.target instanceof HTMLButtonElement && event.target !== primary && event.target !== pauseButton;
    if (otherButton || event.repeat) return;
    event.preventDefault();
    if (mode === "running") pauseRound();
    else runRound();
  }
});

field.addEventListener("keydown", (event) => {
  if (mode !== "running") return;
  const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const direction = directions[event.key];
  if (event.key !== "Enter" && !direction) return;
  event.preventDefault();
  aim ??= { x: width / 2, y: height / 2 };
  if (event.key === "Enter") {
    if (!event.repeat) swat(aim.x, aim.y);
    return;
  }
  const step = event.shiftKey ? 32 : 14;
  aim.x = clamp(aim.x + direction[0] * step, 15, width - 15);
  aim.y = clamp(aim.y + direction[1] * step, 30, height - 15);
});

mosquitoArt.drawSpecimen($("specimen"));
updateSoundButton();
updateStats();
try {
  const host = window.parent;
  const fitDesktop = () => {
    shell.classList.toggle("compact", host.innerHeight < 850);
    shell.style.setProperty("--viewport-height", `${host.innerHeight}px`);
  };
  fitDesktop();
  host.addEventListener("resize", fitDesktop);
  window.addEventListener("pagehide", (event) => {
    if (!event.persisted) host.removeEventListener("resize", fitDesktop);
  });
} catch { /* The component can also run in a cross-origin iframe. */ }
resizeField();
new ResizeObserver(resizeField).observe(arena);

if (window.parent !== window) {
  let sentHeight = 0;
  const post = (type, data) => window.parent.postMessage({ isStreamlitMessage: true, type, ...data }, "*");
  const resizeFrame = () => {
    const contentHeight = Math.ceil(shell.getBoundingClientRect().height);
    if (contentHeight === sentHeight) return;
    sentHeight = contentHeight;
    post("streamlit:setFrameHeight", { height: contentHeight });
  };
  window.addEventListener("message", (event) => {
    if (event.source === window.parent && event.data?.type === "streamlit:render") {
      sentHeight = 0;
      resizeFrame();
    }
  });
  post("streamlit:componentReady", { apiVersion: 1 });
  new ResizeObserver(resizeFrame).observe(shell);
  resizeFrame();
}
