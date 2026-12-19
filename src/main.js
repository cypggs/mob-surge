import * as THREE from 'three';
import { buildEnvironment, buildGate, buildBarrel, buildCannon, buildSkeletonBoss, buildBruteBoss, mobGeometry, seaMobGeometry, crackDecal, textTexture } from './world.js';
import { GameAudio } from './audio.js';

// ================= 关卡定义 =================
const LEVELS = [
  {
    name: '沙漠骷髅桥', emoji: '💀', desc: '学会选道倍增，围殴骷髅王', boss: 'skeleton', bossName: '💀 骷髅王',
    bossHp: 1250, bossSpeed: 0.155, bossScale: 1.28, fireRate: 6.5, redRate: 3.2, redGrowth: 0.02,
    theme: { skyTop: '#2f7fd0', skyMid: '#8ec9ee', skyBot: '#f6d9a8', fog: 0xe8cf9f, sand: 0xe3b877, rock: 0xa9743f, rock2: 0x8a5a30, track: '#8d7d74', wall: 0x6e5a4a },
    gates: [
      { kind: 'add', value: 1, x: -4.6, z: 4 }, { kind: 'add', value: 1, x: -4.6, z: 1 }, { kind: 'add', value: 1, x: -4.6, z: -2 },
      { kind: 'mul', value: 3, x: 0, z: 2.5 }, { kind: 'mul', value: 2, x: 0, z: -3 },
      { kind: 'add', value: 1, x: 4.6, z: 3 }, { kind: 'mul', value: 3, x: 4.6, z: -2.5 },
      { kind: 'big', value: 100, x: 0, z: -9.5, width: 9 },
    ],
    barrels: [],
  },
  {
    name: '红潮竞技场', emoji: '🌊', desc: '打爆 999 火焰桶，×100 反淹红海', boss: 'brute', bossName: '⭐ 黄色巨人',
    bossHp: 5600, bossSpeed: 0.145, bossScale: 1.0, fireRate: 7, redRate: 4.6, redGrowth: 0.04,
    theme: { skyTop: '#3a8dde', skyMid: '#a5d8f5', skyBot: '#fde9c8', fog: 0xdcc7a0, sand: 0xe8c48c, rock: 0xb07a45, rock2: 0x96653a, track: '#7d746e', wall: 0x5b4a3f },
    gates: [
      { kind: 'add', value: 1, x: -4.6, z: 5 }, { kind: 'add', value: 1, x: -4.6, z: 2.4 }, { kind: 'add', value: 1, x: -4.6, z: -0.2 },
      { kind: 'add', value: 1, x: -4.6, z: -2.8 }, { kind: 'add', value: 1, x: -4.6, z: -5.4 },
      { kind: 'mul', value: 3, x: 0, z: 2.5 }, { kind: 'mul', value: 4, x: 0, z: -3.5 },
      { kind: 'gold', value: 99, x: 4.6, z: -4.5 }, { kind: 'gold', value: 99, x: 4.6, z: -7.5 },
      { kind: 'big', value: 100, x: 0, z: -10.5, width: 10 },
    ],
    barrels: [{ x: 4.6, z: 0.5, hp: 999 }],
  },
  {
    name: '熔火王座', emoji: '🔥', desc: '双桶 ×5 门，骷髅王狂暴跳砸', boss: 'skeleton', bossName: '👑 熔火骷髅王',
    bossHp: 3900, bossSpeed: 0.14, bossScale: 1.45, fireRate: 7.5, redRate: 6.2, redGrowth: 0.05,
    theme: { skyTop: '#312e5e', skyMid: '#7c4a7a', skyBot: '#ff9a5c', fog: 0xc47a52, sand: 0xc98a5a, rock: 0x6e4530, rock2: 0x553322, track: '#5e5148', wall: 0x40332a },
    gates: [
      { kind: 'add', value: 1, x: -4.6, z: 5 }, { kind: 'add', value: 1, x: -4.6, z: 2.4 }, { kind: 'mul', value: 3, x: -4.6, z: -2 },
      { kind: 'mul', value: 3, x: 0, z: 3 }, { kind: 'mul', value: 5, x: 0, z: -3 },
      { kind: 'gold', value: 99, x: 4.6, z: -4.5 }, { kind: 'mul', value: 4, x: 4.6, z: -7.5 },
      { kind: 'big', value: 100, x: 0, z: -10.5, width: 10 },
    ],
    barrels: [{ x: 4.6, z: 0.5, hp: 999 }, { x: -4.6, z: -6, hp: 666 }],
  },
];
const ARENA_X = 6.9, CANNON_Z = 11.5, BOSS_START_Z = -19, LOSE_Z = 8.6;
const MAX_BLUE = 2600, MAX_RED = 2600;
const params = new URLSearchParams(location.search);
const AUTO = params.get('auto') === '1';
const TIME_SCALE = Math.min(20, parseFloat(params.get('speed') || '1'));
const SIM = params.get('sim') === '1';

// ================= 渲染器 / 场景 =================
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
let quality = 0; // 0高 1中 2低
renderer.setPixelRatio(params.get('lowfx') ? 1 : Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = !params.get('lowfx');
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
document.getElementById('game').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 400);
const CAM_BASE = new THREE.Vector3(0, 22.5, 26.5);
const CAM_LOOK = new THREE.Vector3(0, 0.5, -5.2);
camera.position.copy(CAM_BASE); camera.lookAt(CAM_LOOK);

scene.add(new THREE.HemisphereLight(0xbfe3ff, 0xe8c48c, 0.95));
const sun = new THREE.DirectionalLight(0xfff2d8, 2.4);
sun.position.set(18, 34, 12); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -22; sun.shadow.camera.right = 22;
sun.shadow.camera.top = 30; sun.shadow.camera.bottom = -30;
sun.shadow.camera.far = 90; sun.shadow.bias = -0.0006;
scene.add(sun);
const fill = new THREE.DirectionalLight(0x93c5fd, 0.5); fill.position.set(-16, 12, -20); scene.add(fill);

function layout() {
  const a = innerWidth / innerHeight;
  camera.aspect = a;
  camera.fov = a < 0.6 ? 63 : a < 0.9 ? 58 : 50;
  CAM_BASE.set(0, a < 0.6 ? 20.5 : 19, a < 0.6 ? 26 : 24);
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', layout); layout();

// ================= 人潮实例 =================
const mobGeo = mobGeometry();
const mobMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
function makeCrowd(max, color, emissive) {
  const mesh = new THREE.InstancedMesh(mobGeo, mobMat.clone(), max);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.castShadow = true; mesh.frustumCulled = false; mesh.count = 0;
  const c = new THREE.Color(color);
  for (let i = 0; i < max; i++) {
    const v = 0.88 + Math.random() * 0.24;
    mesh.setColorAt(i, new THREE.Color(c.r * v, c.g * v, c.b * v));
  }
  mesh.instanceColor.needsUpdate = true;
  mesh.material.emissive = new THREE.Color(emissive); mesh.material.emissiveIntensity = 0.16;
  scene.add(mesh);
  return mesh;
}
const blueMesh = makeCrowd(MAX_BLUE, 0x2196f3, 0x0a3d7a);
const redMesh = makeCrowd(MAX_RED, 0xe53935, 0x6a0a0a);
// 红海蓄水池（顶部密集红兵，营造无边红海）
const SEA_N = 950;
const seaMesh = (() => { const m = new THREE.InstancedMesh(seaMobGeometry(), mobMat.clone(), SEA_N);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0;
  const c = new THREE.Color(0xd32f2f);
  for (let i = 0; i < SEA_N; i++) { const v = 0.85 + Math.random() * 0.3; m.setColorAt(i, new THREE.Color(c.r * v, c.g * v, c.b * v)); }
  m.instanceColor.needsUpdate = true; m.material.emissive = new THREE.Color(0x5a0808); m.material.emissiveIntensity = 0.16;
  scene.add(m); return m; })();
const seaData = [];
{
  const dummy = new THREE.Object3D();
  for (let i = 0; i < SEA_N; i++) {
    const x = -7.4 + Math.random() * 14.8, z = -13.2 - Math.random() * 9.5;
    seaData.push({ x, z, phase: Math.random() * 9 });
    dummy.position.set(x, 0, z); dummy.rotation.y = Math.PI + (Math.random() - 0.5);
    dummy.scale.setScalar(0.92 + Math.random() * 0.2); dummy.updateMatrix();
    seaMesh.setMatrixAt(i, dummy.matrix);
  }
  seaMesh.count = SEA_N; seaMesh.instanceMatrix.needsUpdate = true;
}

// ================= 粒子池 =================
const PMAX = 4000;
const pGeo = new THREE.BufferGeometry();
const pPos = new Float32Array(PMAX * 3), pCol = new Float32Array(PMAX * 3), pSize = new Float32Array(PMAX);
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
pGeo.setAttribute('psize', new THREE.BufferAttribute(pSize, 1));
const pMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, vertexColors: true,
  vertexShader: 'attribute float psize; varying vec3 vC; void main(){ vC=color; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=psize*(240.0/-mv.z); gl_Position=projectionMatrix*mv; }',
  fragmentShader: 'varying vec3 vC; void main(){ vec2 d=gl_PointCoord-0.5; float a=smoothstep(0.5,0.12,length(d)); gl_FragColor=vec4(vC,a*0.92); }',
});
const points = new THREE.Points(pGeo, pMat); points.frustumCulled = false; scene.add(points);
const particles = [];
function burst(x, y, z, n, color, speed = 3.2, up = 3.4, life = 0.65, size = 0.55, gravity = -6) {
  const c = new THREE.Color(color);
  for (let i = 0; i < n && particles.length < PMAX; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.random() * speed;
    particles.push({
      x, y, z, vx: Math.cos(a) * r, vy: Math.random() * up, vz: Math.sin(a) * r,
      life: life * (0.6 + Math.random() * 0.7), t: 0, size: size * (0.7 + Math.random() * 0.7),
      r: c.r * (0.8 + Math.random() * 0.4), g: c.g * (0.8 + Math.random() * 0.4), b: c.b * (0.8 + Math.random() * 0.4), gravity,
    });
  }
}
function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]; p.t += dt;
    if (p.t >= p.life) { particles.splice(i, 1); continue; }
    p.vy += p.gravity * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.y < 0.08) { p.y = 0.08; p.vy *= -0.35; }
  }
  for (let i = 0; i < PMAX; i++) {
    if (i < particles.length) {
      const p = particles[i], k = 1 - p.t / p.life;
      pPos.set([p.x, p.y, p.z], i * 3); pCol.set([p.r, p.g, p.b], i * 3); pSize[i] = p.size * (0.5 + k);
    } else { pPos[i * 3 + 1] = -50; pSize[i] = 0; }
  }
  pGeo.attributes.position.needsUpdate = true;
  pGeo.attributes.color.needsUpdate = true;
  pGeo.attributes.psize.needsUpdate = true;
}

// ================= 游戏状态 =================
const audio = new GameAudio(); if (AUTO || SIM) audio.muted = true;
let state = 'menu'; // menu | playing | paused | won | lost
let levelIdx = 0, level = null;
let blues = [], reds = [], gates = [], barrels = [];
let cannon = null, cannonX = 0, cannonTargetX = 0, cannonVel = 0, recoil = 0;
let boss = null, bossHp = 0, bossMaxHp = 0, bossZ = BOSS_START_Z, bossState = 'walk', bossTimer = 0, bossFlash = 0, enraged = false;
let envGroup = null, levelGroup = null;
let fireAcc = 0, redAcc = 0, elapsed = 0, kills = 0, spawned = 0, peakBlue = 0, overflowPower = 0;
let shake = 0, hitStop = 0, comboCount = 0, comboTimer = 0, hintShown = true;
let slamTelegraph = null;
const clock = new THREE.Clock();
let fpsAcc = 0, fpsN = 0, fpsTimer = 0, lowFpsTime = 0;

const $ = id => document.getElementById(id);
const progress = JSON.parse(localStorage.getItem('mob-surge-progress') || '{"unlocked":1,"stars":{}}');
function saveProgress() { localStorage.setItem('mob-surge-progress', JSON.stringify(progress)); }

function clearLevel() {
  if (envGroup) { scene.remove(envGroup); envGroup = null; }
  if (levelGroup) { scene.remove(levelGroup); levelGroup = null; }
  blues = []; reds = []; gates = []; barrels = []; particles.length = 0;
  blueMesh.count = 0; redMesh.count = 0;
  document.querySelectorAll('.float-text').forEach(e => e.remove());
}

function startLevel(idx) {
  clearLevel();
  levelIdx = idx; level = LEVELS[idx];
  envGroup = buildEnvironment(scene, level.theme);
  levelGroup = new THREE.Group(); scene.add(levelGroup);
  gates = level.gates.map((def, i) => {
    const mesh = buildGate(def); levelGroup.add(mesh);
    return { ...def, id: i, mesh, width: def.width || 3.4, pulse: 0 };
  });
  barrels = level.barrels.map(def => {
    const mesh = buildBarrel(def); levelGroup.add(mesh);
    const label = makeLabelSprite(def.hp, '#ffffff');
    label.position.set(def.x, 3.1, def.z); levelGroup.add(label);
    return { ...def, maxHp: def.hp, mesh, label, alive: true, flash: 0 };
  });
  cannon = buildCannon(); cannon.position.set(0, 0, CANNON_Z); levelGroup.add(cannon);
  cannonX = 0; cannonTargetX = 0; cannonVel = 0;
  boss = level.boss === 'skeleton' ? buildSkeletonBoss(level.bossScale) : buildBruteBoss(level.bossScale);
  bossZ = BOSS_START_Z; boss.position.set(0, 0, bossZ); boss.rotation.y = 0;
  levelGroup.add(boss);
  bossHp = bossMaxHp = level.bossHp; bossState = 'walk'; bossTimer = 4; enraged = false; bossFlash = 0;
  const initRed = [110, 200, 240][idx];
  for (let i = 0; i < initRed; i++) {
    const lane = [-4.6, 0, 4.6][(Math.random() * 3) | 0];
    spawnRed(lane + (Math.random() - 0.5) * 3.2, -8 - Math.random() * 4.5);
  }
  fireAcc = 0; redAcc = 0; elapsed = 0; kills = 0; spawned = 0; peakBlue = 0; overflowPower = 0;
  shake = 0; hitStop = 0; comboCount = 0;
  state = 'playing';
  $('menu').style.display = 'none'; $('result').classList.add('hidden'); $('pause').classList.add('hidden');
  $('hud').style.display = ''; $('hint').style.display = hintShown ? '' : 'none';
  $('level-pill').textContent = `第 ${idx + 1} 关 · ${level.name}`;
  $('boss-name').textContent = level.bossName;
  $('boss-bar').classList.remove('enrage');
  audio.ensure(); audio.startBgm(); audio.roar();
  shake = Math.max(shake, 0.35);
  showCombo(`${level.emoji} ${level.name}`);
  updateHud();
}

function makeLabelSprite(text, color = '#fff', size = 120) {
  const tex = textTexture(String(text), { w: 384, h: 192, bg: 'rgba(0,0,0,0)', fg: color, font: size });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sp.scale.set(3.2, 1.6, 1); sp.renderOrder = 10;
  return sp;
}
function setLabel(sprite, text) {
  sprite.material.map.dispose();
  sprite.material.map = textTexture(String(text), { w: 384, h: 192, bg: 'rgba(0,0,0,0)', fg: '#ffffff', font: 120 });
  sprite.material.needsUpdate = true;
}

function showCombo(text) {
  const el = $('combo'); el.textContent = text;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
}
const _v = new THREE.Vector3();
function floatText(x, y, z, text, color = '#fde047', size = 26) {
  if (SIM) return;
  _v.set(x, y, z).project(camera);
  if (_v.z > 1) return;
  const el = document.createElement('div');
  el.className = 'float-text'; el.textContent = text;
  el.style.left = ((_v.x * 0.5 + 0.5) * innerWidth) + 'px';
  el.style.top = ((-_v.y * 0.5 + 0.5) * innerHeight) + 'px';
  el.style.color = color; el.style.fontSize = size + 'px';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 920);
}

function updateHud() {
  $('mob-count').textContent = blues.length + (overflowPower > 0 ? ` (+${overflowPower})` : '');
  const pct = Math.max(0, bossHp / bossMaxHp * 100);
  $('boss-fill').style.width = pct + '%';
  $('boss-hp').textContent = Math.max(0, Math.ceil(bossHp)).toLocaleString();
}

// ================= 生成 =================
function spawnBlue(x, z, vx = 0, gateMask = 0) {
  if (blues.length >= MAX_BLUE) { overflowPower++; return null; }
  const m = { x, z, vx, vz: -5.2, phase: Math.random() * 9, scale: 0.92 + Math.random() * 0.2, gateMask, dead: false, laneX: x };
  blues.push(m); spawned++;
  return m;
}
function spawnRed(x, z) {
  if (reds.length >= MAX_RED) return null;
  const m = { x, z, vx: 0, vz: 2.6 + Math.random() * 0.5, phase: Math.random() * 9, scale: 0.92 + Math.random() * 0.2, dead: false, laneX: x };
  reds.push(m);
  return m;
}

// ================= 输入：单指拖动 =================
let dragId = null, dragStartX = 0, dragStartCannon = 0;
const stage = renderer.domElement;
stage.addEventListener('pointerdown', e => {
  audio.ensure();
  if (state !== 'playing' || dragId !== null) return;
  dragId = e.pointerId; dragStartX = e.clientX; dragStartCannon = cannonTargetX;
  stage.setPointerCapture(e.pointerId);
  if (hintShown) { hintShown = false; $('hint').style.display = 'none'; }
});
stage.addEventListener('pointermove', e => {
  if (e.pointerId !== dragId || state !== 'playing') return;
  const gain = e.pointerType === 'touch' ? 1.3 : 1.12;
  const worldPerPx = (ARENA_X * 2.35) / innerWidth;
  cannonTargetX = THREE.MathUtils.clamp(dragStartCannon + (e.clientX - dragStartX) * worldPerPx * gain, -ARENA_X + 1.0, ARENA_X - 1.0);
});
const endDrag = e => { if (e.pointerId === dragId) dragId = null; };
stage.addEventListener('pointerup', endDrag);
stage.addEventListener('pointercancel', endDrag);
addEventListener('keydown', e => {
  if (state !== 'playing') return;
  if (e.key === 'ArrowLeft' || e.key === 'a') cannonTargetX = Math.max(-ARENA_X + 1.0, cannonTargetX - 1.6);
  if (e.key === 'ArrowRight' || e.key === 'd') cannonTargetX = Math.min(ARENA_X - 1.0, cannonTargetX + 1.6);
  if (e.key === 'Escape' || e.key === 'p') togglePause();
});

// ================= 模拟 =================
const CELL = 0.72;
const hash = new Map();
const cellKey = (x, z) => ((x / CELL + 40) | 0) * 256 + ((z / CELL + 60) | 0);
function buildHash() {
  hash.clear();
  for (let i = 0; i < reds.length; i++) {
    const k = cellKey(reds[i].x, reds[i].z);
    let arr = hash.get(k); if (!arr) hash.set(k, arr = []);
    arr.push(i);
  }
}
function eachRedNear(x, z, fn) {
  const cx = (x / CELL + 40) | 0, cz = (z / CELL + 60) | 0;
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
    const arr = hash.get((cx + dx) * 256 + (cz + dz));
    if (arr) for (const i of arr) if (fn(reds[i]) === false) return;
  }
}

const sepHash = new Map();
function separate(arr, dt) {
  sepHash.clear();
  for (let i = 0; i < arr.length; i++) {
    const k = cellKey(arr[i].x, arr[i].z);
    let a = sepHash.get(k); if (!a) sepHash.set(k, a = []);
    a.push(i);
  }
  for (let i = 0; i < arr.length; i++) {
    const m = arr[i];
    const cx = (m.x / CELL + 40) | 0, cz = (m.z / CELL + 60) | 0;
    let px = 0, pz = 0, checked = 0;
    for (let dx = -1; dx <= 1 && checked < 14; dx++) for (let dz = -1; dz <= 1 && checked < 14; dz++) {
      const a = sepHash.get((cx + dx) * 256 + (cz + dz));
      if (!a) continue;
      for (const j of a) {
        if (j === i || checked++ > 14) continue;
        const o = arr[j], ddx = m.x - o.x, ddz = m.z - o.z;
        const d2 = ddx * ddx + ddz * ddz;
        if (d2 > 0.0001 && d2 < 0.3) { const inv = 1 / Math.sqrt(d2); px += ddx * inv * (0.55 - Math.sqrt(d2)); pz += ddz * inv * (0.55 - Math.sqrt(d2)); }
      }
    }
    m.vx += px * 14 * dt; m.vz += pz * 9 * dt;
  }
}
function triggerGate(m, gate) {
  if (gate.kind === 'mul' && elapsed - (gate.lastTrig || -9) < 0.14) { m.gateMask |= (1 << gate.id); return; }
  gate.lastTrig = elapsed;
  gate.pulse = 1;
  const mask = m.gateMask | (1 << gate.id);
  let add = 0;
  if (gate.kind === 'add') add = gate.value;
  else if (gate.kind === 'gold') add = Math.min(gate.value, 46);
  else add = gate.value - 1; // ×N：本体 + (N-1) 克隆
  if (gate.kind === 'big') add = Math.min(90, Math.max(24, (MAX_BLUE - blues.length) >> 2));
  for (let i = 0; i < add; i++) {
    const a = i * 2.39996, r = 0.22 + Math.sqrt(i) * 0.17; // 黄金角螺旋扇形
    const c = spawnBlue(
      THREE.MathUtils.clamp(m.x + Math.cos(a) * r * 1.5, -ARENA_X, ARENA_X),
      gate.z - 0.45 - Math.abs(Math.sin(a)) * r,
      (Math.random() - 0.5) * 1.6, mask);
    if (!c) break;
    c.laneX = m.laneX;
  }
  m.gateMask = mask;
  const colors = { add: 0x38bdf8, mul: 0xc084fc, big: 0xfbbf24, gold: 0xfde047 };
  burst(m.x, 1.1, gate.z - 0.3, gate.kind === 'big' ? 60 : gate.kind === 'add' ? 7 : 22,
    colors[gate.kind], gate.kind === 'big' ? 5 : 2.6, 4.2, 0.7, 0.6);
  comboCount++; comboTimer = 1.6;
  if (gate.kind === 'mul' && comboCount % 6 === 0) showCombo(`×${gate.value} 爆发！`);
  if (gate.kind === 'big') { showCombo('×100 人潮决堤！！'); shake = Math.max(shake, 0.5); hitStop = Math.max(hitStop, 0.06); }
  if (gate.kind === 'gold') floatText(m.x, 2.2, gate.z, '+99', '#fde047', 34);
  audio.gate(gate.kind === 'add' ? 1 : gate.value);
  if (navigator.vibrate && gate.value >= 3) navigator.vibrate(12);
}

function damageBoss(amount, x, z) {
  if (state !== 'playing') return;
  bossHp -= amount; bossFlash = 1;
  if (!enraged && bossHp > 0 && bossHp < bossMaxHp * 0.2) {
    enraged = true; $('boss-bar').classList.add('enrage');
    showCombo('🔥 Boss 狂暴了！'); audio.roar(); shake = Math.max(shake, 0.7);
    burst(0, 5, bossZ + 2, 90, 0xff6a00, 5, 6, 1.0, 0.8);
  }
  if (bossHp <= 0) { bossHp = 0; winLevel(); }
  updateHud();
}

function step(dt) {
  elapsed += dt;
  // ---- 炮台跟随（指数平滑 + 速度钳制）----
  if (AUTO && !params.get('idle')) botDrive();
  const prevX = cannonX;
  const k = 1 - Math.exp(-dt / 0.055);
  cannonX += (cannonTargetX - cannonX) * k;
  cannonVel = dt > 0 ? (cannonX - prevX) / dt : 0;
  cannon.position.x = cannonX;
  const tank = cannon.userData.tank;
  tank.rotation.z = THREE.MathUtils.clamp(-cannonVel * 0.045, -0.22, 0.22);
  tank.rotation.y = THREE.MathUtils.clamp(-cannonVel * 0.05, -0.32, 0.32);
  recoil = Math.max(0, recoil - dt * 7);
  cannon.userData.barrel.position.z = -0.7 + recoil * 0.16;
  cannon.userData.pad.rotation.y += dt * 0.7;
  tank.position.y = 0.28 + Math.sin(elapsed * 7) * 0.03;

  // ---- 发射小兵 ----
  fireAcc += dt * level.fireRate;
  while (fireAcc >= 1) {
    fireAcc -= 1;
    const m = spawnBlue(cannonX + (Math.random() - 0.5) * 1.1, CANNON_Z - 1.9, cannonVel * 0.22 + (Math.random() - 0.5) * 0.8);
    if (m) { m.laneX = cannonX + (Math.random() - 0.5) * 1.7; recoil = 1; audio.pop(); burst(cannonX, 1.15, CANNON_Z - 2.1, 3, 0xbae6fd, 1.1, 1.2, 0.32, 0.4, -2); }
  }
  // ---- 红潮增援 ----
  const redRate = level.redRate + elapsed * level.redGrowth + blues.length * 0.011 + (enraged ? 2.5 : 0);
  redAcc += dt * redRate;
  while (redAcc >= 1) {
    redAcc -= 1;
    const lane = [-4.6, 0, 0, 4.6][(Math.random() * 4) | 0];
    spawnRed(lane + (Math.random() - 0.5) * 2.6, -12.6 - Math.random() * 1.5);
  }

  buildHash();
  separate(blues, dt); separate(reds, dt);
  // ---- 蓝兵 ----
  let clashSounds = 0;
  for (const m of blues) {
    if (m.dead) continue;
    const prevZ = m.z;
    // 寻向 + 车道弹簧
    let ax = (m.laneX - m.x) * 0.55, az = (-5.2 - m.vz) * 2.4;
    // 分离（只查红哈希做对冲，蓝蓝分离用网格近似：拥挤降速）
    m.vx += ax * dt; m.vz += az * dt;
    m.vx *= Math.exp(-dt * 2.2);
    m.x += m.vx * dt; m.z += m.vz * dt;
    if (m.x < -ARENA_X) { m.x = -ARENA_X; m.vx = Math.abs(m.vx) * 0.5; }
    if (m.x > ARENA_X) { m.x = ARENA_X; m.vx = -Math.abs(m.vx) * 0.5; }
    // 穿门
    for (const gate of gates) {
      if (m.gateMask & (1 << gate.id)) continue;
      if (prevZ > gate.z && m.z <= gate.z && Math.abs(m.x - gate.x) < gate.width / 2) {
        if (gate.kind === 'big' && (barrels.some(b => b.alive) || bossHp > bossMaxHp * 0.65)) { m.gateMask |= (1 << gate.id); if (Math.random() < 0.02) floatText(gate.x, 3.4, gate.z, '🛡 ×100 护盾：先削 Boss 到 65%', '#fca5a5', 20); }
        else triggerGate(m, gate);
      }
    }
    // 撞桶
    for (const b of barrels) {
      if (!b.alive) continue;
      const dx = m.x - b.x, dz = m.z - b.z;
      if (dx * dx + dz * dz < 2.1) {
        m.dead = true; b.hp -= 15; b.flash = 1; kills++;
        burst(m.x, 0.8, m.z, 6, 0xffffff, 1.8, 2.4, 0.45, 0.55);
        if (b.hp % 27 < 9 || b.hp <= 0) setLabel(b.label, Math.max(0, b.hp));
        if (b.hp <= 0) explodeBarrel(b);
        break;
      }
    }
    if (m.dead) continue;
    // 撞 Boss
    const bdx = m.x, bdz = m.z - (bossZ + 1.6);
    if (bdx * bdx + bdz * bdz < 11.5 && m.z < bossZ + 4.6) {
      m.dead = true; kills++;
      const dmg = 1 + Math.min(4, overflowPower * 0.002);
      if (overflowPower > 0) overflowPower = Math.max(0, overflowPower - 1);
      burst(m.x, 1.0, m.z, 7, 0xfde68a, 2.2, 3, 0.5, 0.6);
      damageBoss(dmg, m.x, m.z);
      continue;
    }
    // 蓝红对冲
    eachRedNear(m.x, m.z, r => {
      if (r.dead) return;
      const dx = m.x - r.x, dz = m.z - r.z;
      if (dx * dx + dz * dz < 0.42) {
        m.dead = true; r.dead = true; kills++;
        burst((m.x + r.x) / 2, 0.75, (m.z + r.z) / 2, 6, 0xf1f5f9, 1.7, 2.6, 0.5, 0.62, -3);
        if (clashSounds < 2 && Math.random() < 0.3) { audio.clash(); clashSounds++; }
        return false;
      }
    });
    if (m.z < -22) m.dead = true;
  }
  // ---- 红兵 ----
  for (const r of reds) {
    if (r.dead) continue;
    r.laneX += (cannonX - r.laneX) * dt * 0.03;
    let ax = (r.laneX - r.x) * 0.7;
    // 红兵被蓝潮推挤：前方有蓝兵时减速（战线壳）
    r.vx += ax * dt; r.vx *= Math.exp(-dt * 2.4);
    r.vz += ((2.75) - r.vz) * dt * 1.8;
    r.x += r.vx * dt; r.z += r.vz * dt;
    r.x = THREE.MathUtils.clamp(r.x, -ARENA_X, ARENA_X);
    if (r.z > CANNON_Z - 0.6) { // 红兵淹到炮台（只有撞上炮台本体才扣耐久）
      r.dead = true;
      if (Math.abs(r.x - cannonX) > 2.3) continue;
      burst(cannonX, 1.2, CANNON_Z - 0.5, 16, 0xef4444, 3, 4, 0.6, 0.7);
      if (elapsed - lastCannonHit < 2) continue;
      lastCannonHit = elapsed;
      audio.hurt(); shake = Math.max(shake, 0.45);
      cannonHp -= 1;
      floatText(cannonX, 3, CANNON_Z, `炮台受损 ${cannonHp}`, '#fca5a5', 24);
      if (cannonHp <= 0) loseLevel('红潮淹没了炮台！');
    }
  }
  blues = blues.filter(m => !m.dead);
  reds = reds.filter(r => !r.dead);
  peakBlue = Math.max(peakBlue, blues.length);
  comboTimer -= dt; if (comboTimer <= 0) comboCount = 0;

  stepBoss(dt);
  // 门脉冲
  for (const gate of gates) {
    gate.pulse = Math.max(0, gate.pulse - dt * 2.6);
    const s = 1 + gate.pulse * 0.16 + Math.sin(elapsed * 3 + gate.id) * 0.015;
    gate.mesh.scale.set(s, s, 1);
    gate.mesh.userData.glow.material.opacity = 0.16 + gate.pulse * 0.55;
  }
  for (const b of barrels) {
    if (!b.alive) continue;
    b.flash = Math.max(0, b.flash - dt * 6);
    b.mesh.scale.setScalar(1 + b.flash * 0.07);
    if (Math.random() < dt * 14) burst(b.x + (Math.random() - 0.5) * 1.6, 2.4, b.z, 1, 0xff7a1a, 0.4, 2.2, 0.7, 0.7, 2.5);
  }
  updateHudThrottled(dt);
}
let cannonHp = 30;
let lastCannonHit = -9;
let hudTimer = 0;
function updateHudThrottled(dt) { hudTimer -= dt; if (hudTimer <= 0) { hudTimer = 0.15; updateHud(); } }

function explodeBarrel(b) {
  b.alive = false; b.mesh.visible = false; b.label.visible = false;
  burst(b.x, 1.6, b.z, 130, 0xff8a2a, 6.5, 7, 1.0, 0.85);
  burst(b.x, 1.6, b.z, 60, 0x475569, 4, 5, 1.3, 1.0, -2);
  const crack = crackDecal(3.2); crack.position.set(b.x, 0.03, b.z); levelGroup.add(crack);
  let cleared = 0;
  for (const r of reds) {
    const dx = r.x - b.x, dz = r.z - b.z;
    if (dx * dx + dz * dz < 30) { r.dead = true; cleared++; }
  }
  showCombo(`💥 火焰桶爆炸！清场 ${cleared}`);
  floatText(b.x, 3.4, b.z, '+99 通道打开！', '#fde047', 30);
  audio.explosion(); shake = Math.max(shake, 0.8); hitStop = Math.max(hitStop, 0.09);
  if (navigator.vibrate) navigator.vibrate([40, 30, 60]);
}

// ================= Boss AI 与动画 =================
function stepBoss(dt) {
  if (!boss || state !== 'playing') return;
  bossTimer -= dt;
  const u = boss.userData;
  const speedMul = enraged ? 1.75 : 1;
  if (bossState === 'walk') {
    bossZ += level.bossSpeed * speedMul * dt;
    if (bossTimer <= 0 && bossZ > -13) { bossState = 'slamWindup'; bossTimer = 0.85; audio.roar(); }
  }
  boss.position.z = bossZ;
  boss.position.x = Math.sin(elapsed * 0.35) * 1.1;
  if (bossZ >= LOSE_Z) { loseLevel(`${level.bossName} 踩碎了炮台！`); return; }

  const walkPhase = elapsed * (enraged ? 3.4 : 2.3);
  const slamK = bossState === 'slamWindup' ? 1 - bossTimer / 0.85 : bossState === 'slam' ? Math.max(0, bossTimer / 0.45) : 0;
  if (bossState === 'slamWindup' && bossTimer <= 0) {
    bossState = 'slam'; bossTimer = 0.45;
    doSlam();
  } else if (bossState === 'slam' && bossTimer <= 0) {
    bossState = 'walk'; bossTimer = enraged ? 3.2 : 5.2;
  }
  // 身体动画
  u.hips.position.y = (u.kind === 'skeleton' ? 5.2 : 4.4) + Math.abs(Math.sin(walkPhase)) * 0.34 - slamK * 0.8;
  u.hips.rotation.z = Math.sin(walkPhase) * 0.07;
  u.torso.rotation.x = 0.16 + Math.sin(walkPhase * 0.5) * 0.05 + slamK * 0.55;
  u.head.rotation.x = -0.12 + Math.sin(elapsed * 1.7) * 0.06 + slamK * 0.3;
  u.head.rotation.y = Math.sin(elapsed * 0.6) * 0.22;
  u.jaw.rotation.x = 0.18 + Math.max(0, Math.sin(elapsed * 2.1)) * (enraged ? 0.55 : 0.3) + slamK * 0.4;
  u.legs.forEach((leg, i) => {
    const ph = walkPhase + i * Math.PI;
    leg.hip.rotation.x = Math.sin(ph) * 0.55;
    leg.knee.rotation.x = Math.max(0, -Math.cos(ph)) * 0.7;
  });
  u.arms.forEach((arm, i) => {
    const ph = walkPhase + i * Math.PI;
    if (slamK > 0.02) {
      arm.shoulder.rotation.x = -2.5 * Math.sin(Math.min(1, slamK) * Math.PI * 0.62);
      arm.elbow.rotation.x = -0.4 * slamK;
    } else {
      arm.shoulder.rotation.x = Math.sin(ph) * 0.5 - 0.25;
      arm.elbow.rotation.x = -0.35 - Math.max(0, Math.cos(ph)) * 0.4;
    }
    arm.shoulder.rotation.z = arm.side * (0.42 + Math.sin(elapsed * 1.3 + i) * 0.1 + slamK * 0.25);
  });
  if (u.core) {
    const s = 1 + Math.sin(elapsed * 4) * 0.08 + bossFlash * 0.25;
    u.core.scale.setScalar(s); u.core.rotation.y += dt * 1.4;
  }
  bossFlash = Math.max(0, bossFlash - dt * 7);
  // 受击闪白 + 狂暴火光（共享材质只调一次）
  if (enraged && Math.random() < dt * 26)
    burst(boss.position.x + (Math.random() - 0.5) * 4, 3 + Math.random() * 6, bossZ + 1, 2, 0xff6a00, 1, 3.4, 0.8, 0.9, 3);
  // 脚步震屏（逼近时）
  const prox = THREE.MathUtils.clamp((bossZ + 14) / 22, 0, 1);
  if (Math.sin(walkPhase) > 0.985 && bossZ > -10) shake = Math.max(shake, 0.12 + prox * 0.3);
}

function doSlam() {
  const sx = boss.position.x, sz = bossZ + 5.2;
  burst(sx, 0.6, sz, 90, 0xd6b48a, 6, 5.5, 0.9, 0.95);
  burst(sx, 0.6, sz, 40, 0xff8a2a, 4.5, 6, 0.7, 0.8);
  const crack = crackDecal(4.2); crack.position.set(sx, 0.03, sz); levelGroup.add(crack);
  let crushed = 0;
  for (const m of blues) {
    const dx = m.x - sx, dz = m.z - sz;
    if (dx * dx + dz * dz < 17) { m.dead = true; crushed++; }
  }
  if (crushed > 0) floatText(sx, 3.2, sz, `💥 碾碎 ${crushed}`, '#fca5a5', 28);
  audio.thud(); audio.explosion();
  shake = Math.max(shake, 0.95); hitStop = Math.max(hitStop, 0.07);
  if (navigator.vibrate) navigator.vibrate(70);
}

// ================= 胜负 =================
function winLevel() {
  if (state !== 'playing') return;
  state = 'won';
  audio.explosion(); audio.win();
  burst(boss.position.x, 6, bossZ + 1, 220, 0xfbbf24, 8, 9, 1.5, 0.9);
  burst(boss.position.x, 6, bossZ + 1, 160, 0x38bdf8, 7, 10, 1.6, 0.8);
  burst(boss.position.x, 6, bossZ + 1, 120, 0xf472b6, 6, 11, 1.7, 0.75);
  shake = Math.max(shake, 1.0);
  const stars = elapsed < 95 ? 3 : elapsed < 150 ? 2 : 1;
  progress.stars[levelIdx] = Math.max(progress.stars[levelIdx] || 0, stars);
  progress.unlocked = Math.max(progress.unlocked, Math.min(LEVELS.length, levelIdx + 2));
  saveProgress();
  setTimeout(() => showResult(true, stars), 1400);
}
function loseLevel(reason) {
  if (state !== 'playing') return;
  state = 'lost'; audio.lose(); audio.roar();
  shake = Math.max(shake, 1.0);
  setTimeout(() => showResult(false, 0, reason), 1100);
}
function showResult(won, stars, reason = '') {
  $('result-title').textContent = won ? '🎉 胜利！人潮淹没 Boss' : '💀 防线崩溃';
  $('result-stars').textContent = won ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : '☆☆☆';
  $('result-stats').innerHTML = won
    ? `用时 ${elapsed.toFixed(0)} 秒 · 峰值人潮 ${peakBlue} · 累计出兵 ${spawned}<br>击杀 ${kills} · 炮台剩余耐久 ${cannonHp}`
    : `${reason}<br>坚持 ${elapsed.toFixed(0)} 秒 · Boss 剩余血量 ${Math.ceil(bossHp)}<br>小贴士：先走 +1 列叠兵，再切 ×3/×4 爆发，最后冲 ×100`;
  $('next-btn').style.display = won && levelIdx < LEVELS.length - 1 ? '' : 'none';
  $('result').classList.remove('hidden');
  buildMenu();
}

// ================= Bot（自动化试玩） =================
let botPhase = 0;
function botDrive() {
  // 策略：+1 列叠兵 → ×3/×4 爆发 → 打桶 → 循环；Boss 逼近时全军压中路
  const cycle = elapsed % 26;
  let target;
  if (bossZ > -2) target = 0;
  else if (cycle < 8) target = -4.6;
  else if (cycle < 16) target = 0;
  else if (barrels.some(b => b.alive) && elapsed > 14) target = barrels.find(b => b.alive).x;
  else target = Math.sin(elapsed * 0.9) * 4.4;
  cannonTargetX += (target - cannonTargetX) * 0.06;
}

// ================= 渲染同步 =================
const dummy = new THREE.Object3D();
function syncCrowd(mesh, arr, facing) {
  const n = Math.min(arr.length, mesh.instanceMatrix.count);
  for (let i = 0; i < n; i++) {
    const m = arr[i];
    const run = elapsed * 11 + m.phase * 7;
    const bob = Math.abs(Math.sin(run)) * 0.16;
    dummy.position.set(m.x, bob, m.z);
    dummy.rotation.set(0.22 + Math.sin(run) * 0.08, facing + THREE.MathUtils.clamp(m.vx * 0.14, -0.5, 0.5), Math.sin(run) * 0.13);
    const sq = 1 + Math.sin(run * 2) * 0.05;
    dummy.scale.set(m.scale / sq, m.scale * sq, m.scale / sq);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.count = n;
  mesh.instanceMatrix.needsUpdate = true;
}
function syncSea() {
  for (let i = 0; i < SEA_N; i += 3) { // 每帧更新 1/3，波浪感
    const s = seaData[(i + ((elapsed * 60) | 0) % 3) % SEA_N];
    const idx = (i + ((elapsed * 60) | 0) % 3) % SEA_N;
    dummy.position.set(s.x, Math.abs(Math.sin(elapsed * 6 + s.phase * 5)) * 0.14, s.z);
    dummy.rotation.set(0.18, Math.PI + Math.sin(s.phase) * 0.4, Math.sin(elapsed * 6 + s.phase * 5) * 0.1);
    dummy.scale.setScalar(0.95);
    dummy.updateMatrix();
    seaMesh.setMatrixAt(idx, dummy.matrix);
  }
  seaMesh.instanceMatrix.needsUpdate = true;
}

// ================= 主循环 =================
function animate() {
  requestAnimationFrame(animate);
  let dt = Math.min(clock.getDelta(), 0.05) * TIME_SCALE;
  // fps 与自动降质
  const realDt = Math.min(clock.elapsedTime - (animate._last || clock.elapsedTime), 0.25); animate._last = clock.elapsedTime;
  fpsAcc += realDt; fpsN++; fpsTimer += realDt;
  if (fpsTimer >= 1) {
    const fps = fpsN / fpsAcc;
    $('fps').textContent = `${fps.toFixed(0)} FPS · 蓝 ${blues.length} 红 ${reds.length}`;
    if (!SIM && fps < 42 && state === 'playing') { lowFpsTime += fpsTimer; if (lowFpsTime > 3) degrade(); }
    else lowFpsTime = 0;
    fpsAcc = 0; fpsN = 0; fpsTimer = 0;
  }
  if (hitStop > 0) { hitStop -= dt; dt *= 0.12; }
  if (SIM && state === 'playing') {
    for (let i = 0; i < TIME_SCALE * 2; i++) step(1 / 30);
    if (state !== 'playing') { /* settled */ }
  } else if (state === 'playing') {
    const steps = TIME_SCALE > 1 ? 2 : 1;
    for (let i = 0; i < steps; i++) step(dt / steps);
  } else if (state === 'won' && boss) {
    boss.rotation.x = Math.min(Math.PI / 2.4, boss.rotation.x + dt * 1.1);
    boss.position.y = Math.max(-2.5, boss.position.y - dt * 1.4);
    if (Math.random() < dt * 20) burst((Math.random() - 0.5) * 12, 7 + Math.random() * 4, -6 + (Math.random() - 0.5) * 10, 8,
      [0xfbbf24, 0x38bdf8, 0xf472b6, 0x4ade80][(Math.random() * 4) | 0], 2.5, 1.5, 1.4, 0.7, -3.5);
  } else if (state === 'menu') {
    // 菜单背景：慢速环绕竞技场
    const t = performance.now() / 1000;
    camera.position.set(Math.sin(t * 0.12) * 7, 24 + Math.sin(t * 0.2) * 2.5, 26);
    camera.lookAt(0, 1, -7);
  }
  if (state !== 'menu') {
    shake = Math.max(0, shake - dt * 2.4);
    const sh = shake * shake;
    camera.position.set(
      CAM_BASE.x + (Math.random() - 0.5) * sh * 1.6,
      CAM_BASE.y + (Math.random() - 0.5) * sh * 1.2,
      CAM_BASE.z + (Math.random() - 0.5) * sh * 1.2);
    camera.lookAt(CAM_LOOK.x, CAM_LOOK.y, CAM_LOOK.z + (boss ? THREE.MathUtils.clamp((bossZ + 19) * 0.06, 0, 1.4) : 0));
  }
  if (SIM) return;
  syncCrowd(blueMesh, blues, Math.PI);
  syncCrowd(redMesh, reds, 0);
  syncSea();
  updateParticles(dt);
  renderer.render(scene, camera);
}
function degrade() {
  if (quality >= 2) return;
  quality++; lowFpsTime = 0;
  if (quality === 1) { renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); sun.shadow.mapSize.set(1024, 1024); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  if (quality === 2) { renderer.setPixelRatio(1); renderer.shadowMap.enabled = false; blueMesh.castShadow = false; redMesh.castShadow = false; seaMesh.castShadow = false; }
  console.log('[mob-surge] auto quality ->', quality);
}

// ================= 菜单 / UI =================
function buildMenu() {
  const wrap = $('level-cards'); wrap.innerHTML = '';
  LEVELS.forEach((lv, i) => {
    const locked = i + 1 > progress.unlocked && !AUTO;
    const card = document.createElement('div');
    card.className = 'level-card' + (locked ? ' locked' : '');
    const stars = progress.stars[i] || 0;
    card.innerHTML = `<div class="emoji">${lv.emoji}</div><div class="name">第 ${i + 1} 关 · ${lv.name}</div>
      <div class="desc">${lv.desc}</div><div class="stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>`;
    card.onclick = () => { cannonHp = 30; startLevel(i); };
    wrap.appendChild(card);
  });
}
function togglePause() {
  if (state === 'playing') { state = 'paused'; $('pause').classList.remove('hidden'); }
  else if (state === 'paused') { state = 'playing'; $('pause').classList.add('hidden'); clock.getDelta(); }
}
$('pause-btn').onclick = togglePause;
$('resume-btn').onclick = togglePause;
$('quit-btn').onclick = () => location.reload();
$('menu-btn').onclick = () => location.reload();
$('retry-btn').onclick = () => { cannonHp = 30; startLevel(levelIdx); };
$('next-btn').onclick = () => { cannonHp = 30; startLevel(Math.min(LEVELS.length - 1, levelIdx + 1)); };
$('mute-btn').onclick = e => { e.target.textContent = audio.toggleMute() ? '🔇' : '🔊'; };
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state === 'playing') togglePause();
});

// 菜单背景场景（第 2 关竞技场 + 巨人远景）
{
  level = LEVELS[1];
  envGroup = buildEnvironment(scene, level.theme);
  levelGroup = new THREE.Group(); scene.add(levelGroup);
  gates = level.gates.map((def, i) => { const mesh = buildGate(def); levelGroup.add(mesh); return { ...def, id: i, mesh, width: def.width || 3.4, pulse: 0 }; });
  barrels = level.barrels.map(def => { const mesh = buildBarrel(def); levelGroup.add(mesh); return { ...def, maxHp: def.hp, mesh, alive: true, flash: 0 }; });
  cannon = buildCannon(); cannon.position.set(0, 0, CANNON_Z); levelGroup.add(cannon);
  boss = buildBruteBoss(1); boss.position.set(0, 0, -16); levelGroup.add(boss);
  for (let i = 0; i < 420; i++) spawnBlue((Math.random() - 0.5) * 11, 8 - Math.random() * 17);
  for (let i = 0; i < 300; i++) spawnRed((Math.random() - 0.5) * 11, -4 - Math.random() * 8);
}
buildMenu();
$('loading').style.display = 'none';
if (AUTO || params.get('level')) {
  cannonHp = 30;
  startLevel(Math.min(LEVELS.length - 1, Math.max(0, parseInt(params.get('level') || '2') - 1)));
} else {
  $('menu').style.display = '';
}
animate();

// 测试钩子
window.__game = {
  get state() { return state; },
  snapshot: () => ({
    state, level: levelIdx + 1, elapsed: +elapsed.toFixed(1),
    blue: blues.length, red: reds.length, peakBlue, spawned, kills,
    bossHp: Math.ceil(bossHp), bossMaxHp, bossZ: +bossZ.toFixed(2), cannonX: +cannonX.toFixed(2), cannonHp,
    barrels: barrels.map(b => ({ hp: b.hp, alive: b.alive })), overflowPower, quality,
  }),
  startLevel: i => { cannonHp = 30; startLevel(i); },
  setCannonTarget: x => { cannonTargetX = x; },
};
