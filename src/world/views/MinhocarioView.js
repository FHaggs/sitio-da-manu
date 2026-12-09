// Minhocário: caixa de madeira com terra escura e minhocas se mexendo, coberta por um
// telhadinho de sapê. A comida aparece por cima da terra (restos verdes, esterco marrom);
// o húmus peneirado vai para o balde. Comida demais azeda a caixa e junta mosca.
import * as THREE from 'three';
import { BuildableView } from './BuildableView.js';
import { mat, strawTexture } from '../materials.js';
import { clamp, damp } from '../../utils/math.js';

const BOX = { minX: -1.35, maxX: 0.85, minZ: -0.95, maxZ: 0.45, h: 0.6 };
const BUCKET = { x: 1.25, z: 0.75 };
const MAX_WORMS = 30;
const MOUND = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
const WORM = new THREE.CapsuleGeometry(0.022, 0.1, 2, 5).rotateZ(Math.PI / 2); // deitada, ao longo de x

export class MinhocarioView extends BuildableView {
  buildStructure() {
    const wood = mat('#9b6b3d');
    const dark = mat('#7a5230');
    const W = BOX.maxX - BOX.minX;
    const D = BOX.maxZ - BOX.minZ;
    const cx = (BOX.minX + BOX.maxX) / 2;
    const cz = (BOX.minZ + BOX.maxZ) / 2;
    this.inner = { minX: BOX.minX + 0.14, maxX: BOX.maxX - 0.14, minZ: BOX.minZ + 0.14, maxZ: BOX.maxZ - 0.14 };

    // caixa de tábuas
    for (const z of [BOX.minZ + 0.04, BOX.maxZ - 0.04]) {
      this.box(W, BOX.h, 0.08, wood, cx, BOX.h / 2, z);
      this.box(W + 0.02, 0.05, 0.09, dark, cx, BOX.h * 0.5, z); // fresta entre as tábuas
    }
    for (const x of [BOX.minX + 0.04, BOX.maxX - 0.04]) {
      this.box(0.08, BOX.h, D - 0.16, wood, x, BOX.h / 2, cz);
      this.box(0.09, 0.05, D - 0.16, dark, x, BOX.h * 0.5, cz);
    }
    for (const [x, z] of [
      [BOX.minX, BOX.minZ],
      [BOX.maxX, BOX.minZ],
      [BOX.minX, BOX.maxZ],
      [BOX.maxX, BOX.maxZ],
    ])
      this.box(0.12, BOX.h + 0.06, 0.12, dark, x, (BOX.h + 0.06) / 2, z);

    // terra escura lá dentro (sobe conforme junta húmus)
    this.soil = this.dyn(this.box(W - 0.16, 1, D - 0.16, mat('#3b2616'), cx, 0.5, cz));
    this.level = 0.36;

    // comida por cima da terra
    this.restos = this.dyn(this.add(new THREE.Mesh(MOUND, mat('#93a84a')), cx - 0.5, this.level, cz + 0.05));
    this.esterco = this.dyn(this.add(new THREE.Mesh(MOUND, mat('#6b4a2b')), cx + 0.45, this.level, cz - 0.1));

    // as minhocas
    this.worms = new THREE.InstancedMesh(WORM, mat('#e79a9a'), MAX_WORMS);
    this.worms.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.worms.frustumCulled = false;
    this.worms.userData.dynamic = true;
    this.worms.userData.noShadow = true;
    this.target.add(this.worms);
    this.wormInfo = Array.from({ length: MAX_WORMS }, () => ({
      x: this.inner.minX + Math.random() * (this.inner.maxX - this.inner.minX),
      z: this.inner.minZ + Math.random() * (this.inner.maxZ - this.inner.minZ),
      heading: Math.random() * Math.PI * 2,
      phase: Math.random() * 10,
      speed: 0.03 + Math.random() * 0.04,
      size: 0.8 + Math.random() * 0.45,
    }));

    // telhadinho de sapê em quatro esteios (mais alto na frente)
    const back = BOX.minZ - 0.1;
    const front = BOX.maxZ + 0.17;
    const [hBack, hFront] = [1.25, 1.55];
    for (const x of [BOX.minX - 0.1, BOX.maxX + 0.1]) {
      this.box(0.09, hBack, 0.09, dark, x, hBack / 2, back);
      this.box(0.09, hFront, 0.09, dark, x, hFront / 2, front);
    }
    const thatch = new THREE.MeshStandardMaterial({ map: strawTexture(), roughness: 1, flatShading: true });
    const slope = Math.atan2(hFront - hBack, front - back);
    const len = Math.hypot(front - back, hFront - hBack) + 0.5;
    const roof = this.box(W + 0.55, 0.09, len, thatch, cx, (hBack + hFront) / 2 + 0.06, (back + front) / 2);
    roof.rotation.x = -slope;

    // balde de húmus e a peneira
    this.cyl(0.25, 0.2, 0.42, 12, mat('#d9822b'), BUCKET.x, 0.21, BUCKET.z);
    this.humus = this.dyn(this.cyl(0.23, 0.23, 0.04, 12, mat('#2b1a10'), BUCKET.x, 0.1, BUCKET.z));
    this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.08, 14, 1, true), mat('#c79a5f', { side: THREE.DoubleSide })), 1.3, 0.05, -0.55);
    const mesh = this.add(new THREE.Mesh(new THREE.CircleGeometry(0.26, 14), mat('#8a8f93', { side: THREE.DoubleSide })), 1.3, 0.04, -0.55);
    mesh.rotation.x = -Math.PI / 2;
    mesh.userData.noShadow = true;

    this.flies = this.makeFlies(cx, 0.6, BOX.maxZ - 0.1); // na frente, para aparecer por baixo do telhado

    this.addBox(cx, (back + front) / 2, W + 0.3, front - back + 0.1);
    this.addCircle(BUCKET.x, BUCKET.z, 0.3);
    this.addCircle(1.3, -0.55, 0.28);

    this.m4 = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.v = new THREE.Vector3();
    this.s = new THREE.Vector3();
    this.yAxis = new THREE.Vector3(0, 1, 0);
  }

  updateStructure(dt, ctx) {
    const m = ctx.module;
    if (!m || m.pop === undefined) return;
    const d = m.def;

    // a terra sobe um pouco com o húmus que ainda não foi peneirado
    const target = 0.32 + 0.18 * clamp(m.output.humus / d.outputs.humus.cap, 0, 1);
    this.level = damp(this.level, target, 3, dt);
    this.soil.scale.y = this.level;
    this.soil.position.y = this.level / 2;

    const food = (mesh, n) => {
      const k = clamp(n / d.sharedCap, 0, 1);
      mesh.visible = n > 0;
      mesh.position.y = this.level - 0.01;
      mesh.scale.set(0.18 + k * 0.32, 0.05 + k * 0.12, 0.16 + k * 0.22);
    };
    food(this.restos, m.store.restos);
    food(this.esterco, m.store.esterco);

    const h = clamp(m.output.humus / d.outputs.humus.cap, 0, 1);
    this.humus.visible = m.output.humus > 0;
    this.humus.position.y = 0.06 + h * 0.32;

    this.flies.update(dt, m.sour);
    this.updateWorms(dt, m);
  }

  updateWorms(dt, m) {
    // mais minhocas na caixa = mais minhocas aparecendo na terra
    const n = clamp(Math.round((m.pop / m.def.maxPop) * MAX_WORMS), 3, MAX_WORMS);
    this.worms.count = n;
    const { minX, maxX, minZ, maxZ } = this.inner;
    const t = this.time;
    for (let i = 0; i < n; i++) {
      const w = this.wormInfo[i];
      w.heading += Math.sin(t * 0.8 + w.phase) * 0.9 * dt;
      w.x += Math.cos(w.heading) * w.speed * dt;
      w.z -= Math.sin(w.heading) * w.speed * dt;
      // bateu na parede: vira para dentro
      if (w.x < minX || w.x > maxX || w.z < minZ || w.z > maxZ) {
        w.x = clamp(w.x, minX, maxX);
        w.z = clamp(w.z, minZ, maxZ);
        w.heading += Math.PI * (0.6 + Math.random() * 0.8);
      }
      // ora aparece, ora se enterra
      const dig = 0.5 + 0.5 * Math.sin(t * 0.6 + w.phase);
      const y = this.level + 0.012 - dig * 0.045;
      const wiggle = Math.sin(t * 6 + w.phase) * 0.25;
      this.q.setFromAxisAngle(this.yAxis, w.heading + wiggle);
      const stretch = 1 + Math.sin(t * 3 + w.phase) * 0.12; // estica e encolhe
      this.m4.compose(this.v.set(w.x, y, w.z), this.q, this.s.set(w.size * stretch, w.size, w.size / stretch));
      this.worms.setMatrixAt(i, this.m4);
    }
    this.worms.instanceMatrix.needsUpdate = true;
  }
}
