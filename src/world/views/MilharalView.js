// Milharal e capineira: três leiras de milho (que crescem, soltam o pendão e dão espiga)
// e as touceiras de capim-elefante, que baixam quando a Manu corta e voltam a crescer.
// Na frente: o monte de palha seca, o adubo guardado e o carrinho de mão.
// Milho e capim são InstancedMesh (uma "chamada de desenho" para cada tipo de peça).
import * as THREE from 'three';
import { BuildableView } from './BuildableView.js';
import { mat } from '../materials.js';
import { clamp, damp, smoothstep } from '../../utils/math.js';

const ROWS_Z = [-1.75, -0.55, 0.65]; // as três leiras (de trás para a frente)
const CORN_X = Array.from({ length: 6 }, (_, i) => -4.45 + i * 0.78);
const CAPIM_X = [0.85, 2.0, 3.15, 4.3];
const BLADES = 7; // folhas por touceira de capim
const RIDGE_TOP = 0.12; // altura da leira, onde o milho nasce
const LEAF_H = [0.45, 0.8, 1.15, 1.45];

const G = {
  stalk: new THREE.CylinderGeometry(0.03, 0.045, 1.9, 5).translate(0, 0.95, 0),
  leaf: new THREE.ConeGeometry(0.07, 0.9, 3).scale(1, 1, 0.3).translate(0, 0.45, 0),
  tassel: new THREE.ConeGeometry(0.09, 0.32, 4).translate(0, 0.16, 0),
  cob: new THREE.CylinderGeometry(0.055, 0.045, 0.26, 6).translate(0, 0.13, 0),
  husk: new THREE.ConeGeometry(0.07, 0.36, 5).translate(0, 0.08, 0),
  blade: new THREE.ConeGeometry(0.07, 1, 3).translate(0, 0.5, 0),
  mound: new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
};

const GREEN = new THREE.Color('#5f9e35');
const DRY = new THREE.Color('#bfae55');
const CAPIM_GREENS = ['#4f9a3c', '#5fae45', '#3f8a35', '#6bb84c'].map((c) => new THREE.Color(c));

const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

/** InstancedMesh pronta para mudar todo quadro (sem mesclar, sem recorte errado). */
function instanced(geo, material, count) {
  const m = new THREE.InstancedMesh(geo, material, count);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.frustumCulled = false; // as plantas mudam de tamanho: a esfera de recorte ficaria velha
  m.userData.dynamic = true;
  return m;
}

export class MilharalView extends BuildableView {
  buildStructure() {
    // chão: terra do milharal e da capineira
    const soil = (x0, x1, color) => {
      const p = this.add(
        new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, 3.9), mat(color, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })),
        (x0 + x1) / 2,
        0.04,
        -0.55,
      );
      p.rotation.x = -Math.PI / 2;
      p.userData.noShadow = true;
    };
    soil(-4.9, -0.2, '#8b6a45');
    soil(0.2, 4.9, '#8f8a4f');

    // leiras de terra (escurecem quando estão adubadas)
    this.soilMat = mat('#7a5235');
    this.richMat = mat('#4a2f1d');
    this.ridges = ROWS_Z.map((z) => this.dyn(this.box(4.5, 0.16, 0.55, this.soilMat, -2.55, 0.06, z)));

    // milho: 6 pés em cada leira
    const n = ROWS_Z.length * CORN_X.length;
    const white = mat('#ffffff');
    this.stalks = instanced(G.stalk, mat('#6fa83f'), n);
    this.leaves = instanced(G.leaf, white, n * LEAF_H.length);
    this.tassels = instanced(G.tassel, mat('#d8b45a'), n);
    this.cobs = instanced(G.cob, mat('#f2c230'), n);
    this.husks = instanced(G.husk, mat('#9cc65a'), n);
    for (const m of [this.stalks, this.leaves, this.tassels, this.cobs, this.husks]) this.target.add(m);
    this.plants = [];
    ROWS_Z.forEach((z, row) => {
      CORN_X.forEach((x, i) => {
        this.plants.push({
          row,
          i,
          x: x + (Math.random() - 0.5) * 0.12,
          z: z + (Math.random() - 0.5) * 0.1,
          yaw: Math.random() * Math.PI * 2,
          size: 0.9 + Math.random() * 0.2,
          phase: Math.random() * 6,
        });
      });
    });
    this.leafTint = new Array(this.plants.length).fill(0);
    for (let k = 0; k < this.plants.length * LEAF_H.length; k++) this.leaves.setColorAt(k, GREEN);

    // capim-elefante: 12 touceiras de folhas compridas
    this.clumps = [];
    for (const z of ROWS_Z) for (const x of CAPIM_X) this.clumps.push({ x: x + (Math.random() - 0.5) * 0.2, z: z + (Math.random() - 0.5) * 0.2 });
    this.blades = instanced(G.blade, white, this.clumps.length * BLADES);
    this.bladeInfo = [];
    const color = new THREE.Color();
    this.clumps.forEach((c, ci) => {
      for (let b = 0; b < BLADES; b++) {
        const a = (b / BLADES) * Math.PI * 2 + Math.random() * 0.5;
        const k = this.bladeInfo.length;
        this.bladeInfo.push({
          x: c.x + Math.cos(a) * 0.12,
          z: c.z + Math.sin(a) * 0.12,
          yaw: a + Math.PI / 2,
          lean: 0.12 + Math.random() * 0.3,
          h: 1.35 + Math.random() * 0.5,
          phase: ci * 0.7 + b,
        });
        this.blades.setColorAt(k, color.copy(CAPIM_GREENS[(ci + b) % CAPIM_GREENS.length]));
      }
    });
    this.target.add(this.blades);

    // monte de palha seca, adubo guardado e carrinho de mão
    this.palha = this.dyn(this.add(new THREE.Mesh(G.mound, mat('#e3c46b')), 3.9, 0.02, 2.0));
    this.aduboMats = { esterco: mat('#6b4a2b'), composto: mat('#4a2f1d') };
    this.adubo = this.dyn(this.add(new THREE.Mesh(G.mound, this.aduboMats.esterco), -4.2, 0.02, 2.0));
    this.buildWheelbarrow(1.3, 2.0);

    this.addBox(-2.55, -0.55, 4.8, 3.4);
    this.addBox(2.55, -0.55, 4.6, 3.4);
    this.addCircle(3.9, 2.0, 0.55);
    this.addCircle(-4.2, 2.0, 0.5);
    this.addCircle(1.3, 2.0, 0.45);

    this.m4 = new THREE.Matrix4();
    this.part = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.e = new THREE.Euler();
    this.v = new THREE.Vector3();
    this.s = new THREE.Vector3();
  }

  buildWheelbarrow(x, z) {
    const wb = new THREE.Group();
    const metal = mat('#3f7fa0', { metalness: 0.3, roughness: 0.6 });
    const wood = mat('#8a5a35');
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.3, 0.28, 4, 1, true), mat('#3f7fa0', { metalness: 0.3, roughness: 0.6, side: THREE.DoubleSide }));
    tray.rotation.y = Math.PI / 4;
    tray.scale.set(1, 1, 0.75);
    tray.position.set(0, 0.5, 0);
    const bottom = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.32), metal);
    bottom.position.set(0, 0.37, 0);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.07, 10), mat('#2b2b2b'));
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(0, 0.16, 0.5);
    const load = new THREE.Mesh(G.mound, mat('#4a2f1d'));
    load.scale.set(0.3, 0.1, 0.22);
    load.position.set(0, 0.6, 0);
    wb.add(tray, bottom, wheel, load);
    for (const s of [-1, 1]) {
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 1.25), wood);
      h.position.set(s * 0.2, 0.42, -0.05);
      h.rotation.x = 0.25; // cabos mais altos atrás, roda na frente
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.05), wood);
      leg.position.set(s * 0.18, 0.18, -0.25);
      wb.add(h, leg);
    }
    wb.rotation.y = -0.6;
    this.add(wb, x, 0, z);
  }

  updateStructure(dt, ctx) {
    const m = ctx.module;
    if (!m?.rows) return;
    m.rows.forEach((row, i) => {
      this.ridges[i].material = row.adubado ? this.richMat : this.soilMat;
    });
    this.updateCorn(m);
    this.updateCapim(m, dt);

    const p = m.output.palha / m.def.outputs.palha.cap;
    this.palha.visible = m.output.palha > 0;
    this.palha.scale.set(0.3 + p * 0.45, 0.14 + p * 0.38, 0.28 + p * 0.35);
    const adubo = m.store.esterco + m.store.composto;
    const a = adubo / (m.def.inputs.esterco.cap + m.def.inputs.composto.cap);
    this.adubo.visible = adubo > 0;
    this.adubo.material = m.store.esterco >= m.store.composto ? this.aduboMats.esterco : this.aduboMats.composto;
    this.adubo.scale.set(0.28 + a * 0.4, 0.12 + a * 0.32, 0.26 + a * 0.36);
  }

  /** Matriz de uma planta: posição, balanço do vento, giro e tamanho. */
  plantMatrix(x, z, yaw, swayX, swayZ, sxz, sy) {
    this.e.set(swayX, yaw, swayZ, 'XYZ');
    this.q.setFromEuler(this.e);
    return this.m4.compose(this.v.set(x, RIDGE_TOP, z), this.q, this.s.set(sxz, sy, sxz));
  }

  updateCorn(m) {
    const t = this.time;
    const color = new THREE.Color();
    let tintChanged = false;
    this.plants.forEach((p, k) => {
      const row = m.rows[p.row];
      const g = clamp(row.growth, 0, 1);
      const ready = g >= 1;
      const wind = Math.sin(t * 1.6 + p.x * 0.7 + p.z * 0.3 + p.phase * 0.2) * 0.05 * (0.3 + g);
      const base = this.plantMatrix(p.x, p.z, p.yaw, wind, wind * 0.6, (0.4 + 0.6 * g) * p.size, (0.1 + 0.9 * g) * p.size);
      this.stalks.setMatrixAt(k, base);

      for (let j = 0; j < LEAF_H.length; j++) {
        this.e.set(0, j * Math.PI + j * 0.35, 1.05 + Math.sin(t * 2.1 + p.phase + j) * 0.04, 'YXZ');
        this.part.compose(this.v.set(0, LEAF_H[j], 0), this.q.setFromEuler(this.e), this.s.set(1, 1, 1));
        this.leaves.setMatrixAt(k * LEAF_H.length + j, this.part.premultiply(base));
      }

      // pendão quando está quase no ponto
      if (g > 0.75) {
        const k2 = smoothstep(0.75, 0.95, g);
        this.part.compose(this.v.set(0, 1.86, 0), this.q.identity(), this.s.set(k2, k2, k2));
        this.tassels.setMatrixAt(k, this.part.premultiply(base));
      } else this.tassels.setMatrixAt(k, HIDDEN);

      // espigas: só nas fileiras prontas (menos espigas conforme a Manu colhe)
      const cobs = ready ? Math.min(CORN_X.length, Math.ceil(row.left * 1.5)) : 0;
      if (p.i < cobs) {
        this.e.set(0, 0, -0.55, 'XYZ');
        this.part.compose(this.v.set(0.05, 0.85, 0), this.q.setFromEuler(this.e), this.s.set(1, 1, 1));
        this.part.premultiply(base);
        this.cobs.setMatrixAt(k, this.part);
        this.husks.setMatrixAt(k, this.part);
      } else {
        this.cobs.setMatrixAt(k, HIDDEN);
        this.husks.setMatrixAt(k, HIDDEN);
      }

      // folhas amarelando quando o milho está no ponto
      const tint = ready ? 1 : smoothstep(0.85, 1, g) * 0.5;
      if (Math.abs(tint - this.leafTint[k]) > 0.02) {
        this.leafTint[k] = tint;
        color.copy(GREEN).lerp(DRY, tint);
        for (let j = 0; j < LEAF_H.length; j++) this.leaves.setColorAt(k * LEAF_H.length + j, color);
        tintChanged = true;
      }
    });
    for (const im of [this.stalks, this.leaves, this.tassels, this.cobs, this.husks]) im.instanceMatrix.needsUpdate = true;
    if (tintChanged) this.leaves.instanceColor.needsUpdate = true;
  }

  updateCapim(m, dt) {
    const t = this.time;
    const cap = m.def.outputs.capim.cap;
    // altura do capim: baixinho logo depois do corte, alto quando a capineira está cheia
    const target = 0.22 + 0.78 * clamp(m.output.capim / cap, 0, 1);
    this.capimH = this.capimH === undefined ? target : damp(this.capimH, target, 4, dt);
    this.bladeInfo.forEach((b, k) => {
      const wind = Math.sin(t * 1.9 + b.phase) * 0.06;
      this.e.set(0, b.yaw, b.lean + wind, 'YXZ');
      this.q.setFromEuler(this.e);
      this.m4.compose(this.v.set(b.x, 0.05, b.z), this.q, this.s.set(1, b.h * this.capimH, 1));
      this.blades.setMatrixAt(k, this.m4);
    });
    this.blades.instanceMatrix.needsUpdate = true;
  }
}
