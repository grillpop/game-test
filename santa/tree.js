// 3Dのクリスマスツリー。カメラの映像に重ねるため、背景は透明で描く。
// 単位はメートル。カメラは床から EYE の高さ、床は y=0。
import * as THREE from '../vendor/three.module.min.js';

const EYE = 1.4, FOV = 62, TREE_H = 2.0, HOME_DIST = 3.7;
let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

export function createTree(W, H) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setSize(W, H, false); renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, W / H, .05, 40);
  cam.position.y = EYE;
  scene.add(new THREE.HemisphereLight(0xfff4e0, 0x59503f, 1.5));
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.2); sun.position.set(1.5, 4, 3); scene.add(sun);

  // 玉飾りに映りこむ、部屋の明かり
  const room = new THREE.Scene(); room.background = new THREE.Color(0x54483a);
  for (const [x, y, z, s, k] of [[0, 5, 0, 3, 9], [5, 2, 3, 2, 7], [-5, 1, 2, 1.6, 5], [1, 1, -5, 2, 3]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k * .93, k * .8) }));
    m.position.set(x, y, z); room.add(m);
  }
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(room, .03).texture; scene.environmentIntensity = .55; pm.dispose();

  const tree = new THREE.Group(); scene.add(tree);
  const mat = (color, roughness = .8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); tree.add(o); return o; };
  const LOW = .3, radius = y => .66 * Math.pow(1 - (y - LOW) / (TREE_H - LOW), .85);   // その高さでの枝の長さ

  add(new THREE.CylinderGeometry(.03, .06, 1.7, 10), mat(0x5b3a21), 0, .95, 0);
  add(new THREE.CylinderGeometry(.19, .14, .26, 28), mat(0xa8231c, .45), 0, .13, 0);
  add(new THREE.TorusGeometry(.19, .018, 10, 36), mat(0xe8b64a, .25, 1), 0, .26, 0).rotation.x = Math.PI / 2;
  add(new THREE.ConeGeometry(.42, 1.5, 24), mat(0x0c2a17, 1), 0, 1.08, 0);

  // 枝: 先が明るく、付け根が暗い細い葉のたばを、たくさんまとめて1回で描く
  const leaf = new THREE.ConeGeometry(.017, 1, 4, 2); leaf.translate(0, .5, 0);
  const p = leaf.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) { const k = .42 + .75 * p.getY(i); col.push(k, k, k); }
  leaf.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const N = 6500, leaves = new THREE.InstancedMesh(leaf, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }), N);
  const d = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), c = new THREE.Color();
  const tiers = 13;
  for (let i = 0; i < N; i++) {
    const f = 1 - Math.sqrt(rnd()), tier = Math.min(tiers - 1, Math.floor(f * tiers));
    const y = LOW + (tier + .35 + rnd() * .4) / tiers * (TREE_H - LOW - .06), r = radius(y), a = rnd() * 6.283;
    const inner = r * rnd() * .62, len = Math.max(.07, Math.min(.34, r - inner) * (.8 + rnd() * .35));
    v.set(Math.cos(a + (rnd() - .5) * .9), -.28 + (rnd() - .3) * .5 + (tier > 10 ? .5 : 0), Math.sin(a + (rnd() - .5) * .9)).normalize();
    d.position.set(Math.cos(a) * inner, y - inner * .22, Math.sin(a) * inner);
    d.quaternion.setFromUnitVectors(up, v); d.scale.set(1, len, 1); d.updateMatrix(); leaves.setMatrixAt(i, d.matrix);
    leaves.setColorAt(i, c.setHSL(.35 + rnd() * .05, .6 + rnd() * .15, .11 + rnd() * .08));
  }
  tree.add(leaves);

  // らせんにならべた点(玉飾りと電球)
  const spiral = (n, turns, off, out) => Array.from({ length: n }, (_, i) => {
    const f = Math.pow((i + .5) / n, 1.25), y = LOW + .03 + f * (TREE_H - LOW - .2), a = i / n * turns * 6.283 + off, r = radius(y) * out;
    return new THREE.Vector3(Math.cos(a) * r, y - r * .2, Math.sin(a) * r);
  });
  const balls = spiral(58, 9.3, .4, .97), ball = new THREE.InstancedMesh(new THREE.SphereGeometry(.046, 20, 14), mat(0xffffff, .16, .85), 58);
  balls.forEach((b, i) => {
    d.position.copy(b); d.quaternion.identity(); d.scale.setScalar(.75 + rnd() * .5); d.updateMatrix(); ball.setMatrixAt(i, d.matrix);
    ball.setColorAt(i, c.set([0xd81f26, 0xf2b632, 0xe9edf2, 0xd81f26, 0x2f7fd0][i % 5]));
  });
  tree.add(ball);

  const glowTex = (() => {
    const q = document.createElement('canvas'); q.width = q.height = 64; const g = q.getContext('2d');
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.16, 'rgba(255,255,255,.95)'); r.addColorStop(.3, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(q);
  })();
  const bulbs = [0, 1, 2].map(k => {   // 3組に分けて、かわりばんこに光る
    const g = new THREE.BufferGeometry().setFromPoints(spiral(168, 12, 0, 1.1).filter((_, i) => i % 3 === k));
    const m = new THREE.PointsMaterial({ map: glowTex, size: .15, transparent: true, depthWrite: false, toneMapped: false, color: [0xffe08a, 0xffb347, 0xfff3cf][k] });
    tree.add(new THREE.Points(g, m)); return m;
  });

  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? .055 : .13; shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const starM = mat(0xffc93c, .25, .7); starM.emissive.set(0xffa51e); starM.emissiveIntensity = .55;
  const starG = new THREE.ExtrudeGeometry(shape, { depth: .02, bevelSize: .012, bevelThickness: .02, bevelSegments: 2 }); starG.translate(0, 0, -.01);
  const star = add(starG, starM, 0, TREE_H + .07, 0);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffd978, transparent: true, opacity: .4, depthWrite: false, toneMapped: false }));
  halo.position.set(0, TREE_H + .07, -.05); halo.scale.setScalar(.7); tree.add(halo);

  // プレゼント
  for (const [x, z, w, h, box, rib, ry] of [[.36, .3, .26, .2, 0xf4ead2, 0xc3271d, .4], [-.34, .34, .22, .26, 0x1f6b5f, 0xf2c14e, -.3], [.02, .47, .2, .13, 0xc3271d, 0xfff3d6, .1]]) {
    const g = new THREE.Group(); g.position.set(x, h / 2, z); g.rotation.y = ry; tree.add(g);
    const b = (a, bb, cc, m) => g.add(new THREE.Mesh(new THREE.BoxGeometry(a, bb, cc), m));
    const rm = mat(rib, .4); b(w, h, w, mat(box, .6)); b(w * .17, h * 1.02, w * 1.02, rm); b(w * 1.02, h * 1.02, w * .17, rm);
    for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.TorusGeometry(w * .15, w * .035, 8, 20), rm); t.position.set(s * w * .14, h / 2 + w * .1, 0); t.rotation.z = s * .5; g.add(t); }
  }
  // 床の影
  const sh = document.createElement('canvas'); sh.width = sh.height = 128; const sg = sh.getContext('2d');
  const gr = sg.createRadialGradient(64, 64, 8, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,.6)'); gr.addColorStop(.55, 'rgba(0,0,0,.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  sg.fillStyle = gr; sg.fillRect(0, 0, 128, 128);
  const shadow = add(new THREE.PlaneGeometry(1.9, 1.9), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sh), transparent: true, depthWrite: false, toneMapped: false }), 0, .004, 0);
  shadow.rotation.x = -Math.PI / 2; shadow.renderOrder = -1;

  /* ---------- 置き場所と向き ---------- */
  let placed = false, tracking = false;
  const target = new THREE.Quaternion(), e = new THREE.Euler(), back = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2);
  const zee = new THREE.Vector3(0, 0, 1), spin = new THREE.Quaternion(), rad = Math.PI / 180;
  const project = y => { cam.updateMatrixWorld(); v.set(tree.position.x, y, tree.position.z).project(cam); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, front: v.z < 1 }; };
  function face() { tree.rotation.y = Math.atan2(-tree.position.x, -tree.position.z) + .15; }
  function place() {                     // 今カメラが向いている方向の、少し左の床に立てる
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), u = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    if (Math.abs(f.y) > .8) f.addScaledVector(u, f.y < 0 ? 1 : -1);      // 真下・真上を向いているとき
    const a = Math.atan2(f.x, -f.z) - .23;
    tree.position.set(Math.sin(a) * HOME_DIST, 0, -Math.cos(a) * HOME_DIST); tree.scale.setScalar(1); face(); placed = true;
  }
  return {
    canvas: renderer.domElement,
    reset() { placed = false; },
    // o = スマホの向き(センサー)。null なら正面を向いた動かないカメラ
    render(t, o) {
      if (o) {
        e.set(o.beta * rad, o.alpha * rad, -o.gamma * rad, 'YXZ');
        target.setFromEuler(e).multiply(back).multiply(spin.setFromAxisAngle(zee, -(o.screen || 0) * rad));
        if (tracking) cam.quaternion.slerp(target, .55); else cam.quaternion.copy(target);
      } else cam.quaternion.identity();
      if (tracking !== !!o) { tracking = !!o; placed = false; }
      if (!placed) place();
      bulbs.forEach((m, k) => m.opacity = .55 + .45 * Math.sin(t * 2.4 + k * 2.1));
      halo.material.opacity = .36 + .1 * Math.sin(t * 1.7);
      renderer.render(scene, cam);
    },
    hit(x, y) {
      const s = tree.scale.x, a = project(0), b = project((TREE_H + .2) * s); if (!a.front || !b.front) return false;
      const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, f = ((x - a.x) * dx + (y - a.y) * dy) / L / L;
      const side = Math.abs((x - a.x) * dy - (y - a.y) * dx) / L;
      return f > -.12 && f < 1.05 && side < L * (.4 - .33 * Math.max(0, f));
    },
    // 指の動きに合わせて、床の上をすべらせる(上へ動かすと遠く、下へ動かすと近く)
    move(dx, dy) {
      const a = project(0); if (!a.front) return;
      v.set((a.x + dx) / W * 2 - 1, 1 - (a.y + dy) / H * 2, .5).unproject(cam).sub(cam.position).normalize();
      const flat = Math.hypot(v.x, v.z) || 1e-6; let r = v.y < -.02 ? EYE / -v.y * flat : 9;
      r = Math.min(9, Math.max(1, r)); tree.position.set(v.x / flat * r, 0, v.z / flat * r); face();
    },
    zoom(k) { tree.scale.setScalar(Math.min(3, Math.max(.25, tree.scale.x * k))); },
    info: () => ({ x: tree.position.x, z: tree.position.z, s: tree.scale.x, base: project(0), top: project(TREE_H * tree.scale.x), tracking }),
  };
}
