// Biodigestor tubular: uma bolsa de lona preta deitada numa vala, que estufa conforme
// enche de gás. Numa ponta fica a caixa de entrada (esterco + água), na outra a caixa
// de saída com o biofertilizante. Um cano leva o gás para a cozinha, passando pelo
// manômetro; o queimador acende quando sobra gás.
import * as THREE from 'three';
import { BuildableView } from './BuildableView.js';
import { mat, uniqueMat } from '../materials.js';
import { clamp, damp } from '../../utils/math.js';

const BAG = { len: 3.3, r: 0.62, z: -0.25 };
const INLET = { x: -2.25, z: -0.25 };
const OUTLET = { x: 2.25, z: -0.25 };
const FLARE = { x: 1.55, z: 0.95 };

export class BiodigestorView extends BuildableView {
  buildStructure() {
    const earth = mat('#8a6644');
    const concrete = mat('#cfc8b8');
    const pvc = mat('#e9e4d8', { roughness: 0.6 });
    const metal = mat('#9aa3a8', { metalness: 0.4, roughness: 0.5 });

    // vala com bordas de terra batida
    this.box(BAG.len + 0.5, 0.1, 1.7, mat('#4b3a2a'), 0, 0.03, BAG.z);
    this.box(BAG.len + 0.9, 0.22, 0.22, earth, 0, 0.11, BAG.z - 0.95);
    this.box(BAG.len + 0.9, 0.22, 0.22, earth, 0, 0.11, BAG.z + 0.95);

    // a bolsa: um tubo com as pontas arredondadas, que estufa com o gás
    this.bag = new THREE.Group();
    const bagMat = mat('#2b2d30', { roughness: 0.55 });
    const mid = BAG.len - 2 * BAG.r; // parte reta, entre as duas pontas redondas
    const body = new THREE.Mesh(new THREE.CylinderGeometry(BAG.r, BAG.r, mid, 16, 1, true), bagMat);
    body.rotation.z = Math.PI / 2;
    const capA = new THREE.Mesh(new THREE.SphereGeometry(BAG.r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), bagMat);
    capA.rotation.z = Math.PI / 2;
    capA.position.x = -mid / 2;
    const capB = capA.clone();
    capB.rotation.z = -Math.PI / 2;
    capB.position.x = mid / 2;
    // faixa de amarração e a saída de gás no alto
    const band = new THREE.Mesh(new THREE.TorusGeometry(BAG.r + 0.01, 0.025, 4, 20), mat('#6d6f72'));
    band.rotation.y = Math.PI / 2;
    this.bag.add(body, capA, capB, band);
    for (const o of this.bag.children) o.userData.dynamic = true;
    this.dyn(this.add(this.bag, 0, 0.05, BAG.z));
    this.bagK = 0.5;

    // saída de gás em cima da bolsa (sobe e desce junto quando ela estufa)
    this.valve = this.dyn(this.cyl(0.05, 0.05, 0.3, 8, pvc, 0.3, 0.6, BAG.z));

    // caixa de entrada: concreto com o esterco + água
    this.box(0.9, 0.55, 0.9, concrete, INLET.x, 0.27, INLET.z);
    this.box(0.7, 0.04, 0.7, mat('#3b2b1e'), INLET.x, 0.5, INLET.z);
    this.inletMix = this.dyn(this.box(0.68, 0.05, 0.68, uniqueMat('#6b4a2b'), INLET.x, 0.35, INLET.z));
    this.pipe(new THREE.Vector3(INLET.x + 0.35, 0.2, INLET.z), new THREE.Vector3(-BAG.len / 2 + 0.15, 0.3, BAG.z), 0.07, pvc);
    // pá encostada e o balde de esterco
    const shovel = this.box(0.05, 1.1, 0.05, mat('#8a5a35'), INLET.x - 0.6, 0.55, INLET.z + 0.55);
    shovel.rotation.z = 0.25;
    this.box(0.22, 0.04, 0.3, metal, INLET.x - 0.73, 0.06, INLET.z + 0.55);

    // caixa de saída com o biofertilizante
    this.box(0.9, 0.5, 0.9, concrete, OUTLET.x, 0.25, OUTLET.z);
    this.box(0.7, 0.04, 0.7, mat('#26301f'), OUTLET.x, 0.47, OUTLET.z);
    this.bioMat = uniqueMat('#4f6b2c', { roughness: 0.25 });
    this.outletLiquid = this.dyn(this.box(0.68, 0.05, 0.68, this.bioMat, OUTLET.x, 0.2, OUTLET.z));
    this.pipe(new THREE.Vector3(BAG.len / 2 - 0.15, 0.25, BAG.z), new THREE.Vector3(OUTLET.x - 0.35, 0.25, OUTLET.z), 0.07, pvc);
    // regador de biofertilizante ao lado
    this.cyl(0.14, 0.16, 0.28, 10, mat('#4e9a3e'), OUTLET.x + 0.05, 0.14, OUTLET.z + 0.75);
    this.pipe(new THREE.Vector3(OUTLET.x + 0.15, 0.16, OUTLET.z + 0.75), new THREE.Vector3(OUTLET.x + 0.45, 0.36, OUTLET.z + 0.75), 0.03, mat('#4e9a3e'));

    // cano do gás: sai da bolsa, passa pelo registro e pelo manômetro e some no chão
    // rumo à cozinha; um desvio leva o que sobra para o queimador
    const gasPipe = mat('#f0c419', { roughness: 0.6 });
    this.pipe(new THREE.Vector3(0.3, 0.7, BAG.z), new THREE.Vector3(0.3, 1.25, BAG.z), 0.035, gasPipe);
    this.pipe(new THREE.Vector3(0.3, 1.25, BAG.z), new THREE.Vector3(0.3, 1.25, 0.95), 0.035, gasPipe);
    this.pipe(new THREE.Vector3(0.3, 1.25, 0.95), new THREE.Vector3(0.3, 0.0, 0.95), 0.035, gasPipe);
    this.pipe(new THREE.Vector3(0.3, 0.75, 0.95), new THREE.Vector3(FLARE.x, 0.75, FLARE.z), 0.03, gasPipe);
    this.box(0.18, 0.05, 0.07, mat('#d9452b'), 0.3, 1.12, BAG.z); // registro
    const dial = this.cyl(0.15, 0.15, 0.06, 16, mat('#f4f1e8'), 0.3, 1.05, 1.02);
    dial.rotation.x = Math.PI / 2;
    const rim = this.cyl(0.17, 0.17, 0.05, 16, metal, 0.3, 1.05, 0.99);
    rim.rotation.x = Math.PI / 2;
    this.needle = this.dyn(this.box(0.02, 0.12, 0.01, mat('#c0392b'), 0.3, 1.05, 1.06));
    this.needle.geometry.translate(0, 0.05, 0);

    // queimador: um canudinho de metal com a chama do gás que sobra
    this.cyl(0.04, 0.05, 1.2, 8, metal, FLARE.x, 0.6, FLARE.z);
    this.cyl(0.09, 0.06, 0.12, 8, metal, FLARE.x, 1.22, FLARE.z);
    this.flame = new THREE.Group();
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 8), new THREE.MeshBasicMaterial({ color: '#ff9a2e', transparent: true, opacity: 0.85 }));
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.24, 8), new THREE.MeshBasicMaterial({ color: '#5fb7ff', transparent: true, opacity: 0.9 }));
    outer.position.y = 0.21;
    inner.position.y = 0.1;
    this.flame.add(outer, inner);
    for (const o of this.flame.children) {
      o.userData.dynamic = true;
      o.userData.noShadow = true;
    }
    this.dyn(this.add(this.flame, FLARE.x, 1.28, FLARE.z));
    this.flame.visible = false;

    // automações da feira (cada uma aparece depois de comprada)
    const pvcWhite = mat('#f1efe8', { roughness: 0.6 });
    this.bica = this.extra(() => {
      // cano de água que vem da cisterna e despeja na caixa de entrada
      const x = INLET.x - 0.15;
      const z = INLET.z - 0.62;
      this.pipe(new THREE.Vector3(x, 0, z), new THREE.Vector3(x, 0.85, z), 0.05, pvcWhite);
      this.pipe(new THREE.Vector3(x, 0.85, z), new THREE.Vector3(x, 0.85, INLET.z - 0.15), 0.05, pvcWhite);
      this.box(0.16, 0.05, 0.05, mat('#2f6fd0'), x, 0.92, INLET.z - 0.32);
    });
    this.rampa = this.extra(() => {
      // cocho alto com uma rampa de tábuas que desce até a caixa de entrada
      const hx = INLET.x - 1.25;
      this.box(0.7, 0.35, 0.6, mat('#8a5a35'), hx, 1.0, INLET.z);
      for (const dz of [-0.24, 0.24]) this.box(0.08, 1.0, 0.08, mat('#6d4426'), hx, 0.5, INLET.z + dz);
      const len = Math.hypot(0.85, 0.42);
      const ramp = this.box(len, 0.05, 0.42, mat('#a8743f'), hx + 0.65, 0.82, INLET.z);
      ramp.rotation.z = -Math.atan2(0.42, 0.85);
      for (const dz of [-0.21, 0.21]) {
        const side = this.box(len, 0.12, 0.03, mat('#8a5a35'), hx + 0.65, 0.88, INLET.z + dz);
        side.rotation.z = -Math.atan2(0.42, 0.85);
      }
      this.box(0.5, 0.06, 0.4, mat('#6b4a2b'), hx, 1.19, INLET.z); // esterco no cocho
    });
    this.canoBio = this.extra(() => {
      // cano verde que sai da caixa de biofertilizante e vai enterrado até a horta e a roça
      const y = 0.32;
      this.pipe(new THREE.Vector3(OUTLET.x, y, OUTLET.z - 0.4), new THREE.Vector3(OUTLET.x, y, OUTLET.z - 0.95), 0.05, mat('#3f8f3a'));
      this.pipe(new THREE.Vector3(OUTLET.x, y, OUTLET.z - 0.95), new THREE.Vector3(OUTLET.x, -0.1, OUTLET.z - 0.95), 0.05, mat('#3f8f3a'));
      this.box(0.14, 0.06, 0.06, mat('#d9452b'), OUTLET.x, y + 0.08, OUTLET.z - 0.7);
    });

    this.addBox(0, BAG.z, BAG.len + 0.9, 2.1);
    this.addBox(INLET.x, INLET.z, 0.95, 0.95);
    this.addBox(OUTLET.x, OUTLET.z, 0.95, 0.95);
    this.addCircle(FLARE.x, FLARE.z, 0.2);
    this.addCircle(0.3, 0.95, 0.15);
  }

  updateStructure(dt, ctx) {
    const m = ctx.module;
    if (!m || m.gas === undefined) return;
    const fill = clamp(m.gas / m.gasCap, 0, 1);
    this.bagK = damp(this.bagK, fill, 2, dt);
    // a bolsa respira devagarinho enquanto fermenta
    const breathe = m.state === 'ativo' ? Math.sin(this.time * 1.3) * 0.02 : 0;
    const has = (id) => !!ctx.sim?.owned?.has(id);
    this.bica.visible = has('bica-biodigestor');
    this.rampa.visible = has('rampa-esterco');
    this.canoBio.visible = has('cano-biofert');
    const big = has('bolsa-maior') ? 1.12 : 1; // bolsa maior (melhoria da feira)
    const sy = (0.55 + 0.5 * this.bagK + breathe) * big;
    const sz = (0.92 + 0.12 * this.bagK) * big;
    this.bag.scale.set(1, sy, sz);
    const top = 0.05 + BAG.r * sy;
    this.valve.position.y = top + 0.12;
    this.needle.rotation.z = 1.2 - this.bagK * 2.4;

    // nível nas caixas
    const mix = Math.min(m.store.esterco ?? 0, 10) / 10;
    this.inletMix.position.y = 0.12 + 0.36 * mix;
    this.inletMix.visible = (m.store.esterco ?? 0) + (m.store.agua ?? 0) > 0;
    this.inletMix.material.color.set(m.store.agua >= 1 ? '#6b4a2b' : '#7a5a35');
    const bf = (m.output.biofertilizante ?? 0) / m.def.outputs.biofertilizante.cap;
    this.outletLiquid.position.y = 0.08 + 0.36 * bf;
    this.outletLiquid.visible = bf > 0;

    // chama do queimador (tremendo) quando sobra gás
    const on = m.flare > 0;
    this.flame.visible = on;
    if (on) this.flame.scale.set(1, 1 + Math.sin(this.time * 23) * 0.12 + Math.sin(this.time * 37) * 0.08, 1);
  }
}
