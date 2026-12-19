import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const M = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05, ...opts });

export function textTexture(text, { w = 512, h = 256, bg = '#7c3aed', fg = '#ffffff', font = 150 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, bg); grad.addColorStop(1, shade(bg, -35));
  g.fillStyle = grad; roundRect(g, 6, 6, w - 12, h - 12, 36); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 10; roundRect(g, 12, 12, w - 24, h - 24, 30); g.stroke();
  g.font = `900 ${font}px "Arial Black", Arial, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = font / 7; g.strokeStyle = 'rgba(20,10,40,.9)';
  g.strokeText(text, w / 2, h / 2 + 4); g.fillStyle = fg; g.fillText(text, w / 2, h / 2 + 4);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt)), g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt)), b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

// ---------- Q版小兵：合并几何 + 顶点色，实例颜色染色 ----------
function part(geo, color, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  geo.scale(sx, sy, sz); geo.rotateX(rx); geo.rotateY(ry); geo.rotateZ(rz); geo.translate(x, y, z);
  const col = new THREE.Color(color), n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}
export function mobGeometry() {
  const W = 0xffffff, D = 0x2a2a3a, L = 0xdfe8ff;
  const parts = [
    part(new THREE.SphereGeometry(0.30, 9, 7), W, 0, 0.42, 0, 0, 0, 0, 1, 1.12, 0.92),          // 身体
    part(new THREE.SphereGeometry(0.24, 9, 7), W, 0, 0.86, 0),                                   // 头
    part(new THREE.SphereGeometry(0.20, 8, 6), L, 0, 0.40, 0.16, 0, 0, 0, 0.8, 0.95, 0.55),       // 肚皮
    part(new THREE.CapsuleGeometry(0.085, 0.26, 2, 5), W, -0.36, 0.52, 0, 0, 0, 0.7),              // 左臂
    part(new THREE.CapsuleGeometry(0.085, 0.26, 2, 5), W, 0.36, 0.52, 0, 0, 0, -0.7),              // 右臂
    part(new THREE.CapsuleGeometry(0.10, 0.20, 2, 5), W, -0.16, 0.14, 0.02, 0.5),                  // 左腿
    part(new THREE.CapsuleGeometry(0.10, 0.20, 2, 5), W, 0.16, 0.14, -0.02, -0.5),                 // 右腿
    part(new THREE.SphereGeometry(0.045, 8, 6), D, -0.09, 0.92, 0.21),                             // 眼
    part(new THREE.SphereGeometry(0.045, 8, 6), D, 0.09, 0.92, 0.21),
    part(new THREE.ConeGeometry(0.09, 0.22, 8), W, 0, 1.14, 0, -0.25),                             // 头顶小揪
  ];
  return mergeGeometries(parts);
}

// ---------- 环境：沙漠、山体、天空、赛道 ----------
export function buildEnvironment(scene, theme) {
  const g = new THREE.Group();
  scene.fog = new THREE.Fog(theme.fog, 55, 130);
  // 天空渐变穹顶
  const sky = new THREE.Mesh(new THREE.SphereGeometry(220, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(theme.skyTop) }, mid: { value: new THREE.Color(theme.skyMid) }, bot: { value: new THREE.Color(theme.skyBot) } },
    vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP;
      void main(){ float h = normalize(vP).y; vec3 c = h > 0.12 ? mix(mid, top, smoothstep(0.12, 0.65, h)) : mix(bot, mid, smoothstep(-0.08, 0.12, h));
      gl_FragColor = vec4(c, 1.0); }`,
  }));
  g.add(sky);
  // 沙漠大地
  const sand = new THREE.Mesh(new THREE.CircleGeometry(160, 40), M(theme.sand, { roughness: 1 }));
  sand.rotation.x = -Math.PI / 2; sand.position.y = -0.55; sand.receiveShadow = true; g.add(sand);
  // 山体环
  const rockMat = M(theme.rock, { flatShading: true, roughness: 1 });
  const rockMat2 = M(theme.rock2, { flatShading: true, roughness: 1 });
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + rnd() * 0.2;
    const dist = 72 + rnd() * 46, hgt = 10 + rnd() * 15, rad = 12 + rnd() * 14;
    if (Math.sin(a) > 0.82) continue; // 相机后方留空
    const geo = new THREE.ConeGeometry(rad, hgt, 7, 3);
    const pos = geo.attributes.position;
    for (let j = 0; j < pos.count; j++) {
      pos.setX(j, pos.getX(j) * (0.82 + rnd() * 0.36));
      pos.setZ(j, pos.getZ(j) * (0.82 + rnd() * 0.36));
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, i % 2 ? rockMat : rockMat2);
    m.position.set(Math.cos(a) * dist, hgt / 2 - 1.5, Math.sin(a) * dist - 14);
    m.rotation.y = rnd() * Math.PI;
    g.add(m);
  }
  // 云朵
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.92, emissive: 0x8899bb, emissiveIntensity: 0.25 });
  for (let i = 0; i < 9; i++) {
    const cloud = new THREE.Group();
    const n = 3 + (rnd() * 3 | 0);
    for (let j = 0; j < n; j++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(2 + rnd() * 2.6, 10, 8), cloudMat);
      s.position.set(j * 2.6 - n, rnd() * 0.8, rnd() * 1.6); s.scale.y = 0.55; cloud.add(s);
    }
    cloud.position.set(-55 + rnd() * 110, 24 + rnd() * 12, -75 + rnd() * 45);
    g.add(cloud);
  }
  // 竞技场赛道
  const trackTex = trackTexture(theme);
  const track = new THREE.Mesh(new THREE.BoxGeometry(15.6, 1, 44),
    [M(theme.wall), M(theme.wall), new THREE.MeshStandardMaterial({ map: trackTex, roughness: 0.85 }), M(theme.wall), M(theme.wall), M(theme.wall)]);
  track.position.set(0, -0.5, -4); track.receiveShadow = true; g.add(track);
  // 两侧护栏柱
  const postGeo = new THREE.BoxGeometry(0.22, 1.0, 0.22);
  const posts = new THREE.InstancedMesh(postGeo, M(0x6b4a2f, { roughness: 0.9 }), 64);
  const railGeo = new THREE.BoxGeometry(0.12, 0.14, 43);
  const dummy = new THREE.Object3D(); let pi = 0;
  for (const sx of [-7.9, 7.9]) {
    for (let i = 0; i < 32; i++) {
      dummy.position.set(sx, 0.5, 16.5 - i * 1.35); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
      posts.setMatrixAt(pi++, dummy.matrix);
    }
    for (const ry of [0.95, 0.5]) {
      const rail = new THREE.Mesh(railGeo, M(0x8a6238, { roughness: 0.9 }));
      rail.position.set(sx, ry, -4); g.add(rail);
    }
  }
  posts.castShadow = true; g.add(posts);
  // 仙人掌与岩石点缀
  for (let i = 0; i < 14; i++) {
    const sx = (i % 2 ? 1 : -1) * (11 + rnd() * 14), sz = 12 - rnd() * 48;
    if (i % 3 === 2) {
      const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.6 + rnd()), rockMat2);
      r.position.set(sx, 0, sz); r.castShadow = true; g.add(r);
    } else g.add(cactus(sx, sz, 0.8 + rnd() * 0.7));
  }
  scene.add(g);
  return g;
}
function cactus(x, z, s) {
  const grp = new THREE.Group(); const mat = M(0x2e8b57, { roughness: 0.8 });
  const trunk = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.6, 4, 10), mat);
  trunk.position.y = 1.1; trunk.castShadow = true; grp.add(trunk);
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.7, 4, 8), mat);
    arm.position.set(side * 0.55, 1.25, 0); arm.rotation.z = side * 0.5; arm.castShadow = true; grp.add(arm);
  }
  grp.position.set(x, -0.4, z); grp.scale.setScalar(s);
  return grp;
}
function trackTexture(theme) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = theme.track; g.fillRect(0, 0, 512, 1024);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(${Math.random() > 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.05})`;
    g.fillRect(Math.random() * 512, Math.random() * 1024, 3, 3);
  }
  g.fillStyle = 'rgba(255,255,255,.75)';
  for (const x of [128, 256, 384]) for (let y = 0; y < 1024; y += 64) g.fillRect(x - 3, y, 6, 36);
  g.fillStyle = 'rgba(255,210,60,.9)'; g.fillRect(0, 0, 10, 1024); g.fillRect(502, 0, 10, 1024);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// ---------- 倍增门 ----------
export function buildGate(def) {
  const grp = new THREE.Group();
  const colors = { add: '#2196f3', mul: '#9333ea', big: '#f59e0b', gold: '#eab308' };
  const label = def.kind === 'add' ? `+${def.value}` : `×${def.value}`;
  const w = def.width || 3.4, h = def.kind === 'big' ? 2.6 : 1.9;
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: textTexture(label, { bg: colors[def.kind], font: label.length > 3 ? 120 : 160 }), transparent: true, opacity: 0.94, side: THREE.DoubleSide }));
  panel.position.y = h / 2 + 0.15; grp.add(panel);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.7, h + 0.7),
    new THREE.MeshBasicMaterial({ color: colors[def.kind], transparent: true, opacity: 0.22, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.position.set(0, h / 2 + 0.15, -0.06); grp.add(glow);
  const postMat = M(0x334155, { metalness: 0.4, roughness: 0.4 });
  for (const sx of [-w / 2, w / 2]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, h + 0.5, 10), postMat);
    post.position.set(sx, (h + 0.5) / 2, 0); post.castShadow = true; grp.add(post);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10),
      new THREE.MeshStandardMaterial({ color: colors[def.kind], emissive: colors[def.kind], emissiveIntensity: 1.6 }));
    orb.position.set(sx, h + 0.62, 0); grp.add(orb);
  }
  grp.position.set(def.x, 0, def.z);
  grp.userData = { panel, glow, def, pulse: 0 };
  return grp;
}

// ---------- 火焰桶 ----------
export function buildBarrel(def) {
  const grp = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 2.5, 20),
    M(0xb91c1c, { roughness: 0.45, metalness: 0.25 }));
  body.rotation.z = Math.PI / 2; body.position.y = 1.15; body.castShadow = true; grp.add(body);
  for (const dx of [-0.85, 0, 0.85]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.17, 0.09, 8, 24), M(0x450a0a, { metalness: 0.5, roughness: 0.4 }));
    band.rotation.y = Math.PI / 2; band.position.set(dx, 1.15, 0); grp.add(band);
  }
  const flameTex = textTexture('🔥', { w: 256, h: 256, bg: '#7f1d1d', font: 150 });
  const face = new THREE.Mesh(new THREE.CircleGeometry(1.02, 24), new THREE.MeshBasicMaterial({ map: flameTex, transparent: true }));
  face.position.set(0, 1.15, 1.16); grp.add(face);
  grp.position.set(def.x, 0, def.z);
  return grp;
}

// ---------- 炮台 ----------
export function buildCannon() {
  const grp = new THREE.Group();
  // 符文圆台
  const ringTexC = document.createElement('canvas'); ringTexC.width = ringTexC.height = 256;
  const rg = ringTexC.getContext('2d');
  rg.fillStyle = '#1e293b'; rg.beginPath(); rg.arc(128, 128, 126, 0, 7); rg.fill();
  rg.strokeStyle = '#fbbf24'; rg.lineWidth = 7; rg.beginPath(); rg.arc(128, 128, 112, 0, 7); rg.stroke();
  rg.strokeStyle = 'rgba(251,191,36,.55)'; rg.lineWidth = 3; rg.beginPath(); rg.arc(128, 128, 88, 0, 7); rg.stroke();
  rg.fillStyle = '#fde68a'; rg.font = '700 26px serif'; rg.textAlign = 'center';
  const runes = '✦✧⬟⬢✦✧⬟⬢✦✧⬟⬢';
  for (let i = 0; i < runes.length; i++) {
    const a = (i / runes.length) * Math.PI * 2;
    rg.save(); rg.translate(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100); rg.rotate(a + Math.PI / 2);
    rg.fillText(runes[i], 0, 9); rg.restore();
  }
  const ringTex = new THREE.CanvasTexture(ringTexC); ringTex.colorSpace = THREE.SRGBColorSpace;
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.95, 0.28, 36),
    [M(0x334155), new THREE.MeshStandardMaterial({ map: ringTex, emissive: 0x92600a, emissiveIntensity: 0.35, emissiveMap: ringTex }), M(0x1e293b)]);
  pad.position.y = 0.14; pad.receiveShadow = true; grp.add(pad);
  const tank = new THREE.Group(); tank.position.y = 0.28; grp.add(tank);
  const hull = new THREE.Mesh(new THREE.SphereGeometry(1.05, 20, 14), M(0x2563eb, { roughness: 0.35, metalness: 0.15 }));
  hull.scale.set(1.18, 0.72, 1.15); hull.position.y = 0.62; hull.castShadow = true; tank.add(hull);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.62, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.55, roughness: 0.1, metalness: 0.3 }));
  dome.position.set(0, 1.05, 0.25); tank.add(dome);
  const driver = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 12), M(0x38bdf8));
  driver.position.set(0, 1.12, 0.25); tank.add(driver);
  for (const ex of [-0.15, 0.15]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), M(0x111827));
    eye.position.set(ex, 1.2, -0.08); tank.add(eye);
  }
  const barrel = new THREE.Group(); barrel.position.set(0, 0.95, -0.7); tank.add(barrel);
  for (const bx of [-0.42, 0.42]) {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.36, 1.7, 14), M(0x1d4ed8, { metalness: 0.35, roughness: 0.3 }));
    tube.rotation.x = Math.PI / 2 - 0.1; tube.position.set(bx, 0.08, -0.65); tube.castShadow = true; barrel.add(tube);
    const muzzle = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.09, 10, 18),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.7, metalness: 0.6, roughness: 0.3 }));
    muzzle.position.set(bx, 0.17, -1.48); barrel.add(muzzle);
  }
  const crest = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.55, 8),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.8 }));
  crest.position.set(0, 1.62, 0.3); tank.add(crest);
  for (const sx of [-1.02, 1.02]) for (const sz of [-0.62, 0.62]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 16), M(0x1f2937, { roughness: 0.8 }));
    wheel.rotation.z = Math.PI / 2; wheel.position.set(sx, 0.42, sz); wheel.castShadow = true; tank.add(wheel);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.34, 12), M(0xfbbf24, { metalness: 0.5 }));
    hub.rotation.z = Math.PI / 2; hub.position.copy(wheel.position); tank.add(hub);
  }
  grp.userData = { tank, barrel, pad };
  return grp;
}

// ---------- Boss：骷髅王 ----------
export function buildSkeletonBoss(scale = 1) {
  const root = new THREE.Group();
  const bone = M(0xf5e9d5, { roughness: 0.65 });
  const bonePink = M(0xf3c6b8, { roughness: 0.7 });
  const dark = M(0x1a0f0f, { roughness: 1 });
  const hips = new THREE.Group(); hips.position.y = 5.2; root.add(hips);
  // 肋骨笼
  const torso = new THREE.Group(); torso.position.y = 1.2; hips.add(torso);
  for (let i = 0; i < 6; i++) {
    const r = 3.0 - Math.abs(i - 2.2) * 0.4;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(r, 0.21, 8, 28, Math.PI * 1.72), i % 2 ? bone : bonePink);
    rib.rotation.x = Math.PI / 2; rib.rotation.z = Math.PI * 0.64;
    rib.position.y = 2.9 - i * 0.72; rib.scale.set(1.12, 0.85, 1); rib.castShadow = true; torso.add(rib);
  }
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 4.6, 10), bone);
  spine.position.set(0, 1.1, -1.55); spine.castShadow = true; torso.add(spine);
  const sternum = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 3.2, 4, 10), bonePink);
  sternum.position.set(0, 1.2, 1.95); torso.add(sternum);
  // 肋骨内金色核心（+99 宝藏感）
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.55, 1),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309, emissiveIntensity: 1.1, roughness: 0.3, flatShading: true }));
  core.position.set(0, 1.2, 0.2); torso.add(core);
  // 头
  const head = new THREE.Group(); head.position.set(0, 4.6, 0.35); torso.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(1.55, 22, 18), bone);
  skull.scale.set(0.92, 1.08, 1.02); skull.castShadow = true; head.add(skull);
  const jaw = new THREE.Group(); jaw.position.set(0, -0.85, 0.25); head.add(jaw);
  const jawMesh = new THREE.Mesh(new THREE.SphereGeometry(1.05, 16, 12), bonePink);
  jawMesh.scale.set(0.85, 0.5, 1.0); jawMesh.position.set(0, -0.35, 0.15); jaw.add(jawMesh);
  for (let i = 0; i < 7; i++) {
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.42, 6), M(0xfff7e0));
    tooth.position.set(-0.72 + i * 0.24, -0.92, 1.28); tooth.rotation.x = Math.PI; head.add(tooth);
    const tooth2 = tooth.clone(); tooth2.rotation.x = 0; tooth2.position.set(-0.72 + i * 0.24, 0.02, 1.05); jaw.add(tooth2);
  }
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xff2200, emissive: 0xff3300, emissiveIntensity: 3 });
  for (const sx of [-0.55, 0.55]) {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), dark);
    socket.position.set(sx, 0.18, 1.28); socket.scale.z = 0.5; head.add(socket);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), eyeMat);
    pupil.position.set(sx, 0.18, 1.5); head.add(pupil);
  }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.5, 3), dark);
  nose.position.set(0, -0.35, 1.5); nose.rotation.x = Math.PI; head.add(nose);
  // 王冠
  const crown = new THREE.Group(); crown.position.set(0, 1.55, 0); crown.rotation.z = 0.12; head.add(crown);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.08, 0.5, 14, 1, true),
    M(0xfbbf24, { metalness: 0.85, roughness: 0.25, side: THREE.DoubleSide }));
  crown.add(band);
  for (let i = 0; i < 6; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.65, 6), M(0xf59e0b, { metalness: 0.85, roughness: 0.25 }));
    const a = (i / 6) * Math.PI * 2;
    spike.position.set(Math.cos(a) * 1.02, 0.55, Math.sin(a) * 1.02); crown.add(spike);
  }
  // 手臂（长骨）
  const arms = [];
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group(); shoulder.position.set(side * 2.45, 3.1, 0); torso.add(shoulder);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 2.6, 4, 10), bone);
    upper.position.y = -1.55; upper.castShadow = true; shoulder.add(upper);
    const elbow = new THREE.Group(); elbow.position.y = -3.1; shoulder.add(elbow);
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.33, 2.4, 4, 10), bonePink);
    fore.position.y = -1.4; fore.castShadow = true; elbow.add(fore);
    const hand = new THREE.Group(); hand.position.y = -2.9; elbow.add(hand);
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), bone);
    palm.scale.set(1, 0.55, 1.15); hand.add(palm);
    for (let f = 0; f < 4; f++) {
      const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.85, 3, 8), bone);
      finger.position.set(-0.36 + f * 0.24, -0.25, 0.55); finger.rotation.x = 0.7; hand.add(finger);
    }
    shoulder.rotation.z = side * 0.55;
    arms.push({ shoulder, elbow, hand, side });
  }
  // 腿
  const legs = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(side * 1.15, 0.1, 0); hips.add(hip);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 2.2, 4, 10), bone);
    thigh.position.y = -1.4; thigh.castShadow = true; hip.add(thigh);
    const knee = new THREE.Group(); knee.position.y = -2.8; hip.add(knee);
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 2.0, 4, 10), bonePink);
    shin.position.y = -1.25; shin.castShadow = true; knee.add(shin);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.35, 1.7), bone);
    foot.position.set(0, -2.55, 0.45); knee.add(foot);
    legs.push({ hip, knee, side });
  }
  const pelvis = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.42, 8, 20), bone);
  pelvis.rotation.x = Math.PI / 2; pelvis.scale.set(1, 0.8, 1); hips.add(pelvis);
  root.scale.setScalar(scale);
  root.userData = { hips, torso, head, jaw, arms, legs, core, kind: 'skeleton' };
  return root;
}

// ---------- Boss：黄色巨人 ----------
export function buildBruteBoss(scale = 1) {
  const root = new THREE.Group();
  const skin = M(0xfbbf24, { roughness: 0.5 });
  const skin2 = M(0xf59e0b, { roughness: 0.55 });
  const red = M(0xdc2626, { roughness: 0.5 });
  const hips = new THREE.Group(); hips.position.y = 4.4; root.add(hips);
  const torso = new THREE.Group(); torso.position.y = 0.6; hips.add(torso);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(2.35, 24, 18), skin);
  belly.scale.set(1.05, 1.1, 0.95); belly.position.y = 1.9; belly.castShadow = true; torso.add(belly);
  const chest = new THREE.Mesh(new THREE.SphereGeometry(1.9, 20, 14), skin2);
  chest.scale.set(1.25, 0.75, 0.9); chest.position.y = 3.6; chest.castShadow = true; torso.add(chest);
  const star = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.18, 5), red);
  star.rotation.x = Math.PI / 2; star.position.set(0, 2.6, 2.18); torso.add(star);
  const shorts = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.3, 1.5, 18), red);
  shorts.position.y = 0.15; torso.add(shorts);
  const head = new THREE.Group(); head.position.set(0, 5.1, 0.3); torso.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(1.25, 22, 18), skin);
  skull.scale.set(0.95, 1.0, 0.98); skull.castShadow = true; head.add(skull);
  const jaw = new THREE.Group(); jaw.position.set(0, -0.7, 0.2); head.add(jaw);
  const jawMesh = new THREE.Mesh(new THREE.SphereGeometry(0.85, 16, 12), skin2);
  jawMesh.scale.set(0.9, 0.55, 0.95); jawMesh.position.set(0, -0.3, 0.15); jaw.add(jawMesh);
  for (let i = 0; i < 5; i++) {
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.4, 6), M(0xffffff));
    tooth.position.set(-0.48 + i * 0.24, 0.05, 0.78); jaw.add(tooth);
  }
  for (const sx of [-0.45, 0.45]) {
    const eyeW = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), M(0xffffff));
    eyeW.position.set(sx, 0.3, 1.05); eyeW.scale.z = 0.55; head.add(eyeW);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0xdc2626, emissiveIntensity: 1.4 }));
    pupil.position.set(sx, 0.3, 1.28); head.add(pupil);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.16), M(0x92400e));
    brow.position.set(sx, 0.72, 1.12); brow.rotation.z = sx > 0 ? 0.45 : -0.45; head.add(brow);
  }
  for (let i = 0; i < 5; i++) { // 红色莫西干
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.0 - Math.abs(i - 2) * 0.16, 7), red);
    spike.position.set(0, 1.35, -0.7 + i * 0.36); spike.rotation.x = -0.25 + i * 0.1; head.add(spike);
  }
  const arms = [];
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group(); shoulder.position.set(side * 2.5, 3.7, 0); torso.add(shoulder);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.78, 1.9, 5, 12), skin);
    upper.position.y = -1.35; upper.castShadow = true; shoulder.add(upper);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.2, 8, 18), red);
    band.rotation.x = Math.PI / 2; band.position.y = -2.1; shoulder.add(band);
    const elbow = new THREE.Group(); elbow.position.y = -2.7; shoulder.add(elbow);
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.68, 1.6, 5, 12), skin2);
    fore.position.y = -1.15; fore.castShadow = true; elbow.add(fore);
    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 12), skin);
    fist.scale.set(1, 0.9, 1.1); fist.position.y = -2.55; fist.castShadow = true; elbow.add(fist);
    shoulder.rotation.z = side * 0.38;
    arms.push({ shoulder, elbow, hand: fist, side });
  }
  const legs = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(side * 1.15, -0.4, 0); hips.add(hip);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.72, 1.5, 5, 12), skin);
    thigh.position.y = -1.1; thigh.castShadow = true; hip.add(thigh);
    const knee = new THREE.Group(); knee.position.y = -2.2; hip.add(knee);
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.58, 1.3, 5, 12), skin2);
    shin.position.y = -0.95; shin.castShadow = true; knee.add(shin);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.55, 2.0), red);
    shoe.position.set(0, -1.95, 0.4); knee.add(shoe);
    legs.push({ hip, knee, side });
  }
  root.scale.setScalar(scale);
  root.userData = { hips, torso, head, jaw, arms, legs, core: star, kind: 'brute' };
  return root;
}

// 地面裂纹贴花
export function crackDecal(radius = 3) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.strokeStyle = 'rgba(30,8,4,.92)'; g.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    let x = 128, y = 128; const a = (i / 9) * Math.PI * 2 + Math.random() * 0.4;
    g.lineWidth = 7 - i * 0.4; g.beginPath(); g.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += Math.cos(a + (Math.random() - 0.5) * 0.7) * 24;
      y += Math.sin(a + (Math.random() - 0.5) * 0.7) * 24;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  g.fillStyle = 'rgba(255,90,0,.5)'; g.beginPath(); g.arc(128, 128, 26, 0, 7); g.fill();
  const tex = new THREE.CanvasTexture(c);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  mesh.rotation.x = -Math.PI / 2; mesh.position.y = 0.03; mesh.renderOrder = 2;
  return mesh;
}

// 红海远景小兵：极简几何（头+身），950 实例省顶点
export function seaMobGeometry() {
  const W = 0xffffff;
  return mergeGeometries([
    part(new THREE.SphereGeometry(0.32, 7, 5), W, 0, 0.45, 0, 0, 0, 0, 1, 1.15, 0.92),
    part(new THREE.SphereGeometry(0.25, 7, 5), W, 0, 0.9, 0),
  ]);
}
