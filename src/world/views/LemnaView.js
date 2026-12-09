// Aquário de Lemna: tanque de vidro sobre uma mesa. As folhinhas cobrem a água conforme crescem.
import * as THREE from 'three';
import { ModuleView } from './ModuleView.js';
import { mat } from '../materials.js';
import { mulberry32 } from '../../utils/math.js';

const MAX = 480;
const HEALTHY = new THREE.Color('#7dc242');
const PALE = new THREE.Color('#cdbd5c');

export class LemnaView extends ModuleView {
  build() {
    const wood = mat('#9b6b3d');
    this.box(4.3, 0.12, 2.1, wood, 0, 0.62, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.box(0.14, 0.62, 0.14, wood, sx * 1.98, 0.31, sz * 0.92);
    for (const sz of [-1, 1]) this.box(3.9, 0.08, 0.08, wood, 0, 0.18, sz * 0.92);

    // cascalho, água e vidro
    this.box(3.86, 0.1, 1.66, mat('#8a8173'), 0, 0.73, 0);
    const water = this.add(
      new THREE.Mesh(
        new THREE.BoxGeometry(3.84, 0.6, 1.64),
        new THREE.MeshStandardMaterial({ color: '#3f8fc0', transparent: true, opacity: 0.55, roughness: 0.15 }),
      ),
      0,
      1.08,
      0,
    );
    water.userData.noShadow = true;
    const surface = this.add(
      new THREE.Mesh(
        new THREE.PlaneGeometry(3.84, 1.64),
        new THREE.MeshStandardMaterial({ color: '#66b8de', transparent: true, opacity: 0.8, roughness: 0.1, metalness: 0.1 }),
      ),
      0,
      1.385,
      0,
    );
    surface.rotation.x = -Math.PI / 2;
    surface.userData.noShadow = true;
    const glass = new THREE.MeshStandardMaterial({ color: '#d8f3ff', transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.1, depthWrite: false });
    const walls = [
      [3.94, 0.82, 0.04, 0, 0.845],
      [3.94, 0.82, 0.04, 0, -0.845],
      [0.04, 0.82, 1.72, 1.95, 0],
      [0.04, 0.82, 1.72, -1.95, 0],
    ];
    for (const [w, h, d, x, z] of walls) this.box(w, h, d, glass, x, 1.09, z).userData.noShadow = true;
    const rim = mat('#3d4a52');
    for (const z of [-0.86, 0.86]) this.box(3.98, 0.05, 0.06, rim, 0, 1.51, z);
    for (const x of [-1.97, 1.97]) this.box(0.06, 0.05, 1.76, rim, x, 1.51, 0);

    // as folhinhas de Lemna (crescem a partir de três "manchas")
    this.lemnaMat = new THREE.MeshStandardMaterial({ color: HEALTHY.clone(), roughness: 0.7, flatShading: true });
    const geo = new THREE.CircleGeometry(0.06, 6).rotateX(-Math.PI / 2);
    this.lemna = new THREE.InstancedMesh(geo, this.lemnaMat, MAX);
    this.lemna.userData.noShadow = true;
    const rng = mulberry32(99);
    const seeds = [
      [-1.2, -0.3],
      [0.4, 0.35],
      [1.4, -0.4],
    ];
    const spots = [];
    for (let i = 0; i < MAX; i++) {
      const x = -1.86 + rng() * 3.72;
      const z = -0.78 + rng() * 1.56;
      const d = Math.min(...seeds.map(([sx, sz]) => Math.hypot(x - sx, z - sz))) + rng() * 0.5;
      spots.push({ x, z, d });
    }
    spots.sort((a, b) => a.d - b.d);
    const dummy = new THREE.Object3D();
    const c = new THREE.Color();
    spots.forEach((p, i) => {
      dummy.position.set(p.x, 1.392 + rng() * 0.004, p.z);
      dummy.rotation.set(0, rng() * 6, 0);
      dummy.scale.setScalar(0.7 + rng() * 0.7);
      dummy.updateMatrix();
      this.lemna.setMatrixAt(i, dummy.matrix);
      const v = 0.82 + rng() * 0.3;
      this.lemna.setColorAt(i, c.setRGB(v, v, v * 0.9));
    });
    this.group.add(this.lemna);

    // puçá encostado
    const net = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.5, 6), mat('#c79a5f'));
    handle.position.y = 0.75;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.02, 5, 14), mat('#58636b'));
    ring.position.y = 1.62;
    const bag = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.3, 10, 1, true), mat('#e9e2cf', { side: THREE.DoubleSide }));
    bag.position.y = 1.45;
    bag.rotation.x = Math.PI;
    net.add(handle, ring, bag);
    net.rotation.z = -0.3;
    this.add(net, -2.45, 0, 0.6);

    this.addBox(0, 0, 4.4, 2.2);
    this.addCircle(-2.45, 0.6, 0.2);
  }

  update(dt, ctx) {
    super.update(dt, ctx);
    const m = ctx.module;
    if (!m) return;
    this.lemna.count = Math.round(m.coverage * MAX);
    this.lemnaMat.color.copy(PALE).lerp(HEALTHY, m.vigor);
  }
}
