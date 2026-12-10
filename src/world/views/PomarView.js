// Pomar agroflorestal: bananeiras, laranjeiras e uma mangueira crescendo juntas, com
// feijão-guandu no meio e o chão coberto de folhas (nada de terra pelada).
// - As árvores crescem com a agrofloresta e a copa engrossa até a Manu podar.
// - As frutas aparecem nos pés, as flores abrem (mais na primavera) e as lagartas aparecem nas folhas.
// - Adubado: uma coroa de adubo escuro em volta de cada tronco. Os galhos da poda ficam numa pilha.
// - Quando a Manu chama, três galinhas vêm do galinheiro ciscar e comer as lagartas.
import * as THREE from 'three';
import { BuildableView } from './BuildableView.js';
import { mat } from '../materials.js';
import { Sparkles } from './effects.js';
import { mergeColoredMeshes } from '../merge.js';
import { createChicken, HEN_COLORS, HENS_HOME } from '../models/chicken.js';
import { clamp, damp, dampAngle, mulberry32 } from '../../utils/math.js';

/** Como é cada tipo de árvore no pé adulto (copa: [x, y, z, raio, cor] em volta do centro). */
const KINDS = {
  banana: { trunk: [2.0, 0.13, 0.19, '#8a9a4a'], crownY: 2.0, r: 1.3 },
  laranja: {
    trunk: [1.25, 0.1, 0.15, '#7a5230'],
    crownY: 1.95,
    r: 0.95,
    crown: [
      [0, 0, 0, 0.95, '#3f8a3a'],
      [0.5, 0.35, 0.2, 0.65, '#4a9a40'],
      [-0.45, 0.25, -0.25, 0.7, '#367a33'],
    ],
    fruit: { color: '#f39a1e', scale: [1, 1, 1] },
    flower: '#fffaf0',
  },
  manga: {
    trunk: [1.55, 0.14, 0.22, '#6f4a2b'],
    crownY: 2.5,
    r: 1.25,
    crown: [
      [0, 0, 0, 1.25, '#2f7a35'],
      [0.75, 0.3, 0.3, 0.85, '#3a8a3c'],
      [-0.7, 0.2, -0.3, 0.9, '#2c6e31'],
      [0.1, 0.55, -0.6, 0.8, '#358038'],
    ],
    fruit: { color: '#ee6b2f', scale: [0.9, 1.25, 0.9] },
    flower: '#f7c6d6',
  },
};

/**
 * Árvores do pomar (coordenadas locais; a frente, +z, fica para a trilha).
 * O meliponário usa a lista para mandar as abelhas até as copas.
 */
export const POMAR_TREES = [
  { kind: 'banana', x: -3.9, z: 0.8 },
  { kind: 'laranja', x: -2.1, z: -1.6 },
  { kind: 'banana', x: -0.3, z: 1.0 },
  { kind: 'manga', x: 1.5, z: -1.3 },
  { kind: 'laranja', x: 3.8, z: -0.6 },
  { kind: 'banana', x: 2.6, z: 1.7 },
].map((t) => ({ ...t, crownY: KINDS[t.kind].crownY, r: KINDS[t.kind].r }));

/** Tamanho da árvore (0,4 a 1) conforme a agrofloresta cresce. */
export const treeScale = (maturity) => 0.4 + 0.6 * maturity;

const GUANDU = [
  [-1.7, 2.3],
  [1.0, 2.55],
  [-3.1, -0.9],
  [0.0, -2.45],
];
const PILE = { x: -4.0, z: 2.45 }; // pilha de galhos da poda
const CRATE = { x: 4.2, z: 2.55 };
const HEN_GATE = { x: 1.8, z: 3.5 }; // por onde as galinhas chegam (do lado do galinheiro)
const HEN_AREA = { minX: -4.5, maxX: 4.5, minZ: -2.8, maxZ: 2.9 };
const MAX_STICKS = 10;

const fruitGeo = new THREE.SphereGeometry(0.14, 8, 6);
const BUNCH_DIR = 0.7; // direção do cacho da bananeira (ângulo em volta do tronco)
const BUNCH_R = 0.42; // distância do cacho até o tronco
const flowerGeo = new THREE.OctahedronGeometry(0.075, 0);
const larvaGeo = new THREE.CapsuleGeometry(0.045, 0.16, 2, 6).rotateZ(Math.PI / 2);
const stickGeo = new THREE.CylinderGeometry(0.035, 0.05, 1.15, 5).rotateZ(Math.PI / 2);
const leafGeo = new THREE.BoxGeometry(0.42, 0.025, 1.45);

/** Ponto na casca da copa (relativo ao centro dela). */
function onCrown(r, theta, phi) {
  return new THREE.Vector3(Math.cos(phi) * Math.sin(theta) * r, Math.sin(phi) * r, Math.cos(phi) * Math.cos(theta) * r);
}

export class PomarView extends BuildableView {
  buildStructure() {
    const rng = mulberry32(5);

    // chão coberto de folhas secas (a "palhada" da agrofloresta)
    const floor = this.add(
      new THREE.Mesh(new THREE.PlaneGeometry(9.6, 6.0), mat('#8c9356', { polygonOffset: true, polygonOffsetFactor: -1 })),
      0,
      0.04,
      0,
    );
    floor.rotation.x = -Math.PI / 2;
    floor.userData.noShadow = true;
    const litter = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.17, 0.1), mat('#ffffff', { side: THREE.DoubleSide }), 90);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const LITTER = ['#b5844a', '#9c7040', '#c9a05a', '#7f8a3e', '#a8763c'];
    for (let i = 0; i < 90; i++) {
      dummy.position.set((rng() - 0.5) * 9.2, 0.07, (rng() - 0.5) * 5.6);
      dummy.rotation.set(-Math.PI / 2, 0, rng() * 6);
      dummy.scale.setScalar(0.8 + rng() * 0.7);
      dummy.updateMatrix();
      litter.setMatrixAt(i, dummy.matrix);
      litter.setColorAt(i, color.set(LITTER[i % LITTER.length]));
    }
    litter.userData.noShadow = true;
    this.structure.add(litter);

    // feijão-guandu: arbusto que aduba a terra e dá sombra para as mudas
    for (const [x, z] of GUANDU) {
      this.cyl(0.03, 0.045, 0.55, 5, mat('#6b5a35'), x, 0.28, z);
      this.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 0), mat('#6f9e3c')), x, 0.78, z);
      for (let k = 0; k < 4; k++) {
        const p = onCrown(0.42, k * 1.7 + x, 0.2 + (k % 2) * 0.35);
        this.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), mat('#f2c230')), x + p.x, 0.78 + p.y, z + p.z);
      }
      this.addCircle(x, z, 0.32);
    }

    // caixote para as frutas
    const crateWood = mat('#c08d55');
    this.box(0.7, 0.06, 0.5, crateWood, CRATE.x, 0.05, CRATE.z);
    for (const dz of [-0.24, 0.24]) this.box(0.7, 0.32, 0.03, crateWood, CRATE.x, 0.2, CRATE.z + dz);
    for (const dx of [-0.34, 0.34]) this.box(0.03, 0.32, 0.5, mat('#b07d47'), CRATE.x + dx, 0.2, CRATE.z);
    this.addBox(CRATE.x, CRATE.z, 0.75, 0.55);

    // árvores: cada uma cresce e engrossa a copa sozinha
    this.trees = POMAR_TREES.map((t, i) => this.makeTree(t, i));

    // coroa de adubo em volta dos troncos
    this.mulch = new THREE.InstancedMesh(
      new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2),
      mat('#3b2616', { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      POMAR_TREES.length,
    );
    POMAR_TREES.forEach((t, i) => {
      dummy.position.set(t.x, 0.06, t.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(t.kind === 'manga' ? 1.1 : 0.85);
      dummy.updateMatrix();
      this.mulch.setMatrixAt(i, dummy.matrix);
    });
    this.mulch.userData.noShadow = true;
    this.mulch.visible = false;
    this.structure.add(this.dyn(this.mulch));

    // pontos das frutas, das flores e das lagartas nas copas (relativos ao centro da copa)
    const fruitSlots = [];
    const flowerSlots = [];
    const larvaSlots = [];
    POMAR_TREES.forEach((t, ti) => {
      const k = KINDS[t.kind];
      const fruits = [];
      if (t.kind === 'banana') {
        // cacho pendurado no cabo, para fora das folhas
        for (let j = 0; j < 4; j++) {
          const a = BUNCH_DIR + (j % 2 ? 1.3 : -1.3) + (j > 1 ? Math.PI : 0) * 0.5;
          const o = new THREE.Vector3(Math.sin(BUNCH_DIR) * BUNCH_R + Math.sin(a) * 0.09, -0.32 - Math.floor(j / 2) * 0.2, Math.cos(BUNCH_DIR) * BUNCH_R + Math.cos(a) * 0.09);
          fruits.push({ o, scale: [0.6, 1.45, 0.6], color: '#f0d43c', tilt: 0.35 });
        }
        larvaSlots.push({ tree: ti, o: new THREE.Vector3(0.7, -0.12, 0.35), yaw: 0.6 });
      } else {
        const n = t.kind === 'manga' ? 4 : 3;
        for (let j = 0; j < n; j++) {
          const p = onCrown(k.r * 1.04, (j / n) * Math.PI * 2 + ti * 0.7 + 0.4, j % 2 ? -0.3 : 0.1);
          fruits.push({ o: p, scale: k.fruit.scale, color: k.fruit.color, tilt: 0 });
        }
        for (let j = 0; j < 9; j++) {
          const p = onCrown(k.r * 1.02, j * 2.39996 + ti, 0.15 + (j % 3) * 0.33);
          flowerSlots.push({ tree: ti, o: p, color: j % 3 === 2 ? '#fff1a8' : k.flower, order: j * 10 + ti });
        }
        for (let j = 0; j < 2; j++) larvaSlots.push({ tree: ti, o: onCrown(k.r * 0.98, j * 3.1 + ti, -0.45), yaw: j * 2 + ti });
      }
      fruits.forEach((f, j) => fruitSlots.push({ ...f, tree: ti, order: j * 10 + ti }));
    });
    // as frutas (e as flores) aparecem uma em cada pé antes de repetir o pé
    fruitSlots.sort((a, b) => a.order - b.order);
    flowerSlots.sort((a, b) => a.order - b.order);
    this.fruitSlots = fruitSlots;
    this.flowerSlots = flowerSlots;
    this.larvaSlots = larvaSlots;

    this.fruits = this.instanced(fruitGeo, mat('#ffffff', { roughness: 0.6 }), fruitSlots);
    this.flowers = this.instanced(flowerGeo, mat('#ffffff'), flowerSlots);
    this.larvae = this.instanced(larvaGeo, mat('#9ccc3a', { roughness: 0.7 }), larvaSlots);

    // pilha de galhos da poda
    this.sticks = new THREE.InstancedMesh(stickGeo, mat('#8a5a32'), MAX_STICKS);
    for (let i = 0; i < MAX_STICKS; i++) {
      const layer = Math.floor(i / 2);
      dummy.position.set(PILE.x + (i % 2 ? 0.12 : -0.12) * (layer % 2 ? 0 : 1), 0.08 + layer * 0.075, PILE.z + (i % 2 ? 0.14 : -0.14) * (layer % 2 ? 1 : 0));
      dummy.rotation.set(0, (layer % 2 ? Math.PI / 2 : 0) + (rng() - 0.5) * 0.35, (rng() - 0.5) * 0.15);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      this.sticks.setMatrixAt(i, dummy.matrix);
    }
    this.sticks.count = 0;
    this.sticks.frustumCulled = false;
    this.structure.add(this.dyn(this.sticks));

    // folhinhas voando quando a Manu poda
    this.leaves = new Sparkles(this.structure, { color: '#9ccf5a', count: 18, life: 1.3 });
    this.lastPodas = null;

    // galinhas que vêm do galinheiro quando a Manu chama
    this.hens = HEN_COLORS.slice(HENS_HOME).map((c, i) => {
      const m = createChicken(c);
      m.root.visible = false;
      this.structure.add(this.dyn(m.root));
      return { m, i, state: 'fora', x: 0, z: 0, tx: 0, tz: 0, heading: Math.PI, timer: 0, phase: i * 2, peck: 0, speed: 0.85 + i * 0.12 };
    });

    this.grown = null; // tamanho das árvores (suavizado)
    this.crownK = null; // grossura da copa (suavizada)
    this.layoutKey = '';
  }

  /** Uma árvore: tronco + copa (a copa é um grupo separado para engrossar com a galhada). */
  makeTree(t, i) {
    const k = KINDS[t.kind];
    const root = this.dyn(new THREE.Group());
    root.position.set(t.x, 0, t.z);
    root.rotation.y = i * 1.3;
    this.target.add(root);
    const crown = this.dyn(new THREE.Group());
    crown.position.y = k.crownY;
    root.add(crown);

    const [h, r0, r1, trunkColor] = k.trunk;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 7), mat(trunkColor));
    trunk.position.y = h / 2;
    root.add(trunk);

    if (t.kind === 'banana') {
      // folhas compridas saindo do alto do tronco, caindo para os lados
      // (a inclinação vai direto para a folha, para as sete virarem uma malha só)
      // seis folhas, com um vão em cima do cacho (que fica na direção +x, +z da árvore)
      const pivot = new THREE.Object3D();
      pivot.rotation.order = 'YXZ';
      for (let j = 0; j < 6; j++) {
        pivot.rotation.set(0.35 + (j % 3) * 0.17, BUNCH_DIR + Math.PI / 6 + (j / 6) * Math.PI * 2, 0);
        pivot.updateMatrix();
        const leaf = new THREE.Mesh(leafGeo, mat(j % 2 ? '#5fa83f' : '#4d9636'));
        leaf.position.z = 0.7;
        leaf.updateMatrix();
        leaf.matrix.premultiply(pivot.matrix);
        leaf.matrix.decompose(leaf.position, leaf.quaternion, leaf.scale);
        crown.add(leaf);
      }
      // o cacho sai do alto, se curva para fora e termina no "coração" roxo
      const bx = Math.sin(BUNCH_DIR) * BUNCH_R;
      const bz = Math.cos(BUNCH_DIR) * BUNCH_R;
      const green = mat('#7f8f3f');
      this.pipe(new THREE.Vector3(0, 0.05, 0), new THREE.Vector3(bx * 0.8, 0.12, bz * 0.8), 0.03, green, crown);
      this.pipe(new THREE.Vector3(bx * 0.8, 0.12, bz * 0.8), new THREE.Vector3(bx, -0.85, bz), 0.028, green, crown);
      const heart = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 6), mat('#7a2f4f'));
      heart.rotation.x = Math.PI;
      heart.position.set(bx, -0.95, bz);
      crown.add(heart);
    } else {
      for (const [x, y, z, r, c] of k.crown) {
        const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), mat(c));
        ball.position.set(x, y, z);
        crown.add(ball);
      }
    }
    // cada parte vira uma malha só (menos chamadas de desenho)
    mergeColoredMeshes(crown);
    mergeColoredMeshes(root);
    this.addCircle(t.x, t.z, t.kind === 'manga' ? 0.4 : 0.32);
    return { t, root, crown, crownY: k.crownY, rot: root.rotation.y };
  }

  /** InstancedMesh com uma cópia por ponto (cor de cada ponto, começa sem nenhuma). */
  instanced(geo, material, slots) {
    const mesh = new THREE.InstancedMesh(geo, material, slots.length);
    const c = new THREE.Color();
    slots.forEach((s, i) => mesh.setColorAt(i, c.set(s.color ?? '#ffffff')));
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.userData.noShadow = true;
    this.structure.add(this.dyn(mesh));
    return mesh;
  }

  /** Posição (local do pomar) de um ponto da copa, com a árvore do tamanho de agora. */
  crownPoint(slot, out) {
    const tree = this.trees[slot.tree];
    out.copy(slot.o).multiplyScalar(this.crownK);
    out.y += tree.crownY;
    out.applyAxisAngle(THREE.Object3D.DEFAULT_UP, tree.rot).multiplyScalar(this.grown);
    out.x += tree.t.x;
    out.z += tree.t.z;
    return out;
  }

  /** Recoloca frutas e flores quando a árvore cresce, a copa muda ou a quantidade muda. */
  layout(nFruit, nFlower) {
    const d = new THREE.Object3D();
    const p = new THREE.Vector3();
    const fs = 0.6 + 0.4 * this.grown; // fruta de pé novo é menor
    this.fruitSlots.forEach((s, i) => {
      if (i >= nFruit) return;
      d.position.copy(this.crownPoint(s, p));
      d.rotation.set(s.tilt, i, s.tilt * 0.6);
      d.scale.set(s.scale[0] * fs, s.scale[1] * fs, s.scale[2] * fs);
      d.updateMatrix();
      this.fruits.setMatrixAt(i, d.matrix);
    });
    this.fruits.count = nFruit;
    this.fruits.instanceMatrix.needsUpdate = true;
    this.flowerSlots.forEach((s, i) => {
      if (i >= nFlower) return;
      d.position.copy(this.crownPoint(s, p));
      d.rotation.set(i, i * 0.7, 0);
      d.scale.setScalar(fs);
      d.updateMatrix();
      this.flowers.setMatrixAt(i, d.matrix);
    });
    this.flowers.count = nFlower;
    this.flowers.instanceMatrix.needsUpdate = true;
  }

  /** Lagartas se mexendo nas folhas. */
  wiggle(n) {
    const d = new THREE.Object3D();
    const p = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const s = this.larvaSlots[i];
      d.position.copy(this.crownPoint(s, p));
      const w = Math.sin(this.time * 5 + i * 1.7);
      d.position.y += Math.abs(w) * 0.03;
      d.rotation.set(0, s.yaw + w * 0.25, 0);
      d.scale.set(1 + w * 0.15, 1 - w * 0.08, 1);
      d.updateMatrix();
      this.larvae.setMatrixAt(i, d.matrix);
    }
    this.larvae.count = n;
    this.larvae.instanceMatrix.needsUpdate = true;
  }

  updateStructure(dt, ctx) {
    const m = ctx.module;
    if (!m || m.maturity === undefined) return;

    // as árvores crescem; a copa engrossa com a galhada e afina na poda
    const grownGoal = treeScale(m.maturity);
    const crownGoal = 0.8 + 0.32 * m.galhada;
    this.grown = this.grown === null ? grownGoal : damp(this.grown, grownGoal, 2, dt);
    this.crownK = this.crownK === null ? crownGoal : damp(this.crownK, crownGoal, 3, dt);
    for (const tree of this.trees) {
      tree.root.scale.setScalar(this.grown);
      tree.crown.scale.setScalar(this.crownK);
    }

    // poda: folhinhas voando
    if (this.lastPodas === null) this.lastPodas = m.podas;
    if (m.podas > this.lastPodas) {
      this.lastPodas = m.podas;
      this.leaves.play(0, 2.2 * this.grown, -0.3, 8.5, 3.5);
    }
    this.leaves.update(dt);

    // frutas no pé, flores (mais na primavera) e lagartas
    const nFruit = Math.min(this.fruitSlots.length, Math.floor(m.output.fruta ?? 0));
    const bloom = clamp((m.flor(ctx.sim) - 0.35) / 0.65, 0, 1);
    const nFlower = Math.round(bloom * this.flowerSlots.length);
    const key = `${Math.round(this.grown * 200)}|${Math.round(this.crownK * 200)}|${nFruit}|${nFlower}`;
    if (key !== this.layoutKey) {
      this.layoutKey = key;
      this.layout(nFruit, nFlower);
    }
    const nLarva = m.pragas < 0.3 ? 0 : Math.ceil(((m.pragas - 0.3) / 0.7) * this.larvaSlots.length);
    this.wiggle(Math.min(this.larvaSlots.length, nLarva));

    this.mulch.visible = !!m.adubado;
    this.sticks.count = Math.min(MAX_STICKS, Math.floor(m.output.galhos ?? 0));

    this.updateHens(dt, m.galinhas > 0);
  }

  /** As galinhas chegam pela frente, ciscam perto das árvores e voltam quando o tempo acaba. */
  updateHens(dt, want) {
    for (const h of this.hens) {
      if (want && h.state === 'fora') {
        h.x = HEN_GATE.x + (h.i - 1) * 0.45;
        h.z = HEN_GATE.z + h.i * 0.3;
        h.heading = Math.PI;
        h.m.root.visible = true;
        this.wander(h);
      } else if (!want && h.state !== 'fora' && h.state !== 'saindo') {
        h.state = 'saindo';
        h.tx = HEN_GATE.x + (h.i - 1) * 0.45;
        h.tz = HEN_GATE.z + 0.6;
      }
      if (h.state === 'fora') continue;

      let moving = false;
      if (h.state === 'ciscando') {
        h.timer -= dt;
        h.peck = Math.max(0, Math.sin(this.time * 10 + h.phase));
        if (h.timer <= 0) this.wander(h);
      } else {
        const dx = h.tx - h.x;
        const dz = h.tz - h.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.08) {
          if (h.state === 'saindo') {
            h.state = 'fora';
            h.m.root.visible = false;
            continue;
          }
          h.state = 'ciscando';
          h.timer = 1.5 + Math.random() * 2.5;
        } else {
          const step = Math.min(d, h.speed * (h.state === 'saindo' ? 1.6 : 1) * dt);
          h.x += (dx / d) * step;
          h.z += (dz / d) * step;
          h.heading = dampAngle(h.heading, Math.atan2(dx, dz), 10, dt);
          moving = true;
        }
        h.peck *= 0.85;
      }

      h.phase += dt * (moving ? 14 : 0);
      const mm = h.m;
      mm.root.position.set(h.x, 0.05 + (moving ? Math.abs(Math.sin(h.phase)) * 0.04 : 0), h.z);
      mm.root.rotation.y = h.heading;
      mm.head.rotation.x = h.peck * 0.9;
      mm.body.rotation.x = h.peck * 0.25;
      const swing = moving ? Math.sin(h.phase) * 0.6 : 0;
      mm.legs[0].rotation.x = swing;
      mm.legs[1].rotation.x = -swing;
    }
  }

  /** Próximo lugar para ciscar: perto de uma árvore, que é onde as lagartas caem. */
  wander(h) {
    const t = POMAR_TREES[Math.floor(Math.random() * POMAR_TREES.length)];
    const a = Math.random() * Math.PI * 2;
    const r = 0.6 + Math.random() * 0.9;
    h.state = 'andando';
    h.tx = clamp(t.x + Math.cos(a) * r, HEN_AREA.minX, HEN_AREA.maxX);
    h.tz = clamp(t.z + Math.sin(a) * r, HEN_AREA.minZ, HEN_AREA.maxZ);
  }
}
