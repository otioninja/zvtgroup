import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// Abertura 3D. Queda e impacto tocam sozinhos; a rolagem (window.zvtQ 0→1) controla o resto:
// as placas de concreto se separam (as rachaduras são as fendas reais entre elas), se soltam,
// despencam num poço iluminado e a câmera mergulha até revelar a tela inicial.
const ov = document.getElementById('intro');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const sm = t => t * t * (3 - 2 * t);
let raf = 0;
try {
  if (!ov) throw 0;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  const SMALL = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
  renderer.setPixelRatio(Math.min(devicePixelRatio, SMALL ? 1.25 : 1.5));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  ov.querySelector('.istage').appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x0b0e15, 26, 62);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

  const cam = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 300);
  const fit = () => {
    cam.aspect = innerWidth / innerHeight;
    const vf = THREE.MathUtils.degToRad(cam.fov), hf = 2 * Math.atan(Math.tan(vf / 2) * cam.aspect);
    cam.userData.d = Math.max(24, 11.5 / Math.tan(hf / 2));
    // névoa acompanha a distância da câmera (em tela vertical a câmera fica bem mais longe)
    scene.fog.near = cam.userData.d + 2; scene.fog.far = cam.userData.d + 38;
    cam.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight);
  };
  fit(); addEventListener('resize', fit);

  scene.add(new THREE.HemisphereLight(0x8fb6ff, 0x0b0c10, 0.5));
  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sun.position.set(-8, 22, 14); sun.castShadow = true; sun.shadow.mapSize.set(SMALL ? 1024 : 1536, SMALL ? 1024 : 1536);
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 70 });
  scene.add(sun);
  const rim = new THREE.PointLight(0x2a8dff, 0, 30); rim.position.set(0, 1.2, 3); scene.add(rim);
  const pitLight = new THREE.PointLight(0x3d9bff, 0, 60, 1.2); pitLight.position.set(0, -4, 0); scene.add(pitLight);

  // textura de concreto (mesmo mapeamento no chão e nas placas, para encaixarem perfeitamente)
  const cv = document.createElement('canvas'); cv.width = cv.height = 512;
  const cx = cv.getContext('2d'); cx.fillStyle = '#2a2b2f'; cx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 14000; i++) { const v = 30 + Math.random() * 40 | 0; cx.fillStyle = `rgba(${v},${v},${v + 3},.35)`; cx.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 2, 1 + Math.random() * 2); }
  cx.strokeStyle = 'rgba(0,0,0,.35)'; cx.lineWidth = 2; for (let k = 0; k <= 512; k += 128) { cx.beginPath(); cx.moveTo(k, 0); cx.lineTo(k, 512); cx.moveTo(0, k); cx.lineTo(512, k); cx.stroke(); }
  const ctex = new THREE.CanvasTexture(cv); ctex.wrapS = ctex.wrapT = THREE.RepeatWrapping; ctex.colorSpace = THREE.SRGBColorSpace;
  ctex.repeat.set(1 / 11.4, 1 / 11.4);
  const topM = new THREE.MeshStandardMaterial({ map: ctex, roughness: .92, metalness: .05 });
  const sideM2 = new THREE.MeshStandardMaterial({ color: 0x1c1d21, roughness: 1, emissive: 0x2a8dff, emissiveIntensity: 0 });

  // grade polar irregular de placas ao redor do impacto
  const RINGS = [0, 1.8, 3.7, 6.1, 9.0, 12.4], N = 13, SX = 1.4, SY = .95;
  const V = RINGS.map((r, i) => i === 0 ? null : Array.from({ length: N }, (_, j) => {
    const a = (j + (Math.random() - .5) * .5) / N * Math.PI * 2, rr = r * (1 + (i < RINGS.length - 1 ? (Math.random() - .5) * .22 : (Math.random() - .5) * .1));
    return new THREE.Vector2(Math.cos(a) * rr * SX, Math.sin(a) * rr * SY);
  }));
  const ctr = new THREE.Vector2((Math.random() - .5) * .4, (Math.random() - .5) * .2);
  const polys = [];
  for (let i = 0; i < RINGS.length - 1; i++) for (let j = 0; j < N; j++) {
    const j2 = (j + 1) % N;
    if (i === 0) { polys.push({ p: [ctr, V[1][j], V[1][j2]], ring: 0 }); continue; }
    const a = V[i][j], b = V[i][j2], c = V[i + 1][j2], d = V[i + 1][j];
    if (Math.random() < .45) { const diag = Math.random() < .5; polys.push({ p: diag ? [a, b, c] : [a, b, d], ring: i }, { p: diag ? [a, c, d] : [b, c, d], ring: i }); }
    else polys.push({ p: [a, b, c, d], ring: i });
  }
  const world = new THREE.Group(); world.rotation.x = -Math.PI / 2; scene.add(world);
  const DEPTH = .7;
  const shards = polys.map(({ p, ring }) => {
    const c = p.reduce((s, v) => s.add(v), new THREE.Vector2()).multiplyScalar(1 / p.length);
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(p), { depth: DEPTH, bevelEnabled: false });
    g.translate(-c.x, -c.y, -DEPTH);
    const m = new THREE.Mesh(g, [topM, sideM2]); m.castShadow = m.receiveShadow = true;
    m.position.set(c.x, c.y, 0); world.add(m);
    const dir = c.clone(); const len = dir.length() || 1; dir.multiplyScalar(1 / len);
    return { m, c, dir, ring, len, s: 1, tilt: new THREE.Vector3((Math.random() - .5), (Math.random() - .5), (Math.random() - .5) * .4), lift: (Math.random() - .3) * .25, fallR: new THREE.Vector3((Math.random() - .5) * 6, (Math.random() - .5) * 6, (Math.random() - .5) * 3), delay: ring * .045 + Math.random() * .05 };
  });
  // chão com o buraco exato da borda externa das placas
  const outer = new THREE.Shape([new THREE.Vector2(-200, -200), new THREE.Vector2(200, -200), new THREE.Vector2(200, 200), new THREE.Vector2(-200, 200)]);
  outer.holes.push(new THREE.Path([...V[RINGS.length - 1]].reverse()));
  const floor = new THREE.Mesh(new THREE.ShapeGeometry(outer, 1), topM); floor.receiveShadow = true; world.add(floor);

  // poço iluminado por baixo: luz que vaza pelas fendas e, depois, o abismo
  const glowC = document.createElement('canvas'); glowC.width = glowC.height = 256; const gcx = glowC.getContext('2d');
  const gg = gcx.createRadialGradient(128, 128, 0, 128, 128, 128); gg.addColorStop(0, '#d9efff'); gg.addColorStop(.35, '#3a9bff'); gg.addColorStop(1, '#06244d'); gcx.fillStyle = gg; gcx.fillRect(0, 0, 256, 256);
  const glowM = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(glowC), color: 0x000000 });
  const glow = new THREE.Mesh(new THREE.CircleGeometry(13.5, 64), glowM); glow.scale.set(SX, SY, 1); glow.position.z = -DEPTH - .05; world.add(glow);
  const wallC = document.createElement('canvas'); wallC.width = 4; wallC.height = 256; const wcx = wallC.getContext('2d');
  const wg = wcx.createLinearGradient(0, 0, 0, 256); wg.addColorStop(0, '#0a0b0f'); wg.addColorStop(.18, '#0b2347'); wg.addColorStop(.6, '#1d6fe0'); wg.addColorStop(1, '#bfe2ff'); wcx.fillStyle = wg; wcx.fillRect(0, 0, 4, 256);
  const wallT = new THREE.CanvasTexture(wallC); wallT.colorSpace = THREE.SRGBColorSpace;
  const pit = new THREE.Mesh(new THREE.CylinderGeometry(12.6, 9, 60, 48, 1, true), new THREE.MeshBasicMaterial({ map: wallT, side: THREE.BackSide }));
  pit.scale.set(SX, 1, SY); pit.position.y = -30.2; scene.add(pit);
  const core = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshBasicMaterial({ color: 0x9fd2ff }));
  core.rotation.x = -Math.PI / 2; core.scale.set(SX, SY, 1); core.position.y = -60; scene.add(core);

  // logo 3D
  const sym = document.querySelectorAll('#lg-zvt path');
  const vb = document.getElementById('lg-zvt').getAttribute('viewBox').split(' ').map(Number);
  const data = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(' ')}"><path fill="#fff" fill-rule="evenodd" d="${sym[0].getAttribute('d')}"/><path fill="#0071bf" fill-rule="evenodd" d="${sym[1].getAttribute('d')}"/></svg>`);
  const logo = new THREE.Group();
  const mats = [new THREE.MeshPhysicalMaterial({ color: 0xf4f5f7, metalness: .55, roughness: .22, clearcoat: 1, clearcoatRoughness: .15 }), new THREE.MeshPhysicalMaterial({ color: 0x0a7fd6, metalness: .4, roughness: .25, clearcoat: 1, emissive: 0x003a73, emissiveIntensity: .4 })];
  const sideM = new THREE.MeshStandardMaterial({ color: 0x9aa0aa, metalness: .85, roughness: .3 });
  data.paths.forEach((path, pi) => SVGLoader.createShapes(path).forEach(sh => {
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 46, bevelEnabled: true, bevelThickness: 4, bevelSize: 2.2, bevelSegments: 3, curveSegments: 6 }), [mats[pi], pi ? mats[1] : sideM]);
    m.castShadow = true; logo.add(m);
  }));
  const S = 16.5 / vb[2]; logo.scale.set(S, -S, S);
  logo.children.forEach(m => m.geometry.translate(-vb[2] / 2, -vb[3] / 2, -23));
  const holder = new THREE.Group(); holder.add(logo); scene.add(holder);
  const restY = vb[3] * S / 2 - .3;
  holder.position.set(0, 48, 0); holder.rotation.set(.5, -.35, .18);

  const shc = document.createElement('canvas'); shc.width = shc.height = 128; const shx = shc.getContext('2d');
  const sg = shx.createRadialGradient(64, 64, 4, 64, 64, 64); sg.addColorStop(0, 'rgba(0,0,0,.8)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); shx.fillStyle = sg; shx.fillRect(0, 0, 128, 128);
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(22, 8), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shc), transparent: true, depthWrite: false, opacity: 0 }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = .03; scene.add(blob);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.96, 1, 128), new THREE.MeshBasicMaterial({ color: 0x9ccfff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = .05; scene.add(ring);

  const deb = [], dg = new THREE.DodecahedronGeometry(.22, 0), dm = new THREE.MeshStandardMaterial({ color: 0x3a3b40, roughness: .95 });
  for (let i = 0; i < 50; i++) { const m = new THREE.Mesh(dg, dm); m.castShadow = true; m.visible = false; const sc = .25 + Math.random(); m.scale.setScalar(sc); scene.add(m); deb.push({ m, v: new THREE.Vector3(), w: new THREE.Vector3(), r: sc * .22 }); }
  const PN = 300, pg = new THREE.BufferGeometry(), pp = new Float32Array(PN * 3), pv = [];
  for (let i = 0; i < PN; i++) pv.push(new THREE.Vector3());
  pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const dc = document.createElement('canvas'); dc.width = dc.height = 64; const dx = dc.getContext('2d'); const dgr = dx.createRadialGradient(32, 32, 0, 32, 32, 32); dgr.addColorStop(0, 'rgba(150,150,160,.7)'); dgr.addColorStop(1, 'rgba(150,150,160,0)'); dx.fillStyle = dgr; dx.fillRect(0, 0, 64, 64);
  const pmat = new THREE.PointsMaterial({ size: 1.3, map: new THREE.CanvasTexture(dc), transparent: true, depthWrite: false, opacity: 0 });
  scene.add(new THREE.Points(pg, pmat));

  const tag = ov.querySelector('.itxt'), tagT = ov.querySelector('.itag'), tagB = ov.querySelector('.ibr'), cue = ov.querySelector('.icue'), flash = ov.querySelector('.iflash');
  const T_HIT = 1.05, col = new THREE.Color();
  let last = 0, tl = 0, hit = false, shake = 0, qs = 0, ft = .016, fn = 0, lvl = 0;
  const loop = now => {
    raf = requestAnimationFrame(loop);
    const qr = clamp(window.zvtQ || 0);
    if (qr >= 1 && hit) { qs = 1; ov.classList.add('past'); last = now; return; }
    ov.classList.remove('past');
    const raw = (now - last) / 1000, dt = Math.min(1 / 30, raw); last = now; tl += dt;
    // progresso amortecido: mesmo um toque brusco vira movimento contínuo
    qs += (qr - qs) * Math.min(1, dt * 9); if (Math.abs(qr - qs) < .0004) qs = qr;
    const q = qs;
    // qualidade adaptativa: se o aparelho sofrer, reduz resolução e depois sombras
    if (raw > 0 && raw < .5 && !window.zvtNoAdapt) { ft += (raw - ft) * .08; if (++fn > 24 && ft > .026 && lvl < 2) { lvl++; fn = 0;
      window.zvtLvl = lvl; if (lvl === 1) { renderer.setPixelRatio(1); sun.shadow.mapSize.set(768, 768); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
      else { renderer.shadowMap.enabled = false; scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => m.needsUpdate = true); }); } } }
    const qa = sm(clamp(q / .42)),            // placas se separam e levantam
      qf = clamp((q - .4) / .42),             // placas despencam
      qd = sm(clamp((q - .7) / .3));          // câmera mergulha no poço
    let crack = 0;
    if (tl < T_HIT) {
      const k = Math.pow(tl / T_HIT, 3);
      holder.position.y = 48 + (restY - 48) * k;
      holder.rotation.set(.5 * (1 - k), -.35 * (1 - k), .18 * (1 - k));
      blob.material.opacity = .9 * k; blob.scale.setScalar(2.2 - 1.2 * k);
    } else {
      if (!hit) {
        hit = true; shake = 1; rim.intensity = 60;
        deb.forEach(d => { d.m.visible = true; const a = Math.random() * Math.PI * 2, sp = 6 + Math.random() * 14; d.m.position.set((Math.random() - .5) * 10, .3, (Math.random() - .5) * 2.5); d.v.set(Math.cos(a) * sp * .6, 6 + Math.random() * 12, Math.sin(a) * sp * .45); d.w.set(Math.random() * 10, Math.random() * 10, Math.random() * 10); });
        for (let i = 0; i < PN; i++) { const a = Math.random() * Math.PI * 2, sp = 3 + Math.random() * 10; pp[i * 3] = (Math.random() - .5) * 12; pp[i * 3 + 1] = Math.random() * .8; pp[i * 3 + 2] = (Math.random() - .5) * 3; pv[i].set(Math.cos(a) * sp, 1 + Math.random() * 5, Math.sin(a) * sp * .6); }
        pmat.opacity = .32;
      }
      const ta = tl - T_HIT;
      crack = clamp(ta / .5);
      // logo: assenta; quando o chão cede, cai junto com as placas do centro
      const lf = clamp((qf - .05) / .6);
      holder.position.y = restY - .25 * Math.exp(-ta * 6) * Math.cos(ta * 18) - qa * .35 - lf * lf * 40;
      holder.rotation.set(lf * .9, Math.sin(ta * .5) * .02, lf * -.3);
      if (q > .03 && qd < 1) shake = Math.max(shake, .1 + qa * .25 + (qf > 0 && qf < 1 ? .5 : 0));
      ring.material.opacity = Math.max(0, .6 - ta * 1.4); ring.scale.setScalar(1 + ta * 28);
      deb.forEach(d => { if (!d.m.visible) return; d.v.y -= 30 * dt; d.m.position.addScaledVector(d.v, dt); d.m.rotation.x += d.w.x * dt; d.m.rotation.y += d.w.y * dt; const R = Math.hypot(d.m.position.x / SX, d.m.position.z / SY); const ground = R < 12 && qf > 0 ? -999 : d.r; if (d.m.position.y < ground) { d.m.position.y = d.r; d.v.y *= -.3; d.v.x *= .6; d.v.z *= .6; d.w.multiplyScalar(.7); } });
      for (let i = 0; i < PN; i++) { pv[i].multiplyScalar(.985); pv[i].y -= .6 * dt; pp[i * 3] += pv[i].x * dt; pp[i * 3 + 1] = Math.max(.1, pp[i * 3 + 1] + pv[i].y * dt); pp[i * 3 + 2] += pv[i].z * dt; }
      pg.attributes.position.needsUpdate = true; pmat.opacity = Math.max(0, .32 - ta * .12) + qa * .1; pmat.size = 1.3 + Math.min(ta, 3) * .7;
      if (ta > .45 && tagT) tagT.classList.add('on');
      if (ta > 1) tagB.classList.add('on');
      if (ta > 1.1) ov.classList.add('ready');
      tagB.style.opacity = 1 - clamp((q - .38) / .14); if (tag) tag.style.opacity = tagB.style.opacity;
      if (cue) cue.style.opacity = ta > 1.6 ? 1 - clamp(q / .1) : 0;
    }
    // placas: fendas abrem do centro para fora no impacto; a rolagem separa, inclina e derruba
    shards.forEach(s => {
      const open = clamp(crack * 1.6 - s.ring * .22);
      const gap = open * (.05 + s.ring * .006) + qa * (.18 + s.ring * .05);
      const f = clamp((qf - s.delay * 1.6) / .75), ff = f * f;
      s.m.position.set(s.c.x + s.dir.x * gap, s.c.y + s.dir.y * gap, (open * s.lift * .35 + qa * s.lift - (s.ring === 0 ? qa * .5 : 0)) - ff * 38);
      s.m.rotation.set(s.tilt.x * (open * .04 + qa * .16) + s.fallR.x * ff, s.tilt.y * (open * .04 + qa * .16) + s.fallR.y * ff, s.tilt.z * qa * .1 + s.fallR.z * ff);
    });
    // luz que vaza pelas fendas
    const glowI = clamp(crack * .55 + qa * .6 + qf * .4);
    const gv = Math.max(glowI, qf > 0 ? .85 : 0);
    glowM.color.copy(col.setRGB(gv, gv, gv));
    sideM2.emissiveIntensity = crack * 1.2 + qa * 1.8 + qf * 1.5;
    glow.position.z = -DEPTH - .05 - sm(qf) * 34;
    pitLight.intensity = 30 * glowI + qf * 120;
    rim.intensity = Math.max(6, hit ? 60 * Math.exp(-(tl - T_HIT) * 3) : 0) + qa * 20;
    shake *= Math.pow(.02, dt);
    // câmera: órbita lenta; no fim mergulha dentro do poço
    const d = cam.userData.d, orbit = -.18 + Math.min(tl, 6) * .03;
    const camD = d * (1 - .1 * qa) * (1 - .8 * qd), camY = (7.5 - Math.min(tl, 6) * .15 + qa * 2.5) * (1 - qd) + qd * -14;
    cam.position.set(Math.sin(orbit) * camD + (Math.random() - .5) * shake * .9, camY + (Math.random() - .5) * shake * .9, Math.cos(orbit) * camD);
    cam.lookAt(0, (2.6 - qa * 1.6) * (1 - qd) + qd * -60, 0);
    renderer.render(scene, cam);
    // clarão de luz e passagem para a tela inicial
    const fl = clamp((q - .84) / .1) * (1 - clamp((q - .94) / .06));
    if (flash) flash.style.opacity = fl;
    ov.style.opacity = 1 - clamp((q - .92) / .08);
  };
  ov.classList.add('go');
  raf = requestAnimationFrame(n => { last = n; loop(n); });
} catch (e) {
  ov && ov.classList.add('flat');
}
