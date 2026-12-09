// Horta: quatro canteiros, espantalho, balde de adubo (composto e húmus) e monte de folhas velhas.
import * as THREE from 'three';
import { ModuleView } from './ModuleView.js';
import { mat, plaidTexture, strawTexture } from '../materials.js';

const BEDS = [
  [-1.85, 1.15],
  [1.85, 1.15],
  [-1.85, -1.15],
  [1.85, -1.15],
];
const CROPS = ['alface', 'couve', 'cenoura', 'alface'];
const SPOTS = [];
for (const x of [-1.2, -0.4, 0.4, 1.2]) for (const z of [-0.38, 0.38]) SPOTS.push([x, z]);

const G = {
  alface: new THREE.IcosahedronGeometry(0.25, 0).scale(1, 0.62, 1).translate(0, 0.12, 0),
  alfaceIn: new THREE.IcosahedronGeometry(0.14, 0).translate(0, 0.21, 0),
  couve: new THREE.DodecahedronGeometry(0.2, 0).scale(0.85, 1.6, 0.85).translate(0, 0.3, 0),
  couve2: new THREE.DodecahedronGeometry(0.15, 0).scale(0.8, 1.4, 0.8).translate(0.1, 0.22, 0.08),
  folha: new THREE.ConeGeometry(0.05, 0.45, 4).translate(0, 0.22, 0),
  cenoura: new THREE.ConeGeometry(0.075, 0.16, 6).translate(0, 0.02, 0),
  mound: new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
};

function makePlant(crop) {
  const g = new THREE.Group();
  if (crop === 'alface') {
    g.add(new THREE.Mesh(G.alface, mat('#95d665')), new THREE.Mesh(G.alfaceIn, mat('#6fbf4a')));
  } else if (crop === 'couve') {
    g.add(new THREE.Mesh(G.couve, mat('#3f8f45')), new THREE.Mesh(G.couve2, mat('#4fa352')));
  } else {
    for (let i = 0; i < 3; i++) {
      const f = new THREE.Mesh(G.folha, mat('#62b23c'));
      f.rotation.z = (i - 1) * 0.35;
      f.rotation.y = i * 1.2;
      g.add(f);
    }
    g.add(new THREE.Mesh(G.cenoura, mat('#f08a24')));
  }
  g.rotation.y = Math.random() * Math.PI * 2;
  return g;
}

export class HortaView extends ModuleView {
  build() {
    this.soilMat = mat('#7a5235');
    this.richMat = mat('#45291a');
    this.humusMat = mat('#2b1a10'); // húmus de minhoca: a terra mais escura de todas
    const wood = mat('#9b6b3d');

    this.bedViews = BEDS.map(([bx, bz], i) => {
      this.box(3.3, 0.3, 0.12, wood, bx, 0.15, bz + 0.86);
      this.box(3.3, 0.3, 0.12, wood, bx, 0.15, bz - 0.86);
      this.box(0.12, 0.3, 1.84, wood, bx - 1.6, 0.15, bz);
      this.box(0.12, 0.3, 1.84, wood, bx + 1.6, 0.15, bz);
      const soil = this.dyn(this.box(3.08, 0.24, 1.6, this.soilMat, bx, 0.14, bz));
      const plants = SPOTS.map(([px, pz]) => this.dyn(this.add(makePlant(CROPS[i]), bx + px, 0.26, bz + pz)));
      return { soil, plants };
    });

    // espantalho com a mesma camisa xadrez da Manu
    const sc = new THREE.Group();
    const straw = new THREE.MeshStandardMaterial({ map: strawTexture(), roughness: 1, flatShading: true });
    const shirt = new THREE.MeshStandardMaterial({ map: plaidTexture(), roughness: 1, flatShading: true });
    const add = (geo, m, x, y, z) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      sc.add(o);
      return o;
    };
    add(new THREE.BoxGeometry(0.1, 1.9, 0.1), wood, 0, 0.95, 0);
    add(new THREE.BoxGeometry(1.3, 0.08, 0.08), wood, 0, 1.45, 0);
    add(new THREE.BoxGeometry(0.56, 0.62, 0.3), shirt, 0, 1.3, 0);
    add(new THREE.BoxGeometry(1.1, 0.16, 0.16), shirt, 0, 1.47, 0);
    add(new THREE.SphereGeometry(0.21, 10, 8), mat('#dcc48f'), 0, 1.82, 0);
    for (const s of [-1, 1]) {
      add(new THREE.SphereGeometry(0.03, 6, 4), mat('#2a1a12'), s * 0.07, 1.86, 0.19);
      const hand = add(new THREE.ConeGeometry(0.07, 0.2, 5), mat('#e8c56d'), s * 0.68, 1.45, 0);
      hand.rotation.z = (s * Math.PI) / 2;
    }
    add(new THREE.CylinderGeometry(0.4, 0.4, 0.03, 16), straw, 0, 1.97, 0);
    add(new THREE.CylinderGeometry(0.17, 0.2, 0.2, 12), straw, 0, 2.07, 0);
    sc.rotation.y = 0.2;
    this.add(sc, 0, 0, -2.75);

    // balde de adubo (mostra o composto e o húmus guardados)
    this.cyl(0.28, 0.22, 0.46, 12, mat('#9aa3a8'), -3.3, 0.23, 2.7);
    this.bucketSoil = this.dyn(this.cyl(0.25, 0.25, 0.05, 12, this.richMat, -3.3, 0.42, 2.7));

    // monte de folhas velhas (restos da colheita)
    this.restosPile = this.dyn(this.add(new THREE.Mesh(G.mound, mat('#8f9a4a')), 3.25, 0, 2.7));
    this.flies = this.makeFlies(3.25, 0.5, 2.7);

    // regador
    this.cyl(0.18, 0.2, 0.34, 10, mat('#4f9a6a'), 3.35, 0.17, -2.65);
    const spout = this.cyl(0.03, 0.04, 0.42, 6, mat('#4f9a6a'), 3.12, 0.3, -2.65);
    spout.rotation.z = 1.0;

    this.addBox(0, 0, 7.4, 4.4);
    this.addCircle(-3.3, 2.7, 0.35);
    this.addCircle(3.25, 2.7, 0.45);
    this.addCircle(0, -2.75, 0.3);
  }

  update(dt, ctx) {
    super.update(dt, ctx);
    const m = ctx.module;
    if (!m) return;
    m.beds.forEach((b, i) => {
      const v = this.bedViews[i];
      v.soil.material = b.humus ? this.humusMat : b.adubado ? this.richMat : this.soilMat;
      const ready = b.growth >= 1;
      v.plants.forEach((p, j) => {
        const s = ready ? 1 + Math.sin(this.time * 3 + j) * 0.05 : 0.12 + 0.88 * b.growth;
        p.scale.setScalar(s);
      });
    });
    const adubo = m.store.composto + (m.store.humus ?? 0);
    this.bucketSoil.visible = adubo > 0;
    this.bucketSoil.material = (m.store.humus ?? 0) > m.store.composto ? this.humusMat : this.richMat;
    this.bucketSoil.position.y = 0.12 + Math.min(1, adubo / m.def.inputs.composto.cap) * 0.3;
    const r = m.output.restos / m.def.outputs.restos.cap;
    this.restosPile.visible = r > 0;
    this.restosPile.scale.set(0.3 + r * 0.35, 0.15 + r * 0.35, 0.3 + r * 0.35);
    this.flies.update(dt, !!m.problem());
  }
}
