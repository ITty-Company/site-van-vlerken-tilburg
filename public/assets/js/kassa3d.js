// «De Kassa» — процедурная антикварная механическая касса (three.js r170), 7 частей: Kast, Toetsen, Vlaggen, Zwengel, Lade, Bel, Marmer.
// STYLE_3D.md: поза = чистая функция прогресса скролла (pose(p)), разлёт с выносками (Vector3.project), камера-тур, сборка, финал «Tring»
// (zwengel оборот → la выезжает → vlaggen 1·1·6 → bel светится). PostFX: UnrealBloom (только яркие флажки/bel) + свой grade (виньетка, зерно, тёплый тон).
// Режимы: 'full' (главная, sticky-секция) и 'idle' (over-ons: поворот от скролла и мыши). Mobile: без composer/теней, DPR ≤ 1.5, меньше клавиш, выноски скрыты.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ss = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const seg = (p, a, b) => clamp((p - a) / (b - a));
const lerp = (a, b, t) => a + (b - a) * t;
function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- canvas-текстуры ----------
function canvasTex(w, h, fn, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function marbleTex(n) {
  return canvasTex(n, n, (x, w, h) => {
    x.fillStyle = '#867f74'; x.fillRect(0, 0, w, h); const r = rng(7);
    for (let k = 0; k < 26; k++) {
      x.strokeStyle = `rgba(${90 + r() * 40},${90 + r() * 40},${95 + r() * 40},${.08 + r() * .22})`; x.lineWidth = .5 + r() * 2.2; x.beginPath();
      let px = r() * w, py = r() * h; x.moveTo(px, py);
      for (let s = 0; s < 40; s++) { px += (r() - .3) * w * .06; py += (r() - .5) * h * .05; x.lineTo(px, py); }
      x.stroke();
    }
  });
}
function woodTex(n) {
  return canvasTex(n, n / 2, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5a3a26'); g.addColorStop(1, '#3b2416'); x.fillStyle = g; x.fillRect(0, 0, w, h); const r = rng(3);
    for (let k = 0; k < 90; k++) { x.strokeStyle = `rgba(30,16,8,${.05 + r() * .15})`; x.lineWidth = .6 + r() * 1.6; x.beginPath(); const y = r() * h; x.moveTo(0, y);
      for (let s = 0; s <= 20; s++) x.lineTo(s / 20 * w, y + Math.sin(s * .6 + k) * (2 + r() * 4)); x.stroke(); }
  });
}
function ornamentTex(n) {   // завитки-орнамент для латуни (bump/roughness), без текста
  return canvasTex(n, n, (x, w, h) => {
    x.fillStyle = '#808080'; x.fillRect(0, 0, w, h); x.strokeStyle = '#d8d8d8'; x.lineCap = 'round';
    const cell = w / 4;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const cx = i * cell + cell / 2, cy = j * cell + cell / 2; x.lineWidth = w / 120;
      for (let s = 0; s < 4; s++) { x.beginPath(); for (let a = 0; a < Math.PI * 3.2; a += .1) { const R = a * cell * .035; const ang = a + s * Math.PI / 2; const px = cx + Math.cos(ang) * R, py = cy + Math.sin(ang) * R; a ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); }
    }
    x.filter = 'blur(3px)'; x.drawImage(x.canvas, 0, 0); x.filter = 'none';
  }, false);
}
function flagTex(d, red) {
  return canvasTex(128, 160, (x, w, h) => {
    x.fillStyle = red ? '#D8432C' : '#F2EDE1'; x.fillRect(0, 0, w, h);
    x.fillStyle = red ? '#fff' : '#1A0F0A'; x.font = '700 128px Saira, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    if (d !== '') x.fillText(d, w / 2, h / 2 + 8);
  });
}

function shopBackdrop(mob) {   // задник: тёплая стена, светлое окно справа в расфокусе, боке ламп
  const t = canvasTex(mob ? 512 : 1024, mob ? 1024 : 512, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3b2619'); g.addColorStop(.55, '#2a1a11'); g.addColorStop(1, '#1a0f0a'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.filter = `blur(${Math.round(w / (mob ? 14 : 30))}px)`;
    const wx = w * .74, wy = h * .08, ww = w * .2, wh = h * .5;   // окно
    const wg = x.createLinearGradient(wx, wy, wx, wy + wh); wg.addColorStop(0, `rgba(170,190,205,${mob ? .12 : .26})`); wg.addColorStop(1, `rgba(120,130,140,${mob ? .03 : .08})`); x.fillStyle = wg; x.fillRect(wx, wy, ww, wh);
    x.fillStyle = 'rgba(40,24,15,.9)'; x.fillRect(wx + ww * .48, wy, ww * .04, wh); x.fillRect(wx, wy + wh * .45, ww, wh * .03);
    x.filter = 'none';
    const r = rng(5);
    for (let i = 0; i < 38; i++) { const bx = r() * w, by = r() * h * .7, br = (6 + r() * 26) * w / 1024; const rg = x.createRadialGradient(bx, by, 0, bx, by, br);
      rg.addColorStop(0, `rgba(255,${190 + r() * 40},${110 + r() * 40},${.05 + r() * .12})`); rg.addColorStop(.7, `rgba(255,200,130,${.03 + r() * .05})`); rg.addColorStop(1, 'rgba(255,200,130,0)'); x.fillStyle = rg; x.beginPath(); x.arc(bx, by, br, 0, 6.3); x.fill(); }
    const lg = x.createRadialGradient(w * .42, 0, 0, w * .42, 0, h * .7); lg.addColorStop(0, 'rgba(255,200,130,.22)'); lg.addColorStop(1, 'rgba(255,200,130,0)'); x.fillStyle = lg; x.fillRect(0, 0, w, h);
  });
  return t;
}

// ---------- модель ----------
function buildKassa(mob) {
  const root = new THREE.Group();
  const ornament = ornamentTex(512); ornament.wrapS = ornament.wrapT = THREE.RepeatWrapping; ornament.repeat.set(5, 5);
  const brass = new THREE.MeshPhysicalMaterial({ color: 0xb38f48, metalness: 1, roughness: .36, roughnessMap: ornament, bumpMap: ornament, bumpScale: .22, clearcoat: .3, clearcoatRoughness: .35 });
  const brassDark = new THREE.MeshPhysicalMaterial({ color: 0x8a6a2a, metalness: 1, roughness: .45 });
  const enamel = new THREE.MeshPhysicalMaterial({ color: 0xb3ab9a, roughness: .55, clearcoat: .25, clearcoatRoughness: .5 });
  const wood = new THREE.MeshStandardMaterial({ map: woodTex(512), roughness: .55 });
  const marble = new THREE.MeshPhysicalMaterial({ map: marbleTex(1024), roughness: .18, clearcoat: .7, clearcoatRoughness: .15 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .05, metalness: 0, transparent: true, opacity: .16, clearcoat: 1 });
  const parts = [];
  const mk = (name, anchor) => { const g = new THREE.Group(); g.name = name; g.userData.anchor = anchor; root.add(g); parts.push(g); return g; };

  // 0 Kast — профиль сбоку (z вперёд, y вверх), выдавлен по ширине
  const kast = mk('Kast', new THREE.Vector3(-.22, .3, -.05));
  const W = .46, prof = new THREE.Shape();
  prof.moveTo(.2, .095); prof.lineTo(.2, .14); prof.lineTo(.0, .3); prof.lineTo(-.005, .335); prof.lineTo(-.2, .335); prof.lineTo(-.2, .095); prof.closePath();
  const body = new THREE.ExtrudeGeometry(prof, { depth: W, bevelEnabled: true, bevelSize: .014, bevelThickness: .012, bevelSegments: 5, curveSegments: 4 });
  body.rotateY(-Math.PI / 2); body.translate(W / 2, 0, 0);   // профиль (x→z) по оси x
  const bm = new THREE.Mesh(body, brass); bm.castShadow = true; kast.add(bm);
  const hous = new THREE.Mesh(new RoundedBoxGeometry(.32, .11, .11, 3, .012), brass); hous.position.set(0, .39, -.105); hous.castShadow = true; kast.add(hous);
  const crest = new THREE.Mesh(new THREE.TorusGeometry(.07, .008, 8, 40, Math.PI), brass); crest.position.set(0, .445, -.105); kast.add(crest);
  for (const sx of [-1, 1]) { const sc = new THREE.Mesh(new THREE.SphereGeometry(.014, 16, 12), brass); sc.position.set(sx * .17, .45, -.105); kast.add(sc); }
  const frame = new THREE.Mesh(new THREE.BoxGeometry(.26, .06, .004), brassDark); frame.position.set(0, .39, -.05); kast.add(frame);

  // 1 Toetsen — ряды круглых клавиш на скосе (InstancedMesh)
  const toets = mk('Toetsen', new THREE.Vector3(.0, .24, .12));
  const rows = mob ? 3 : 4, cols = mob ? 5 : 7, nK = rows * cols;
  const stemG = new THREE.CylinderGeometry(.005, .006, .026, 10), capG = new THREE.LatheGeometry([0, .004, .009, .012, .013].map((y, k) => new THREE.Vector2([.0205, .0205, .019, .013, 0][k], y - .004)), 28), rimG = new THREE.TorusGeometry(.019, .003, 6, 24);
  rimG.rotateX(Math.PI / 2);
  const stems = new THREE.InstancedMesh(stemG, brassDark, nK), caps = new THREE.InstancedMesh(capG, enamel, nK), rims = new THREE.InstancedMesh(rimG, brass, nK);
  const keyBase = []; const slopeN = new THREE.Vector3(0, .2, .16).normalize(); const qK = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), slopeN);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const u = (r + .5) / rows, z = lerp(.18, .02, u), y = lerp(.155, .29, u), x = lerp(-.17, .17, cols === 1 ? .5 : c / (cols - 1));
    keyBase.push({ p: new THREE.Vector3(x, y, z).addScaledVector(slopeN, .018) });
  }
  const tmpM = new THREE.Matrix4(), tmpV = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  function setKeys(press) {
    keyBase.forEach((k, i) => {
      const d = (press && press[i]) || 0; tmpV.copy(k.p).addScaledVector(slopeN, -d * .012);
      tmpM.compose(tmpV, qK, one); caps.setMatrixAt(i, tmpM); rims.setMatrixAt(i, tmpM);
      tmpV.addScaledVector(slopeN, -.014); tmpM.compose(tmpV, qK, one); stems.setMatrixAt(i, tmpM);
    });
    caps.instanceMatrix.needsUpdate = rims.instanceMatrix.needsUpdate = stems.instanceMatrix.needsUpdate = true;
  }
  setKeys(); [stems, caps, rims].forEach(m => { m.castShadow = true; toets.add(m); });
  toets.userData.setKeys = setKeys; toets.userData.n = nK;

  // 2 Vlaggen — 6 флажков за стеклом
  const vlag = mk('Vlaggen', new THREE.Vector3(.1, .42, -.06));
  const flags = [], flagG = new THREE.PlaneGeometry(.034, .044);
  const digits = ['', '', '', '', '', ''];
  for (let i = 0; i < 6; i++) {
    const red = i === 5;
    const m = new THREE.Mesh(flagG, new THREE.MeshStandardMaterial({ map: flagTex('', red), roughness: .6, emissive: red ? 0xd8432c : 0xf2ede1, emissiveIntensity: .02, roughness: .8 }));
    m.position.set(-.1 + i * .04, .385, -.04); vlag.add(m); flags.push(m);
    const stick = new THREE.Mesh(new THREE.BoxGeometry(.004, .05, .003), wood); stick.position.set(m.position.x, .35, -.05); vlag.add(stick); m.userData.stick = stick;
  }
  const glassM = new THREE.Mesh(new THREE.PlaneGeometry(.25, .055), glass); glassM.position.set(0, .39, -.036); vlag.add(glassM);
  vlag.userData.flags = flags;
  vlag.userData.setDigits = (arr) => arr.forEach((d, i) => { if (digits[i] === d) return; digits[i] = d; flags[i].material.map.dispose(); flags[i].material.map = flagTex(d, i === 5); flags[i].material.needsUpdate = true; });

  // 3 Zwengel — боковая ручка
  const zw = mk('Zwengel', new THREE.Vector3(.33, .16, -.02));
  const pivot = new THREE.Group(); pivot.position.set(.245, .21, -.07); zw.add(pivot);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .025, 24), brass); hub.rotation.z = Math.PI / 2; pivot.add(hub);
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(.012, 0, 0), new THREE.Vector3(.03, -.03, .03), new THREE.Vector3(.04, -.09, .06), new THREE.Vector3(.04, -.13, .07)]);
  const arm = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, .008, 8), brass); pivot.add(arm);
  const hpts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; hpts.push(new THREE.Vector2(.011 + Math.sin(t * Math.PI) * .008, t * .07)); }
  const handle = new THREE.Mesh(new THREE.LatheGeometry(hpts, 18), wood); handle.rotation.z = -Math.PI / 2; handle.position.set(.04, -.13, .07); pivot.add(handle);
  [hub, arm, handle].forEach(m => m.castShadow = true);
  zw.userData.pivot = pivot;

  // 4 Lade — денежный ящик с латунными чашами
  const lade = mk('Lade', new THREE.Vector3(.22, .05, .2));
  const drawer = new THREE.Mesh(new RoundedBoxGeometry(.48, .09, .42, 2, .01), wood); drawer.position.set(0, .045, 0); drawer.castShadow = drawer.receiveShadow = true; lade.add(drawer);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(.012, .016, .022, 16), brass); knob.rotation.x = Math.PI / 2; knob.position.set(0, .045, .22); lade.add(knob);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(.12, .03, .003), brass); plate.position.set(0, .045, .211); lade.add(plate);
  const cupPts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; cupPts.push(new THREE.Vector2(Math.sin(t * Math.PI / 2) * .036 + .002, -.02 + t * .02)); }
  const cupG = new THREE.LatheGeometry(cupPts, 20);
  for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(cupG, brass); c.position.set(-.17 + i * .085, .092, .08); lade.add(c); }

  // 5 Bel — колокольчик внутри
  const bel = mk('Bel', new THREE.Vector3(.0, .3, -.1));
  const bpts = [new THREE.Vector2(0, .07), new THREE.Vector2(.012, .068), new THREE.Vector2(.02, .055), new THREE.Vector2(.025, .03), new THREE.Vector2(.034, .008), new THREE.Vector2(.04, 0), new THREE.Vector2(.037, -.004)];
  const bellMat = new THREE.MeshPhysicalMaterial({ color: 0xd8b25a, metalness: 1, roughness: .2, emissive: 0xffc860, emissiveIntensity: 0 });
  const bell = new THREE.Mesh(new THREE.LatheGeometry(bpts, 32), bellMat); bell.position.set(0, .2, -.1); bell.castShadow = true; bel.add(bell);
  const clap = new THREE.Mesh(new THREE.SphereGeometry(.008, 12, 8), brassDark); clap.position.set(0, .198, -.1); bel.add(clap);
  bel.userData.mat = bellMat;

  // 6 Marmer — плита-прилавок
  const marm = mk('Marmer', new THREE.Vector3(.38, .0, .34));
  const slab = new THREE.Mesh(new RoundedBoxGeometry(1.0, .06, .74, 2, .01), marble); slab.position.set(0, -.03, .05); slab.receiveShadow = true; marm.add(slab);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(1.0, .16, .74), wood); edge.position.set(0, -.14, .05); marm.add(edge);

  return { root, parts, kast, toets, vlag, zw, lade, bel, marm };
}

// разлёт: смещение каждой части (задний ряд первым), порядок старта
const EXPL = [
  { o: [0, 0, -.06], r: [0, 0, 0], at: .25 },        // Kast
  { o: [0, .14, .3], r: [-.15, 0, 0], at: .45 },      // Toetsen
  { o: [0, .3, -.02], r: [0, 0, 0], at: .1 },         // Vlaggen
  { o: [.32, .04, .04], r: [0, 0, .2], at: .35 },     // Zwengel
  { o: [0, -.08, .42], r: [0, 0, 0], at: .55 },       // Lade
  { o: [0, .34, -.36], r: [0, 0, 0], at: 0 },         // Bel
  { o: [0, -.26, 0], r: [0, 0, 0], at: .65 },         // Marmer
];
const CAM = {   // pos, target
  intro: [[1.3, .72, 1.72], [0, .22, 0]], wide: [[1.75, 1.08, 2.45], [0, .24, .02]],
  toetsen: [[.62, .86, 1.3], [0, .36, .3]], vlaggen: [[-.28, 1.06, 1.08], [0, .62, -.08]], zwengel: [[1.4, .55, .8], [.52, .25, -.04]], lade: [[.62, .4, 1.72], [0, -.02, .4]],
  end: [[1.15, .68, 1.6], [0, .22, .04]],
};

export async function initKassa(opts) {
  const { canvas, mode = 'full', section, labels = [], onProgress = () => {} } = opts;
  const mob = matchMedia('(max-width: 760px)').matches, RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const QP = new URLSearchParams(location.search), PFIX = QP.get('p');
  onProgress(.15);
  const gl2 = document.createElement('canvas').getContext('webgl2');
  if (!gl2) throw new Error('no webgl2');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mob, alpha: mode === 'idle', powerPreference: 'high-performance' });
  let dprMax = Math.min(devicePixelRatio || 1, mob ? 1.5 : 1.75), dprScale = 1;
  renderer.setPixelRatio(dprMax);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .92; renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = !mob; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  if (mode !== 'idle') { scene.background = shopBackdrop(mob); scene.fog = new THREE.FogExp2(0x2a1a11, .24); }
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .55;
  const camera = new THREE.PerspectiveCamera(mob ? 42 : 32, 1, .02, 20);
  scene.add(new THREE.HemisphereLight(0xffe8c8, 0x2a1a11, .35));
  const lamp = new THREE.SpotLight(0xffd29a, 11, 6, .55, .6, 1.6); lamp.position.set(.25, 1.7, .9); lamp.target.position.set(0, .15, 0); lamp.castShadow = !mob;
  lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -.0004; scene.add(lamp, lamp.target);
  const rim = new THREE.DirectionalLight(0x9fb8d8, 1.4); rim.position.set(1.6, .8, -1.2); scene.add(rim);
  const fill = new THREE.PointLight(0xffb070, .8, 3); fill.position.set(-.8, .5, .8); scene.add(fill);
  onProgress(.35);
  const K = buildKassa(mob); scene.add(K.root);
  if (mode === 'idle') { K.marm.scale.set(.5, 1, .62); K.marm.position.z = .03; }
  // пыль в луче лампы
  const dustN = mob ? 120 : 360, dg = new THREE.BufferGeometry(), dp = new Float32Array(dustN * 3), r = rng(11);
  for (let i = 0; i < dustN; i++) { dp[i * 3] = (r() - .5) * 1.6; dp[i * 3 + 1] = r() * 1.4; dp[i * 3 + 2] = (r() - .5) * 1.4; }
  dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xffe0a8, size: mob ? .006 : .004, transparent: true, opacity: .55, depthWrite: false }));
  // r2: без «космоса» — вместо пыли тёплый задник лавки (окно + боке) и тёмная ореховая стойка, уходящая в туман
  if (mode !== 'idle') { const floor = new THREE.Mesh(new THREE.CircleGeometry(2.6, 64), new THREE.MeshStandardMaterial({ color: 0x3a2416, roughness: .7, map: woodTex(512), transparent: true, depthWrite: false, alphaMap: canvasTex(256, 256, (x, w, h) => { const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, '#fff'); g.addColorStop(.45, '#bbb'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, w, h); }, false) })); floor.rotation.x = -Math.PI / 2; floor.position.y = -.0615; floor.receiveShadow = !mob; scene.add(floor); }
  onProgress(.55);

  let composer = null, grade = null;
  if (!mob && mode === 'full' && !QP.has('nofx')) {
    const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { ShaderPass }, { OutputPass }] = await Promise.all([
      import('three/addons/postprocessing/EffectComposer.js'), import('three/addons/postprocessing/RenderPass.js'), import('three/addons/postprocessing/UnrealBloomPass.js'),
      import('three/addons/postprocessing/ShaderPass.js'), import('three/addons/postprocessing/OutputPass.js')]);
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(512, 512), .35, .45, 1.5));
    grade = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uV: { value: .9 } },
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform sampler2D tDiffuse;uniform float uT,uV;varying vec2 vUv;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}void main(){vec4 c=texture2D(tDiffuse,vUv);vec2 d=vUv-.5;float v=1.-dot(d,d)*uV;c.rgb*=v;c.rgb=mix(c.rgb,c.rgb*vec3(1.05,1.,.92),.5);c.rgb+=(h(vUv*vec2(1280.,720.)+uT)-.5)*.035;gl_FragColor=c;}'
    });
    composer.addPass(grade);
    composer.addPass(new OutputPass());
  }
  onProgress(.7);

  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(dprMax * dprScale); renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.fov = (mob ? 40 : 34) * (w / h < 1 ? 1.2 : 1);
    if (mode === 'full' && !mob) camera.setViewOffset(w, h, -w * .14, 0, w, h); else if (mode === 'full') camera.setViewOffset(w, h, 0, h * .17, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    if (composer) { composer.setPixelRatio(dprMax * dprScale); composer.setSize(w, h); }
  }
  addEventListener('resize', resize); resize();

  // ---------- поза ----------
  const base = K.parts.map(p => ({ p: p.position.clone(), r: p.rotation.clone() }));
  const press = new Array(K.toets.userData.n).fill(0);
  const v3 = new THREE.Vector3(), tgt = new THREE.Vector3(), camP = new THREE.Vector3();
  let hoverPart = -1; const hov = K.parts.map(() => ({ v: 0, x: 0 }));
  function camAt(a, b, t) { const A = CAM[a], B = CAM[b], e = ss(t); camP.set(lerp(A[0][0], B[0][0], e), lerp(A[0][1], B[0][1], e), lerp(A[0][2], B[0][2], e)); tgt.set(lerp(A[1][0], B[1][0], e), lerp(A[1][1], B[1][1], e), lerp(A[1][2], B[1][2], e)); }
  const TOUR = ['toetsen', 'vlaggen', 'zwengel', 'lade'];
  const T0 = .34, TD = .105;
  function pose(p, tsec) {
    // разлёт e: .08→.34, сборка .76→.88
    const eGlobal = mode === 'idle' ? 0 : ss(seg(p, .08, .32)) * (1 - ss(seg(p, .76, .88)));
    K.parts.forEach((g, i) => {
      const ex = EXPL[i], e = mode === 'idle' ? 0 : ss(seg(p, .08 + ex.at * .14, .2 + ex.at * .14)) * (1 - ss(seg(p, .76 + (.65 - ex.at) * .08, .82 + (.65 - ex.at) * .08)));
      g.position.set(base[i].p.x + ex.o[0] * e, base[i].p.y + ex.o[1] * e + hov[i].x, base[i].p.z + ex.o[2] * e);
      g.rotation.set(base[i].r.x + ex.r[0] * e, base[i].r.y + ex.r[1] * e, base[i].r.z + ex.r[2] * e);
    });
    // финал Tring .88→1: zwengel оборот, lade выезжает, флажки 1·1·6, bel светится
    const fin = mode === 'idle' ? 0 : seg(p, .88, .97);
    K.zw.userData.pivot.rotation.x = -Math.PI * 2 * ss(fin) + (mode === 'idle' ? Math.sin(tsec * .8) * .1 : 0);
    const open = ss(seg(p, .92, .97));
    K.lade.children.forEach(c => { if (c.userData.z0 == null) c.userData.z0 = c.position.z; c.position.z = c.userData.z0 + open * .14; });
    const pop = ss(seg(p, .93, .98));
    const fl = K.vlag.userData.flags;
    fl.forEach((m, i) => { const lift = (i >= 3 ? pop : 0) * .022 + (mode !== 'idle' && p > .4 && p < .55 ? Math.max(0, Math.sin(tsec * 4 + i)) * .006 : 0); m.position.y = .385 + lift; m.userData.stick.position.y = .35 + lift; });
    K.vlag.userData.setDigits(pop > .3 || (p > .44 && p < .56) ? ['', '', '', '1', '1', '6'] : ['', '', '', '', '', '']);
    K.bel.userData.mat.emissiveIntensity = (mode === 'idle' ? 0 : Math.sin(Math.PI * seg(p, .94, 1)) * 2.4);
    // клавиши: на туре по toetsen бегущая волна нажатий, в финале — «удар» по трём
    const kt = seg(p, T0, T0 + TD);
    for (let i = 0; i < press.length; i++) press[i] = (kt > 0 && kt < 1 ? Math.max(0, Math.sin(kt * 14 - i * .55)) : 0) + ([3, 10, 17].includes(i) ? ss(seg(p, .9, .93)) * (1 - ss(seg(p, .96, .99))) : 0);
    K.toets.userData.setKeys(press);
    // камера
    if (mode === 'idle') {
      camP.set(1.05, .6, 1.4); tgt.set(0, .2, 0);
    } else if (p < .08) camAt('intro', 'intro', 0);
    else if (p < .34) camAt('intro', 'wide', seg(p, .08, .3));
    else if (p < T0 + TD * 4) {
      const q = (p - T0) / TD + .35, k = Math.min(3, Math.floor(q)), u = Math.min(1, q - k);   // камера приезжает чуть раньше текста
      const from = k === 0 ? 'wide' : TOUR[k - 1];
      camAt(from, TOUR[k], ss(u / .6));
    } else if (p < .88) camAt('lade', 'end', seg(p, T0 + TD * 4, .86));
    else camAt('end', 'end', 0);
    // вращение объекта + idle-drift
    const spin = mode === 'idle' ? opts.spin() : lerp(-.35, .3, ss(seg(p, 0, .32))) * (1 - ss(seg(p, .31, .36))) + .18 * ss(seg(p, .78, .9)) * (1 - ss(seg(p, .95, 1)) * .5);
    K.root.rotation.y = spin + (RM || PFIX ? 0 : Math.sin(tsec * .25) * .03);
    return eGlobal;
  }

  // ---------- выноски ----------
  const W2 = new THREE.Vector3();
  function placeLabels(p, e) {
    if (!labels.length || mob) return;
    const w = canvas.clientWidth, h = canvas.clientHeight, colX = w * .66, TOP = 92, BOT = h - 70;
    let G = 0; labels.forEach(el => { if (!el._h) el._h = el.offsetHeight || 56; G = Math.max(G, el._h + 12); });
    const tourK = p >= T0 && p < T0 + TD * 4 ? Math.floor((p - T0) / TD) : -1;
    const tourPart = [1, 2, 3, 4][tourK];
    const pos = [];
    labels.forEach((el, i) => {
      const g = K.parts[i];
      W2.copy(g.userData.anchor).applyMatrix4(g.matrixWorld); W2.project(camera);
      let a = 0;
      if (p > .15 && p < T0) a = ss(seg(p, .15 + i * .006, .19 + i * .006)) * (1 - ss(seg(p, T0 - .015, T0)));
      if (tourK >= 0) a = i === tourPart ? ss(seg((p - T0) % TD / TD, .2, .4)) : 0;
      const sx = (W2.x * .5 + .5) * w, sy = (-W2.y * .5 + .5) * h;
      if (W2.z > 1 || sx < 0 || sx > w || sy < 0 || sy > h) a = 0;
      if (!el._w) el._w = el.offsetWidth || 220;
      const col = Math.min(w - 28 - el._w, tourK >= 0 ? sx + 110 : Math.max(colX, sx + 70));
      pos.push({ el, a, sx, sy, col, y: sy - 22 });
    });
    const vis = pos.filter(o => o.a > 0).sort((a, b) => a.y - b.y);   // колонка без наложений, в safe-зоне
    for (let k = 0; k < vis.length; k++) vis[k].y = Math.max(TOP, k ? Math.max(vis[k].y, vis[k - 1].y + G) : vis[k].y);
    if (vis.length) { const over = vis[vis.length - 1].y - BOT; if (over > 0) for (let k = vis.length - 1; k >= 0; k--) vis[k].y = Math.min(vis[k].y - over, k < vis.length - 1 ? vis[k + 1].y - G : Infinity); }
    vis.forEach((o, k) => { if (o.y < TOP) o.y = TOP + k * G; });
    pos.forEach(o => {
      o.el.style.opacity = o.a.toFixed(3);
      o.el.style.visibility = o.a > 0 ? 'visible' : 'hidden';
      o.el.style.transform = `translate(${o.col.toFixed(1)}px, ${o.y.toFixed(1)}px)`;
      o.el.style.setProperty('--lead', Math.max(30, o.col - o.sx).toFixed(0) + 'px');
      o.el.style.setProperty('--dy', (o.sy - 22 - o.y).toFixed(0) + 'px');
    });
  }

  // ---------- курсор / наведение ----------
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(-9, -9); let mx = 0, my = 0, smx = 0, smy = 0;
  if (!mob) canvas.closest('section')?.addEventListener('pointermove', ev => {
    const b = canvas.getBoundingClientRect(); mouse.set(((ev.clientX - b.left) / b.width) * 2 - 1, -((ev.clientY - b.top) / b.height) * 2 + 1); mx = mouse.x; my = mouse.y;
  }, { passive: true });
  function hover() {
    if (mob || mouse.x < -2) return;
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObjects(K.parts, true)[0];
    let idx = -1; if (hit) { let o = hit.object; while (o && !K.parts.includes(o)) o = o.parent; idx = K.parts.indexOf(o); }
    if (idx !== hoverPart) { hoverPart = idx; opts.onHover && opts.onHover(idx >= 0 ? opts.partNames[idx] : null); }
  }

  const BV = new THREE.Vector3();
  // ---------- цикл ----------
  let ps = PFIX != null ? +PFIX : 0, vis = true, last = performance.now(), slow = 0, fast = 0, frames = 0, warm = 0;
  const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; }, { rootMargin: '20% 0px' }); io.observe(canvas);
  function progress() { if (!section) return 0; const b = section.getBoundingClientRect(); return clamp(-b.top / Math.max(1, b.height - innerHeight)); }
  let resolveWarm; const warmed = new Promise(r => resolveWarm = r);
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if ((!vis || document.hidden) && warm >= 24) return;
    const target = PFIX != null ? +PFIX : (opts.getP ? opts.getP() : progress());
    ps += (target - ps) * (RM || QP.has('rec') ? 1 : 1 - Math.exp(-5 * dt));
    smx += (mx - smx) * .05; smy += (my - smy) * .05;
    const ts = PFIX != null ? 0 : now / 1000;
    hov.forEach((h, i) => { const t = i === hoverPart && i !== 6 ? .018 : 0; h.v += ((t - h.x) * 190 - h.v * 19) * dt; h.x += h.v * dt; });
    const e = pose(ps, ts);
    if (mob && mode === 'full') camP.sub(tgt).multiplyScalar(.8).add(tgt);
    camera.position.copy(camP); if (!RM) { camera.position.x += smx * .05; camera.position.y += smy * .03; }
    camera.lookAt(tgt);
    if (grade) grade.uniforms.uT.value = ts * 60 % 1000;
    K.root.updateMatrixWorld(true);
    if (composer) composer.render(); else renderer.render(scene, camera);
    placeLabels(ps, e); hover();
    if (opts.onFrame) { BV.set(0, .22, -.1).applyMatrix4(K.bel.matrixWorld).project(camera); opts.onFrame(ps, { bx: (BV.x * .5 + .5) * 100, by: (-BV.y * .5 + .5) * 100 }); }
    // адаптивный DPR
    if (dt > 1 / 40) { slow += dt; fast = 0; } else { fast += dt; slow = Math.max(0, slow - dt * .5); }
    if (slow > 1 && dprScale > .6) { dprScale -= .12; slow = 0; resize(); }
    if (fast > 4 && dprScale < 1) { dprScale = Math.min(1, dprScale + .06); fast = 0; resize(); }
    if (warm < 24) { warm++; onProgress(.7 + .3 * warm / 24); if (warm === 24) resolveWarm(); }
    frames++;
  }
  if (QP.has('debug')) window.__kassa = { renderer, scene, camera, K, composer };
  requestAnimationFrame(frame);
  await Promise.race([warmed, new Promise(r => setTimeout(r, 4000))]);
  onProgress(1);
  return { get p() { return ps; }, renderer };
}
