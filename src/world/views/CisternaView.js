// Cisterna de placas ao lado da casa: a calha do telhado desce por um cano até a tampa.
// Na frente, uma régua mostra o nível da água, a torneira enche o balde da Manu e,
// depois do painel solar, uma bombinha verde leva a água para a horta.
import * as THREE from 'three';
import { BuildableView } from './BuildableView.js';
import { mat, uniqueMat } from '../materials.js';
import { clamp, damp } from '../../utils/math.js';

const C = { x: 0, z: -0.3, r: 1.3, h: 1.5 }; // corpo da cisterna
const GAUGE = { x: 0.52, h: 1.05, y: 0.25 }; // régua do nível
const TANK = { x: 1.75, z: -1.65 }; // caixa d'água extra (melhoria da feira)

export class CisternaView extends BuildableView {
  buildStructure() {
    const concrete = mat('#e7e2d6');
    const seam = mat('#cbc4b4');
    const metal = mat('#9aa3a8', { metalness: 0.4, roughness: 0.5 });

    // corpo de placas, com as emendas aparecendo
    this.cyl(C.r + 0.15, C.r + 0.2, 0.12, 22, mat('#bdb6a6'), C.x, 0.06, C.z);
    this.cyl(C.r, C.r + 0.05, C.h, 22, concrete, C.x, C.h / 2, C.z);
    for (const y of [0.42, 0.84, 1.26]) {
      const ring = this.add(new THREE.Mesh(new THREE.TorusGeometry(C.r + 0.02, 0.022, 4, 28), seam), C.x, y, C.z);
      ring.rotation.x = Math.PI / 2;
    }
    // tampa em cone com a tampinha de inspeção
    this.cyl(0.3, C.r + 0.08, 0.42, 22, mat('#d8d2c4'), C.x, C.h + 0.21, C.z);
    this.cyl(0.33, 0.33, 0.08, 14, metal, C.x, C.h + 0.46, C.z);

    // cano da calha do telhado da casa até a tampa (com um esteio no meio)
    const from = new THREE.Vector3(-3.95, 3.05, 0);
    const elbow = new THREE.Vector3(-0.8, 1.98, -0.24);
    this.pipe(from, elbow, 0.065, metal);
    this.pipe(elbow, new THREE.Vector3(-0.8, 1.66, -0.24), 0.065, metal);
    this.box(0.1, 2.45, 0.1, mat('#8a5a35'), -2.45, 1.22, -0.05);

    // régua do nível da água (presa na frente)
    const gz = C.z + Math.sqrt(C.r * C.r - GAUGE.x * GAUGE.x) + 0.04;
    this.box(0.26, GAUGE.h + 0.16, 0.04, mat('#f4f1e8'), GAUGE.x, GAUGE.y + GAUGE.h / 2, gz);
    this.box(0.1, GAUGE.h, 0.045, mat('#3d4a52'), GAUGE.x, GAUGE.y + GAUGE.h / 2, gz + 0.005);
    for (let i = 1; i < 4; i++) this.box(0.06, 0.015, 0.05, mat('#3d4a52'), GAUGE.x + 0.09, GAUGE.y + (GAUGE.h * i) / 4, gz + 0.006);
    this.level = this.dyn(this.box(0.08, 1, 0.05, mat('#3b8fd6', { roughness: 0.3 }), GAUGE.x, GAUGE.y, gz + 0.01));
    this.levelK = 0.3;

    // torneira e o balde da Manu
    const tz = C.z + Math.sqrt(C.r * C.r - 0.55 * 0.55);
    this.pipe(new THREE.Vector3(-0.55, 0.42, tz - 0.05), new THREE.Vector3(-0.55, 0.42, tz + 0.18), 0.04, metal);
    this.cyl(0.03, 0.03, 0.12, 6, metal, -0.55, 0.36, tz + 0.18);
    this.box(0.14, 0.03, 0.03, mat('#c0392b'), -0.55, 0.47, tz + 0.12);
    this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.3, 12, 1, true), mat('#3f7fb8', { side: THREE.DoubleSide })), -0.55, 0.15, tz + 0.32);
    this.cyl(0.16, 0.16, 0.02, 12, mat('#3f7fb8'), -0.55, 0.01, tz + 0.32);
    this.bucketWater = this.dyn(this.cyl(0.185, 0.185, 0.02, 12, mat('#5aa9d6', { roughness: 0.2 }), -0.55, 0.24, tz + 0.32));

    // bomba solar (só aparece depois do painel): caixinha verde com luz e a mangueira
    this.pumpGroup = this.dyn(new THREE.Group());
    this.add(this.pumpGroup, 1.35, 0, 0.75);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.34), mat('#3f8f4f'));
    body.position.y = 0.2;
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.38), mat('#2f6f3d'));
    top.position.y = 0.39;
    this.led = uniqueMat('#2b3b2b', { emissive: '#3dff6a', emissiveIntensity: 0 });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), this.led);
    led.position.set(0.1, 0.3, 0.175);
    this.pumpGroup.add(body, top, led);
    const hose = this.pipe(new THREE.Vector3(-0.2, 0.15, 0), new THREE.Vector3(-0.62, 0.15, -0.5), 0.035, mat('#222222'), this.pumpGroup);
    const hose2 = this.pipe(new THREE.Vector3(0.2, 0.1, 0), new THREE.Vector3(0.45, 0.02, 0.4), 0.035, mat('#222222'), this.pumpGroup);
    for (const o of [body, top, hose, hose2]) o.castShadow = true;

    // caixa d'água extra, ligada na cisterna por um cano (só depois de comprar na feira)
    this.extraTank = this.extra(() => {
      this.box(1.45, 0.12, 1.45, mat('#bdb6a6'), TANK.x, 0.06, TANK.z);
      this.cyl(0.62, 0.55, 1.0, 16, mat('#3d7fc4'), TANK.x, 0.62, TANK.z);
      this.cyl(0.66, 0.66, 0.08, 16, mat('#2f6aa8'), TANK.x, 1.15, TANK.z);
      this.cyl(0.24, 0.24, 0.08, 12, mat('#2f6aa8'), TANK.x, 1.22, TANK.z);
      this.pipe(new THREE.Vector3(TANK.x - 0.45, 0.3, TANK.z + 0.35), new THREE.Vector3(C.x + 0.95, 0.3, C.z - 0.85), 0.05, metal);
    });
    this.tankCollider = this.colliders.length;
    this.addCircle(TANK.x, TANK.z, 0.7);

    this.addCircle(C.x, C.z, C.r + 0.25);
    this.addCircle(-0.55, tz + 0.32, 0.25);
    this.addCircle(1.35, 0.75, 0.3);
    this.addCircle(-2.45, -0.05, 0.15);
  }

  updateStructure(dt, ctx) {
    const m = ctx.module;
    if (!m || m.cap === undefined) return;
    const k = clamp(m.output.agua / m.cap, 0, 1);
    this.levelK = damp(this.levelK, k, 2.5, dt);
    const h = Math.max(0.01, this.levelK * GAUGE.h);
    this.level.scale.y = h;
    this.level.position.y = GAUGE.y + h / 2;
    this.bucketWater.visible = m.output.agua >= 1;

    const extra = !!ctx.sim?.owned?.has('cisterna-maior');
    this.extraTank.visible = extra;
    this.colliders[this.tankCollider].off = !extra;

    const solar = !!ctx.sim?.isBuilt('painel');
    this.pumpGroup.visible = solar;
    if (solar) this.led.emissiveIntensity = m.pumping > 0 ? 1.5 + Math.sin(this.time * 18) * 1.2 : 0.25;
  }
}
