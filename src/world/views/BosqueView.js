// Bosque: um ipê-amarelo, uma árvore verde e uma amendoeira soltando folhas num monte.
// Quando a Manu aduba as árvores, aparece uma coroa de adubo escuro em volta de cada tronco.
import * as THREE from 'three';
import { ModuleView } from './ModuleView.js';
import { mat } from '../materials.js';

const TREES = [
  { x: -2.8, z: -1.7, colors: ['#f2c230', '#e8b21e', '#f7d34a'] }, // ipê-amarelo
  { x: 0.4, z: -2.3, colors: ['#4f9a3c', '#5cab46', '#478d37'] },
  { x: 3.0, z: -1.3, colors: ['#d9822b', '#e0953a', '#c8701f'] }, // amendoeira
];
const LEAF_COLORS = ['#d9822b', '#e8b21e', '#b5651d', '#c98a3a', '#f2c230'];
const leafGeo = new THREE.PlaneGeometry(0.16, 0.1);

export class BosqueView extends ModuleView {
  build() {
    this.mulch = [];
    const mulchGeo = new THREE.CircleGeometry(0.95, 14);
    const mulchMat = mat('#3b2616', { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    for (const t of TREES) {
      this.cyl(0.22, 0.34, 2.7, 7, mat('#7a5230'), t.x, 1.35, t.z);
      const ring = this.dyn(this.add(new THREE.Mesh(mulchGeo, mulchMat), t.x, 0.05, t.z));
      ring.rotation.x = -Math.PI / 2;
      ring.userData.noShadow = true;
      ring.visible = false;
      this.mulch.push(ring);
      const canopy = [
        [0, 3.3, 0, 1.55],
        [0.8, 3.9, 0.3, 1.1],
        [-0.8, 3.7, -0.3, 1.0],
      ];
      canopy.forEach(([x, y, z, r], i) => {
        this.add(new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), mat(t.colors[i])), t.x + x, y, t.z + z);
      });
      this.addCircle(t.x, t.z, 0.45);
    }

    // monte de folhas
    this.pile = this.dyn(this.add(
      new THREE.Mesh(new THREE.SphereGeometry(1, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2), mat('#c98a3a')),
      0,
      0.02,
      0.8,
    ));
    // folhas espalhadas pelo chão
    const scattered = new THREE.InstancedMesh(leafGeo, mat('#ffffff', { side: THREE.DoubleSide }), 70);
    const dummy = new THREE.Object3D();
    const c = new THREE.Color();
    for (let i = 0; i < 70; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.8 + Math.random() * 3.2;
      dummy.position.set(Math.cos(a) * r, 0.06, 0.2 + Math.sin(a) * r * 0.75);
      dummy.rotation.set(-Math.PI / 2, 0, Math.random() * 6);
      dummy.scale.setScalar(0.8 + Math.random() * 0.6);
      dummy.updateMatrix();
      scattered.setMatrixAt(i, dummy.matrix);
      scattered.setColorAt(i, c.set(LEAF_COLORS[i % LEAF_COLORS.length]));
    }
    scattered.userData.noShadow = true;
    this.group.add(scattered);

    // rastelo encostado
    const rake = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.7, 6), mat('#c79a5f'));
    handle.position.y = 0.85;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.06), mat('#7a8288'));
    head.position.y = 1.72;
    rake.add(handle, head);
    for (let i = 0; i < 7; i++) {
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.12, 0.02), mat('#7a8288'));
      tooth.position.set(-0.27 + i * 0.09, 1.8, 0);
      rake.add(tooth);
    }
    rake.rotation.z = -0.3;
    this.add(rake, 1.9, 0, 1.6);

    // folhas caindo
    this.falling = [];
    for (let i = 0; i < 14; i++) {
      const leaf = new THREE.Mesh(leafGeo, mat(LEAF_COLORS[i % LEAF_COLORS.length], { side: THREE.DoubleSide }));
      leaf.userData.noShadow = true;
      leaf.userData.dynamic = true;
      this.group.add(leaf);
      const f = { leaf, phase: Math.random() * 6, speed: 0.45 + Math.random() * 0.3 };
      this.respawn(f, true);
      this.falling.push(f);
    }

    this.addCircle(0, 0.8, 0.95);
    this.addCircle(1.9, 1.6, 0.2);
  }

  respawn(f, anywhere = false) {
    const t = TREES[Math.floor(Math.random() * TREES.length)];
    f.leaf.position.set(t.x + (Math.random() - 0.5) * 2.4, anywhere ? 0.5 + Math.random() * 3 : 2.8 + Math.random() * 1.2, t.z + (Math.random() - 0.5) * 2);
  }

  update(dt, ctx) {
    super.update(dt, ctx);
    const m = ctx.module;
    if (m) {
      for (const ring of this.mulch) ring.visible = !!m.adubado;
      const k = m.output.folhas / m.def.outputs.folhas.cap;
      this.pile.visible = m.output.folhas > 0;
      this.pile.scale.set(0.35 + k * 1.0, 0.15 + k * 0.5, 0.3 + k * 0.7);
    }
    for (const f of this.falling) {
      f.leaf.position.y -= f.speed * dt;
      f.leaf.position.x += Math.sin(this.time * 2 + f.phase) * 0.5 * dt;
      f.leaf.rotation.set(this.time * 2 + f.phase, this.time + f.phase, Math.sin(this.time * 3 + f.phase));
      if (f.leaf.position.y < 0.08) this.respawn(f);
    }
  }
}
