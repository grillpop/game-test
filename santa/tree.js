// 部屋の中に立つ、CGのクリスマスツリー。カメラの映像に重ねるため、背景は透明で描く。
// 単位はメートル。カメラは床から EYE の高さ、床は y=0。
import * as THREE from '../vendor/three.module.min.js';

const EYE = 1.4, FOV = 62, TREE_H = 2.3, HOME_DIST = 3.3;
const SEARCH = 62 * Math.PI / 180;               // 最初は、正面から右へこれだけ回った所に隠れている
let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

export function createTree(W, H) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setSize(W, H, false); renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, W / H, .05, 40);
  cam.position.y = EYE;
  scene.add(new THREE.HemisphereLight(0xdff1ff, 0x3f6650, 1.5));
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.4); sun.position.set(-2, 4, 3); scene.add(sun);

  const room = new THREE.Scene(); room.background = new THREE.Color(0x4a4a55);     // 玉飾りに映りこむ明かり
  for (const [x, y, z, s, k] of [[0, 5, 0, 3, 9], [5, 2, 3, 2, 7], [-5, 1, 2, 1.6, 5], [1, 1, -5, 2, 3]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k * .93, k * .8) }));
    m.position.set(x, y, z); room.add(m);
  }
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(room, .03).texture; scene.environmentIntensity = .6; pm.dispose();

  const tree = new THREE.Group(); scene.add(tree);
  const body = new THREE.Group(); tree.add(body);
  const mat = (color, roughness = .8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const add = (geo, m, x, y, z, to = body) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); to.add(o); return o; };
  add(new THREE.CylinderGeometry(.07, .09, .5, 16), mat(0x6b4226), 0, .3, 0);
  add(new THREE.CylinderGeometry(.25, .19, .28, 32), mat(0xc3271d, .35), 0, .14, 0);
  add(new THREE.TorusGeometry(.25, .022, 10, 40), mat(0xffc34d, .2, 1), 0, .28, 0).rotation.x = Math.PI / 2;

  // 葉: ひだのあるスカートを6段重ねる。ふちに雪
  const TIERS = 6, A = 144, R = 12, dummy = new THREE.Object3D(), v = new THREE.Vector3(), c = new THREE.Color();
  const leafM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, envMapIntensity: .45, side: THREE.DoubleSide });
  const skirts = [];
  for (let i = 0; i < TIERS; i++) {
    const f = i / (TIERS - 1), rad = .82 - .57 * f, h = .66 - .16 * f, top = .98 + i * (TREE_H - .98) / (TIERS - 1), n = 15 - i, ph = i * 1.7;
    skirts.push({ rad, h, top, n, ph });
    const P = [], C = [], I = [];
    for (let r = 0; r <= R; r++) for (let a = 0; a <= A; a++) {
      const u = r / R, th = (a / A - .25) * Math.PI * 2, w = Math.cos(th * n + ph), fold = .5 + .5 * w;
      const rr = (.015 + rad * Math.pow(u, .88)) * (1 - .15 * u * (1 - fold)), y = top - h * u - .075 * u * u * u * (fold - .35) * (1 - .3 * f);
      P.push(Math.cos(th) * rr, y, Math.sin(th) * rr);
      const edge = .84 + .05 * Math.sin(th * 7 + i) + .05 * Math.sin(th * 13.3 + i * 3), snow = Math.min(1, Math.max(0, (u - edge) / .05));
      c.setHSL(.40 - .03 * u, .85, .055 + .105 * u + .045 * fold * u).lerp(new THREE.Color(.93, .97, 1), snow); C.push(c.r, c.g, c.b);
      if (r < R && a < A) { const p = r * (A + 1) + a, q = p + A + 1; I.push(p, p + 1, q, q, p + 1, q + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
    add(g, leafM, 0, 0, 0);
  }
  // 段 s の表面の点(u: 0=上, 1=ふち)
  const onSkirt = (s, u, th, out = 0) => { const r = s.rad * Math.pow(u, .88) * (1 - .15 * u * (.5 - .5 * Math.cos(th * s.n + s.ph))) + out; return new THREE.Vector3(Math.cos(th) * r, s.top - s.h * u, Math.sin(th) * r); };

  const spots = []; skirts.forEach((s, i) => { const n = 11 - i; for (let k = 0; k < n; k++) spots.push(onSkirt(s, .74 + (k % 2) * .09, (k + (i % 2) * .5) / n * 6.283, .035)); });
  const ball = new THREE.InstancedMesh(new THREE.SphereGeometry(.058, 24, 16), mat(0xffffff, .12, .8), spots.length);
  spots.forEach((b, i) => {
    dummy.position.copy(b); dummy.scale.setScalar(.8 + rnd() * .5); dummy.updateMatrix(); ball.setMatrixAt(i, dummy.matrix);
    ball.setColorAt(i, c.set([0xe3202c, 0xffbe32, 0xf4f7fb, 0xe3202c, 0x31b6d8][i % 5]));
  });
  body.add(ball);

  // 金のリボン(らせん)。段の表面にそわせる
  const surf = y => skirts.reduce((m, s) => { const u = (s.top - y) / s.h; return u > 0 && u < 1 ? Math.max(m, s.rad * Math.pow(u, .88)) : m; }, .03);
  const line = Array.from({ length: 150 }, (_, i) => { const f = i / 149, y = .5 + f * (TREE_H - .62), a = -f * 6.283 * 4.2, r = surf(y) + .03; return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); });
  const ribbonM = mat(0xffcf5a, .25, .75); ribbonM.emissive.set(0xff9d1e); ribbonM.emissiveIntensity = .35;
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 420, .013, 7), ribbonM, 0, 0, 0);

  const glowTex = (() => {
    const q = document.createElement('canvas'); q.width = q.height = 64; const g = q.getContext('2d');
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.17, 'rgba(255,255,255,.95)'); r.addColorStop(.3, 'rgba(255,255,255,.38)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(q);
  })();
  const glow = (pts, size, color, to = body) => {
    const m = new THREE.PointsMaterial({ map: glowTex, size, transparent: true, depthWrite: false, toneMapped: false, color });
    const p = new THREE.Points(new THREE.BufferGeometry().setFromPoints(pts), m); to.add(p); return p;
  };
  const tips = [[], [], [], []];
  skirts.forEach((s, i) => { for (let k = 0; k < s.n; k++) tips[(k + i) % 4].push(onSkirt(s, 1, (k * 6.283 - s.ph) / s.n, .02).setY(s.top - s.h - .055)); });
  const bulbs = tips.map((p, k) => glow(p, .3, [0xffd15c, 0xff7a6b, 0x7fe3ff, 0xfff1c9][k]).material);

  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? .085 : .19; shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const starM = mat(0xffd24a, .2, .6); starM.emissive.set(0xffb020); starM.emissiveIntensity = .8;
  const starG = new THREE.ExtrudeGeometry(shape, { depth: .03, bevelSize: .015, bevelThickness: .03, bevelSegments: 3 }); starG.translate(0, 0, -.015);
  const star = add(starG, starM, 0, TREE_H + .13, 0);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffdf8a, transparent: true, depthWrite: false, toneMapped: false }));
  halo.position.set(0, TREE_H + .13, 0); halo.scale.setScalar(1.3); halo.renderOrder = -1; tree.add(halo);

  // ツリーのまわりを、らせんに昇っていく光の粒
  const N = 110, sp = Array.from({ length: N }, () => ({ a: rnd() * 6.283, y: rnd(), r: rnd() * .3, s: .5 + rnd() * .8 }));
  const dust = glow(sp.map(() => new THREE.Vector3()), .075, 0xffe9a8, tree); dust.frustumCulled = false;

  for (const [x, z, w, h, box, rib, ry] of [[.55, .5, .34, .28, 0xfff3dc, 0xd3281e, .4], [-.5, .56, .3, .36, 0x18806f, 0xffcb52, -.3], [.06, .74, .28, .18, 0xd3281e, 0xfff3d6, .15], [-.86, .2, .24, .2, 0x3e9fd0, 0xfff3d6, .5]]) {
    const g = new THREE.Group(); g.position.set(x, h / 2, z); g.rotation.y = ry; tree.add(g);
    const rm = mat(rib, .35), b = (a, bb, cc, m) => add(new THREE.BoxGeometry(a, bb, cc), m, 0, 0, 0, g);
    b(w, h, w, mat(box, .5)); b(w * .17, h * 1.02, w * 1.02, rm); b(w * 1.02, h * 1.02, w * .17, rm);
    for (const s of [-1, 1]) add(new THREE.TorusGeometry(w * .15, w * .035, 8, 20), rm, s * w * .14, h / 2 + w * .1, 0, g).rotation.z = s * .5;
  }
  // 床: 影と、ツリーの明かりの照り返し
  const floor = (size, y, rgb, stops, order) => {
    const q = document.createElement('canvas'); q.width = q.height = 128; const g = q.getContext('2d'), r = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    stops.forEach(([p, a]) => r.addColorStop(p, `rgba(${rgb},${a})`)); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(q); t.colorSpace = THREE.SRGBColorSpace;
    const m = add(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }), 0, y, 0, tree);
    m.rotation.x = -Math.PI / 2; m.renderOrder = order; return m;
  };
  const warm = floor(4.6, .003, '255,196,92', [[0, .5], [.4, .26], [1, 0]], -3);
  floor(2.5, .006, '10,14,20', [[0, .62], [.5, .4], [1, 0]], -2);

  /* ---------- 部屋の中の場所 ---------- */
  let placed = false, tracking = false, searched = false, front = false;
  const target = new THREE.Quaternion(), e = new THREE.Euler(), back = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2);
  const turn = new THREE.Quaternion(0, 1, 0, 0), zee = new THREE.Vector3(0, 0, 1), spin = new THREE.Quaternion(), rad = Math.PI / 180;
  // 内側のカメラは鏡の向きで出すので、画面の左右を入れかえる
  const flipX = x => front ? W - x : x;
  const project = y => { cam.updateMatrixWorld(); v.set(tree.position.x, y, tree.position.z).applyMatrix4(cam.matrixWorldInverse); const ok = v.z < -.05, side = v.x, high = v.y; v.applyMatrix4(cam.projectionMatrix); return { x: flipX((v.x + 1) / 2 * W), y: (1 - v.y) / 2 * H, ok, side: front ? -side : side, high }; };
  function put(off) {                              // カメラが今向いている方向から off だけ回った所の床に立てる
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), u = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    if (Math.abs(f.y) > .8) f.addScaledVector(u, f.y < 0 ? 1 : -1);
    const a = Math.atan2(f.x, -f.z) + off;
    tree.position.set(Math.sin(a) * HOME_DIST, 0, -Math.cos(a) * HOME_DIST); face(); placed = true;
  }
  function face() { tree.rotation.y = Math.atan2(-tree.position.x, -tree.position.z); }
  return {
    canvas: renderer.domElement,
    here() { put(0); tree.scale.setScalar(1); },
    // o = スマホの向き(センサー)。null なら動かないカメラ。isFront = 内側のカメラ
    render(t, o, isFront) {
      const jump = front !== isFront; front = isFront;
      if (o) {
        e.set(o.beta * rad, o.alpha * rad, -o.gamma * rad, 'YXZ');
        target.setFromEuler(e).multiply(back).multiply(spin.setFromAxisAngle(zee, -(o.screen || 0) * rad));
        if (front) target.multiply(turn);
        if (tracking && !jump) cam.quaternion.slerp(target, .55); else cam.quaternion.copy(target);
      } else cam.quaternion.identity();
      if (tracking !== !!o) { tracking = !!o; placed = false; }
      if (!placed) { put(tracking && !searched ? (front ? -SEARCH : SEARCH) : 0); if (tracking) searched = true; }
      bulbs.forEach((m, k) => m.opacity = .6 + .4 * Math.max(0, Math.sin(t * 2.6 + k * 1.57)));
      halo.material.opacity = .42 + .12 * Math.sin(t * 1.9); warm.material.opacity = .85 + .15 * Math.sin(t * 2.6);
      star.rotation.y = Math.sin(t * .9) * .6;
      const D = dust.geometry.attributes.position;
      sp.forEach((q, i) => { const y = (q.y + t * .06 * q.s) % 1, r = .98 - .72 * y + q.r, a = q.a + t * .55 * q.s; D.setXYZ(i, Math.cos(a) * r, .1 + y * 2.6, Math.sin(a) * r); }); D.needsUpdate = true;
      renderer.render(scene, cam);
    },
    // ツリーが画面のどちらにあるか。見えていれば ''
    where() {
      const s = tree.scale.x, m = project(TREE_H * .5 * s), pad = TREE_H * s * .2;
      if (!m.ok || m.x < W * .02 || m.x > W * .98) return m.side > 0 ? 'right' : 'left';
      const a = project(0), b = project(TREE_H * s); if (a.ok && a.y < -pad) return 'up'; if (b.ok && b.y > H * .97) return 'down';
      return '';
    },
    move(dx, dy) {                                 // 床の上をすべらせる(上へ動かすと遠く、下へ動かすと近く)
      const a = project(0); if (!a.ok) return;
      v.set(flipX(a.x + dx) / W * 2 - 1, 1 - (a.y + dy) / H * 2, .5).unproject(cam).sub(cam.position).normalize();
      const flat = Math.hypot(v.x, v.z) || 1e-6, r = Math.min(9, Math.max(1.2, v.y < -.02 ? EYE / -v.y * flat : 9));
      tree.position.set(v.x / flat * r, 0, v.z / flat * r); face();
    },
    zoom(k) { tree.scale.setScalar(Math.min(4, Math.max(.15, tree.scale.x * k))); },
    info: () => ({ x: tree.position.x, z: tree.position.z, s: tree.scale.x, base: project(0), top: project(TREE_H * tree.scale.x), tracking }),
  };
}
