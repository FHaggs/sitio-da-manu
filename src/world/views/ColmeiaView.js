// Meliponário: um cavalete coberto com as caixas de jataí (abelha sem ferrão, nativa do Brasil).
// De dia, sem chuva, as abelhas saem pelo canudinho de cera da entrada, sobem por cima do
// telhadinho e voam até as flores: as copas do pomar (atrás do cavalete) e as florzinhas do mato
// na frente. Cada colmeia dividida ganha uma caixa nova no cavalete, e os potes de mel ficam no
// banquinho da frente. A Manu mexe nas caixas por trás: na frente da entrada é o caminho das abelhas.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BuildableView } from './BuildableView.js';
import { mat, colorize, signTexture } from '../materials.js';
import { Sparkles } from './effects.js';
import { MODULE_BY_ID } from '../../config/modules.js';
import { localToWorld } from '../../config/world.js';
import { heightAt } from '../Terrain.js';
import { POMAR_TREES, treeScale } from './PomarView.js';

const SHELF = { y: 0.78, z: -0.15, w: 3.1, d: 0.62 }; // tábua do cavalete
const ROOF_Y = 1.95; // meio do telhadinho (mais baixo na frente)
const BOX = { w: 0.52, h: 0.34, d: 0.42 };
const BOX_X = [-0.95, 0, 0.95]; // uma caixa por colmeia
const BENCH = { x: 1.2, z: 0.72, y: 0.42 }; // banquinho com os potes de mel
const MAX_JARS = 6;
const WILD = [
  [-1.6, 0.8, '#f2c230'],
  [-1.65, -0.85, '#9b6bd1'],
  [1.7, -0.85, '#ffffff'],
  [-0.6, 0.9, '#f28bb3'],
  [0.35, 0.95, '#f2c230'],
  [1.75, 0.3, '#9b6bd1'],
]; // florzinhas do mato em volta (as abelhas visitam as da frente)
const FRONT_WILD = WILD.filter(([, z]) => z > 0);
const BEES_PER_BOX = 7; // uma fica de guarda na entrada, as outras vão buscar néctar
const FLY_SPEED = 2.4;

/** Abelhinha: corpo amarelo com listra, cabeça escura e asas claras (bem maior que a de verdade). */
function beeGeometry() {
  const body = new THREE.SphereGeometry(0.045, 7, 5).scale(1, 0.95, 1.5);
  const band = new THREE.CylinderGeometry(0.047, 0.047, 0.025, 8).rotateX(Math.PI / 2).translate(0, 0, -0.015);
  const head = new THREE.SphereGeometry(0.03, 6, 4).translate(0, 0.005, 0.07);
  const wing = (s) => new THREE.PlaneGeometry(0.075, 0.042).rotateX(-Math.PI / 2).rotateZ(s * 0.35).translate(s * 0.045, 0.05, -0.005);
  return mergeGeometries([
    colorize(body, '#f2b632'),
    colorize(band, '#2b2118'),
    colorize(head, '#2b2118'),
    colorize(wing(1), '#e8f4ff'),
    colorize(wing(-1), '#e8f4ff'),
  ]);
}

/** Potinho de mel com tampa de pano. */
function jarGeometry() {
  return mergeGeometries([
    colorize(new THREE.CylinderGeometry(0.06, 0.065, 0.13, 8).translate(0, 0.065, 0), '#e39a14'),
    colorize(new THREE.CylinderGeometry(0.068, 0.068, 0.03, 8).translate(0, 0.14, 0), '#efe2c4'),
  ]);
}

const vertexMat = (opts = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.6, side: THREE.DoubleSide, ...opts });

export class ColmeiaView extends BuildableView {
  buildStructure() {
    const wood = mat('#9a6a3e');
    const woodDark = mat('#7a4f2b');

    // cavalete: quatro esteios que seguram a tábua e o telhadinho
    for (const x of [-1.45, 1.45]) {
      this.box(0.08, ROOF_Y + 0.08, 0.08, woodDark, x, (ROOF_Y + 0.08) / 2, SHELF.z - 0.25);
      this.box(0.08, ROOF_Y - 0.1, 0.08, woodDark, x, (ROOF_Y - 0.1) / 2, SHELF.z + 0.25);
    }
    this.box(SHELF.w, 0.06, SHELF.d, wood, 0, SHELF.y, SHELF.z);
    this.box(SHELF.w, 0.05, 0.05, woodDark, 0, 0.3, SHELF.z - 0.25);
    const roof = this.box(3.5, 0.06, 1.1, mat('#b5562f'), 0, ROOF_Y, SHELF.z);
    roof.rotation.x = 0.33;
    for (let i = 0; i < 6; i++) {
      const ridge = this.box(0.04, 0.04, 1.12, mat('#9c4626'), -1.5 + i * 0.6, ROOF_Y + 0.035, SHELF.z);
      ridge.rotation.x = 0.33;
    }
    // plaquinha na frente do telhado
    const sign = signTexture(['Meliponário'], { w: 512, h: 112, sizes: [64], bg: '#3f7d3a' });
    this.box(2.98, 0.06, 0.06, woodDark, 0, ROOF_Y - 0.18, SHELF.z + 0.27);
    this.box(1.3, 0.26, 0.04, woodDark, 0, ROOF_Y - 0.33, SHELF.z + 0.32);
    this.add(new THREE.Mesh(new THREE.PlaneGeometry(1.22, 0.2), new THREE.MeshStandardMaterial({ map: sign, roughness: 0.9 })), 0, ROOF_Y - 0.33, SHELF.z + 0.345);

    // caixas de jataí (a primeira já vem com o vizinho; as outras aparecem quando a Manu divide)
    const boxY = SHELF.y + 0.03 + BOX.h / 2;
    this.boxes = BOX_X.map((x) =>
      this.extra(() => {
        this.box(BOX.w, BOX.h, BOX.d, mat('#d4a062'), x, boxY, SHELF.z);
        this.box(BOX.w + 0.06, 0.05, BOX.d + 0.06, wood, x, boxY + BOX.h / 2 + 0.025, SHELF.z);
        this.box(0.22, 0.035, 0.03, woodDark, x, boxY + 0.08, SHELF.z + BOX.d / 2 + 0.01);
        // canudinho de cera na entrada (as jataís fazem um tubinho na porta da caixa)
        const tube = this.cyl(0.022, 0.032, 0.1, 6, mat('#e9c46a'), x, boxY - 0.06, SHELF.z + BOX.d / 2 + 0.045);
        tube.rotation.x = Math.PI / 2;
      }),
    );
    this.entrances = BOX_X.map((x) => new THREE.Vector3(x, boxY - 0.06, SHELF.z + BOX.d / 2 + 0.12));

    // banquinho com os potes de mel
    this.box(0.78, 0.05, 0.44, wood, BENCH.x, BENCH.y, BENCH.z);
    for (const dx of [-0.33, 0.33]) for (const dz of [-0.17, 0.17]) this.box(0.05, BENCH.y, 0.05, woodDark, BENCH.x + dx, BENCH.y / 2, BENCH.z + dz);
    this.jars = new THREE.InstancedMesh(jarGeometry(), vertexMat({ roughness: 0.35 }), MAX_JARS);
    const d = new THREE.Object3D();
    for (let i = 0; i < MAX_JARS; i++) {
      d.position.set(BENCH.x - 0.24 + (i % 3) * 0.24, BENCH.y + 0.025, BENCH.z - 0.1 + Math.floor(i / 3) * 0.2);
      d.updateMatrix();
      this.jars.setMatrixAt(i, d.matrix);
    }
    this.jars.count = 0;
    this.jars.frustumCulled = false;
    this.structure.add(this.dyn(this.jars));

    // florzinhas do mato
    for (const [x, z, c] of WILD) {
      for (let k = 0; k < 4; k++) {
        const a = k * 1.9 + x;
        const r = k ? 0.13 : 0;
        const h = 0.22 + (k % 2) * 0.08;
        this.cyl(0.012, 0.012, h, 4, mat('#5f9a3a'), x + Math.cos(a) * r, h / 2, z + Math.sin(a) * r);
        this.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.055, 0), mat(c)), x + Math.cos(a) * r, h + 0.02, z + Math.sin(a) * r);
      }
    }

    // abelhas
    this.bees = [];
    BOX_X.forEach((_, hive) => {
      for (let k = 0; k < BEES_PER_BOX; k++) {
        this.bees.push({
          hive,
          guard: k === 0,
          state: 'casa',
          wait: Math.random() * 4,
          t: 0,
          dur: 1,
          p0: new THREE.Vector3(),
          c1: new THREE.Vector3(),
          c2: new THREE.Vector3(),
          p3: new THREE.Vector3(),
          pos: new THREE.Vector3(),
          phase: Math.random() * 6,
          yaw: 0,
        });
      }
    });
    this.beeMesh = new THREE.InstancedMesh(beeGeometry(), vertexMat({ roughness: 0.5 }), this.bees.length);
    this.beeMesh.count = 0;
    this.beeMesh.frustumCulled = false; // elas voam para longe da caixa
    this.beeMesh.userData.noShadow = true;
    this.structure.add(this.dyn(this.beeMesh));

    this.split = new Sparkles(this.structure, { color: '#ffd54a', count: 12, life: 1.1 });
    this.lastColonies = null;

    // flores do pomar vistas daqui (o pomar é outro módulo: converte as copas para cá)
    this.pomarDef = MODULE_BY_ID.pomar;
    this.pomarY = this.pomarDef ? heightAt(this.pomarDef.position[0], this.pomarDef.position[1]) : 0;

    this.addBox(0, SHELF.z, SHELF.w + 0.1, 0.7);
    this.addBox(BENCH.x, BENCH.z, 0.82, 0.48);
  }

  /** Ponto do mundo (x, y, z) para as coordenadas locais do meliponário. */
  toLocal(wx, wy, wz, out) {
    const r = this.def.rotation ?? 0;
    const c = Math.cos(r);
    const s = Math.sin(r);
    const dx = wx - this.def.position[0];
    const dz = wz - this.def.position[1];
    return out.set(c * dx - s * dz, wy - this.baseY, s * dx + c * dz);
  }

  /** Uma flor para visitar: numa copa do pomar (se tiver) ou no mato em volta. */
  pickFlower(out, pomar) {
    if (pomar && this.pomarDef && Math.random() < 0.75) {
      const t = POMAR_TREES[Math.floor(Math.random() * POMAR_TREES.length)];
      const g = treeScale(pomar.maturity);
      const a = Math.random() * Math.PI * 2;
      const up = 0.15 + Math.random() * 0.6;
      const r = t.r * g * 0.95;
      const lx = t.x + Math.cos(a) * Math.cos(up) * r;
      const lz = t.z + Math.sin(a) * Math.cos(up) * r;
      const w = localToWorld(this.pomarDef, lx, lz);
      return this.toLocal(w.x, this.pomarY + t.crownY * g + Math.sin(up) * r, w.z, out);
    }
    const [x, z] = FRONT_WILD[Math.floor(Math.random() * FRONT_WILD.length)];
    return out.set(x + (Math.random() - 0.5) * 0.2, 0.34, z + (Math.random() - 0.5) * 0.2);
  }

  /**
   * Voo em curva (cúbica) de `from` até `to`. Do lado da caixa a curva passa na frente do
   * canudinho e bem alto, para a abelha sair (ou chegar) pela entrada sem atravessar o telhadinho.
   */
  fly(b, from, to, saindo) {
    b.p0.copy(from);
    b.p3.copy(to);
    b.pos.copy(from);
    const dist = from.distanceTo(to);
    const lift = 0.8 + dist * 0.1;
    const box = saindo ? from : to;
    const flower = saindo ? to : from;
    const nearBox = saindo ? b.c1 : b.c2;
    const nearFlower = saindo ? b.c2 : b.c1;
    nearBox.set(box.x + (Math.random() - 0.5) * 0.5, box.y + 2.0, box.z + 1.6);
    nearFlower.set(flower.x + (Math.random() - 0.5) * 0.6, flower.y + lift, flower.z + (Math.random() - 0.5) * 0.6);
    b.t = 0;
    b.dur = Math.min(6, Math.max(0.9, dist / FLY_SPEED));
  }

  updateStructure(dt, ctx) {
    const m = ctx.module;
    if (!m || m.colonies === undefined) return;
    const colonies = Math.min(BOX_X.length, m.colonies);
    this.boxes.forEach((g, i) => (g.visible = i < colonies));
    this.jars.count = Math.min(MAX_JARS, Math.floor(m.output.mel ?? 0));

    // colmeia dividida: brilhinho na caixa nova
    if (this.lastColonies === null) this.lastColonies = colonies;
    if (colonies > this.lastColonies) {
      const e = this.entrances[colonies - 1];
      this.split.play(e.x, e.y + 0.2, e.z - 0.2, 0.5, 0.4);
    }
    this.lastColonies = colonies;
    this.split.update(dt);

    const pomar = ctx.sim?.isBuilt('pomar') ? ctx.sim.modules.get('pomar') : null;
    const flying = !!m.flying;
    const d = new THREE.Object3D();
    let n = 0;
    for (const b of this.bees) {
      if (b.hive >= colonies) continue;
      const home = this.entrances[b.hive];
      if (b.guard) {
        // a guarda fica voando na frente do canudinho
        if (!flying) continue;
        b.pos.set(home.x + Math.sin(this.time * 2.1 + b.phase) * 0.12, home.y + 0.06 + Math.sin(this.time * 3.3 + b.phase) * 0.04, home.z + 0.12 + Math.cos(this.time * 2.1 + b.phase) * 0.06);
        b.yaw = Math.sin(this.time * 1.3 + b.phase) * 0.8;
      } else if (b.state === 'casa') {
        if (!flying) continue;
        b.wait -= dt;
        if (b.wait > 0) continue;
        b.state = 'indo';
        this.fly(b, home, this.pickFlower(new THREE.Vector3(), pomar), true);
      } else if (b.state === 'flor') {
        b.wait -= dt;
        b.pos.set(b.p3.x + Math.sin(this.time * 3 + b.phase) * 0.15, b.p3.y + Math.sin(this.time * 5 + b.phase) * 0.06, b.p3.z + Math.cos(this.time * 3 + b.phase) * 0.15);
        b.yaw += dt * 3;
        if (b.wait <= 0 || !flying) {
          b.state = 'voltando';
          this.fly(b, b.pos, home, false);
        }
      } else {
        // indo ou voltando: curva com um zum-zum de leve
        if (!flying && b.state === 'indo') {
          b.state = 'voltando';
          this.fly(b, b.pos, home, false);
        }
        b.t = Math.min(1, b.t + dt / b.dur);
        const t = b.t;
        const u = 1 - t;
        const k0 = u * u * u;
        const k1 = 3 * u * u * t;
        const k2 = 3 * u * t * t;
        const k3 = t * t * t;
        const x = k0 * b.p0.x + k1 * b.c1.x + k2 * b.c2.x + k3 * b.p3.x;
        const z = k0 * b.p0.z + k1 * b.c1.z + k2 * b.c2.z + k3 * b.p3.z;
        const y = k0 * b.p0.y + k1 * b.c1.y + k2 * b.c2.y + k3 * b.p3.y;
        const dx = x - b.pos.x;
        const dz = z - b.pos.z;
        if (dx * dx + dz * dz > 1e-6) b.yaw = Math.atan2(dx, dz);
        b.pos.set(x, y + Math.sin(this.time * 9 + b.phase) * 0.03, z);
        if (t >= 1) {
          if (b.state === 'indo') {
            b.state = 'flor';
            b.wait = 1.5 + Math.random() * 2.5;
          } else {
            b.state = 'casa';
            b.wait = 0.5 + Math.random() * 3;
            continue;
          }
        }
      }
      d.position.copy(b.pos);
      d.rotation.set(0, b.yaw, 0);
      d.scale.setScalar(1 + Math.sin(this.time * 40 + b.phase) * 0.06);
      d.updateMatrix();
      this.beeMesh.setMatrixAt(n++, d.matrix);
    }
    this.beeMesh.count = n;
    this.beeMesh.instanceMatrix.needsUpdate = true;
  }
}
