// Composteira de três baias: entrada → curtindo → composto pronto.
import * as THREE from 'three';
import { ModuleView } from './ModuleView.js';
import { mat, uniqueMat } from '../materials.js';
import { Smoke } from './effects.js';

const BINS = [-1.9, 0, 1.9];
const mound = new THREE.SphereGeometry(1, 11, 7, 0, Math.PI * 2, 0, Math.PI / 2);
const GREEN = new THREE.Color('#6f9a3a');
const BROWN = new THREE.Color('#b98d4f');

export class ComposteiraView extends ModuleView {
  build() {
    const wood = mat('#9b6b3d');
    const dark = mat('#7a5230');
    for (const bx of BINS) {
      for (const y of [0.15, 0.4, 0.65, 0.9]) this.box(1.72, 0.15, 0.08, wood, bx, y, -0.75);
      this.box(1.72, 0.15, 0.08, wood, bx, 0.15, 0.75);
    }
    for (const x of [-2.85, -0.95, 0.95, 2.85]) {
      for (const y of [0.15, 0.4, 0.65, 0.9]) this.box(0.08, 0.15, 1.5, wood, x, y, 0);
      for (const z of [-0.75, 0.75]) this.box(0.13, 1.1, 0.13, dark, x, 0.55, z);
    }
    this.box(5.8, 0.03, 1.5, mat('#5e4128'), 0, 0.03, 0);

    this.inMat = uniqueMat('#8f8a45');
    this.pileIn = this.dyn(this.add(new THREE.Mesh(mound, this.inMat), BINS[0], 0.04, 0));
    this.pileMid = this.dyn(this.add(new THREE.Mesh(mound, mat('#6b4a2b')), BINS[1], 0.04, 0));
    this.pileOut = this.dyn(this.add(new THREE.Mesh(mound, mat('#36241a')), BINS[2], 0.04, 0));

    // forcado encostado
    const fork = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 6), mat('#c79a5f'));
    handle.position.y = 0.75;
    fork.add(handle);
    for (let i = -1; i <= 1; i++) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.35, 4), mat('#8a9096', { metalness: 0.6, roughness: 0.4 }));
      t.position.set(i * 0.06, 1.62, 0);
      fork.add(t);
    }
    fork.rotation.z = 0.28;
    this.add(fork, 3.1, 0, 0.45);

    this.steam = new Smoke(this.group, new THREE.Vector3(0, 0.6, 0), { color: '#ffffff', rate: 0.6, life: 2.4, rise: 0.6, size: 0.7 });
    this.flies = this.makeFlies(-1.2, 0.9, 0.1);

    this.addBox(0, 0, 5.9, 1.75);
    this.addCircle(3.1, 0.45, 0.2);
  }

  update(dt, ctx) {
    super.update(dt, ctx);
    const m = ctx.module;
    if (!m) return;
    const v = m.greens();
    const s = m.browns();
    const cap = m.def.sharedCap;
    const fill = (v + s) / cap;
    this.pileIn.visible = v + s > 0;
    this.pileIn.scale.set(0.45 + fill * 0.35, 0.12 + fill * 0.75, 0.4 + fill * 0.28);
    this.inMat.color.copy(GREEN).lerp(BROWN, v + s > 0 ? s / (v + s) : 0.5);

    const working = m.speed > 0;
    this.pileMid.visible = working || m.progress > 0.05;
    this.pileMid.scale.set(0.55, 0.22 + m.progress * 0.35, 0.5);

    const out = m.output.composto / m.def.outputs.composto.cap;
    this.pileOut.visible = out > 0;
    this.pileOut.scale.set(0.4 + out * 0.4, 0.1 + out * 0.6, 0.35 + out * 0.3);

    this.steam.rate = m.turnTime > 0 ? 0.3 : 0.7;
    this.steam.update(dt, working);
    this.flies.update(dt, !!m.problem());
  }
}
