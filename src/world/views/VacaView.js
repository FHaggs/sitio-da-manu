// Curral da Mimosa: cerca de madeira, abrigo com cama de palha, cocho de capim,
// bebedouro, balde de leite e o monte de esterco. A Mimosa pasteia pelo curral,
// vai ao cocho quando come e deita no abrigo à noite.
import * as THREE from 'three';
import { BuildableView } from './BuildableView.js';
import { mat, signTexture } from '../materials.js';
import { createCow, animateCow } from '../models/cow.js';
import { clamp, damp, dampAngle } from '../../utils/math.js';

const FENCE = { minX: -3.45, maxX: 3.45, minZ: -3.85, maxZ: 3.85 };
const GATE = { from: 0.9, to: 2.3 }; // portão na frente (lado +z)
const TROUGH = { x: -1.6, z: 3.3 }; // cocho
const SHED = { minX: -3.35, maxX: 0.75, minZ: -3.75, maxZ: -1.45 }; // abrigo
const BED = { x: -1.3, z: -2.55, heading: Math.PI / 2 }; // onde ela deita
const EAT = { x: -1.6, z: 2.0 }; // onde ela fica para comer no cocho
const ROAM = { minX: -2.7, maxX: 1.7, minZ: -0.9, maxZ: 2.6 }; // onde ela passeia
const MOUND = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);

export class VacaView extends BuildableView {
  buildStructure() {
    const wood = mat('#8a5a35');
    const woodLight = mat('#a77a48');

    // chão de terra batida
    const ground = this.add(
      new THREE.Mesh(
        new THREE.PlaneGeometry(FENCE.maxX - FENCE.minX, FENCE.maxZ - FENCE.minZ),
        mat('#b9a46c', { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
      ),
      0,
      0.04,
      0,
    );
    ground.rotation.x = -Math.PI / 2;
    ground.userData.noShadow = true;

    // cerca: postes e duas tábuas, com um portão na frente
    const sides = [
      [FENCE.minX, FENCE.maxZ, GATE.from, FENCE.maxZ],
      [GATE.to, FENCE.maxZ, FENCE.maxX, FENCE.maxZ],
      [FENCE.maxX, FENCE.maxZ, FENCE.maxX, FENCE.minZ],
      [FENCE.maxX, FENCE.minZ, FENCE.minX, FENCE.minZ],
      [FENCE.minX, FENCE.minZ, FENCE.minX, FENCE.maxZ],
    ];
    for (const [ax, az, bx, bz] of sides) {
      const len = Math.hypot(bx - ax, bz - az);
      const rot = Math.atan2(-(bz - az), bx - ax);
      for (const y of [0.5, 0.95]) {
        const rail = this.box(len, 0.1, 0.06, woodLight, (ax + bx) / 2, y, (az + bz) / 2);
        rail.rotation.y = rot;
      }
      const n = Math.max(1, Math.round(len / 1.5));
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        this.box(0.13, 1.2, 0.13, wood, ax + (bx - ax) * t, 0.6, az + (bz - az) * t);
      }
    }
    // portão fechado (tábuas com a diagonal)
    const gx = (GATE.from + GATE.to) / 2;
    const gw = GATE.to - GATE.from;
    for (const y of [0.35, 0.65, 0.95]) this.box(gw - 0.1, 0.09, 0.05, mat('#b8875a'), gx, y, FENCE.maxZ);
    const diag = this.box(gw, 0.08, 0.05, mat('#b8875a'), gx, 0.65, FENCE.maxZ);
    diag.rotation.z = 0.42;

    // abrigo com telhado de telha, paredes de tábua e cama de palha
    const shedW = SHED.maxX - SHED.minX;
    const shedD = SHED.maxZ - SHED.minZ;
    const shedX = (SHED.minX + SHED.maxX) / 2;
    const shedZ = (SHED.minZ + SHED.maxZ) / 2;
    for (const x of [SHED.minX, SHED.maxX]) {
      this.box(0.16, 2.35, 0.16, wood, x, 1.18, SHED.maxZ);
      this.box(0.16, 1.95, 0.16, wood, x, 0.98, SHED.minZ);
    }
    this.box(shedW + 0.3, 0.16, 0.16, wood, shedX, 2.3, SHED.maxZ); // viga da frente
    const roof = this.box(shedW + 0.7, 0.12, shedD + 0.9, mat('#c0663f'), shedX, 2.2, shedZ + 0.05);
    roof.rotation.x = -0.17;
    for (let i = 0; i < 6; i++) {
      // fileiras de telha
      const r = this.box(shedW + 0.72, 0.05, 0.08, mat('#a8502f'), shedX, 2.32 - i * 0.07, SHED.maxZ + 0.4 - i * 0.55);
      r.rotation.x = -0.17;
    }
    this.box(shedW, 1.6, 0.08, woodLight, shedX, 0.8, SHED.minZ + 0.02); // parede do fundo
    this.box(0.08, 1.6, shedD, woodLight, SHED.minX + 0.02, 0.8, shedZ); // parede do lado
    const straw = this.add(
      new THREE.Mesh(new THREE.PlaneGeometry(shedW - 0.2, shedD - 0.15), mat('#e3c46b', { polygonOffset: true, polygonOffsetFactor: -2 })),
      shedX,
      0.06,
      shedZ,
    );
    straw.rotation.x = -Math.PI / 2;
    straw.userData.noShadow = true;
    for (let i = 0; i < 5; i++) {
      // tufinhos de palha
      const t = this.add(new THREE.Mesh(MOUND, mat('#d9b85a')), SHED.minX + 0.5 + i * 0.75, 0.04, SHED.minZ + 0.45 + (i % 2) * 0.9);
      t.scale.set(0.35, 0.12, 0.28);
    }
    // plaquinha com o nome dela
    const tex = signTexture(['Mimosa'], { w: 256, h: 96, sizes: [56] });
    const signMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 });
    this.box(1.3, 0.46, 0.06, mat('#7d4f2b'), shedX, 1.95, SHED.maxZ + 0.1);
    const sign = this.add(new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.4), signMat), shedX, 1.95, SHED.maxZ + 0.135);
    sign.userData.noShadow = true;

    // cocho de capim (encostado na cerca da frente)
    this.box(2.1, 0.5, 0.5, wood, TROUGH.x, 0.25, TROUGH.z);
    this.box(1.9, 0.06, 0.34, mat('#5e3d22'), TROUGH.x, 0.48, TROUGH.z);
    this.hay = this.dyn(this.box(1.85, 0.2, 0.3, mat('#6fae3e'), TROUGH.x, 0.5, TROUGH.z));

    // bebedouro
    this.box(1.3, 0.5, 0.62, mat('#9aa3a8'), 2.55, 0.25, -2.75);
    const water = this.box(1.12, 0.04, 0.46, mat('#5aa9d6', { roughness: 0.2 }), 2.55, 0.48, -2.75);
    water.userData.noShadow = true;

    // balde de leite, banquinho e latão
    this.cyl(0.2, 0.16, 0.36, 12, mat('#b9c1c6', { metalness: 0.5, roughness: 0.35 }), 0.25, 0.18, 3.25);
    this.milk = this.dyn(this.cyl(0.18, 0.18, 0.03, 12, mat('#fbfaf5'), 0.25, 0.3, 3.25));
    this.box(0.36, 0.06, 0.36, woodLight, -0.35, 0.36, 3.2);
    for (const [x, z] of [
      [-0.47, 3.08],
      [-0.23, 3.08],
      [-0.35, 3.33],
    ])
      this.box(0.05, 0.34, 0.05, wood, x, 0.17, z);
    this.cyl(0.2, 0.22, 0.62, 12, mat('#c7cdd1', { metalness: 0.55, roughness: 0.35 }), 2.95, 0.31, 3.3);
    this.cyl(0.12, 0.2, 0.14, 12, mat('#c7cdd1', { metalness: 0.55, roughness: 0.35 }), 2.95, 0.69, 3.3);
    this.cyl(0.1, 0.1, 0.06, 12, mat('#9aa3a8'), 2.95, 0.79, 3.3);

    // monte de esterco
    this.manure = this.dyn(this.add(new THREE.Mesh(MOUND, mat('#6b4a2b')), 2.45, 0.02, 0.6));
    this.flies = this.makeFlies(2.45, 0.6, 0.6);

    // a Mimosa
    this.cow = createCow();
    this.cow.root.userData.dynamic = true;
    this.target.add(this.cow.root);
    this.mimosa = {
      x: -0.4,
      z: 1.0,
      heading: 0.4,
      state: 'idle',
      timer: 2,
      tx: 0,
      tz: 0,
      lie: 0,
      walk: 0,
      phase: 0,
      graze: 0,
    };

    this.addBox(0, 0, FENCE.maxX - FENCE.minX + 0.2, FENCE.maxZ - FENCE.minZ + 0.2);
  }

  updateStructure(dt, ctx) {
    const m = ctx.module;
    if (!m) return;
    // de noite ou com chuva forte, a Mimosa vai para o abrigo
    const night = (ctx.sim?.clock.isNight ?? false) || (ctx.weather?.rain ?? 0) > 0.3;

    const capim = m.store.capim / m.def.inputs.capim.cap;
    this.hay.visible = m.store.capim > 0;
    this.hay.scale.y = 0.4 + capim * 1.6;
    const leite = m.output.leite / m.def.outputs.leite.cap;
    this.milk.visible = m.output.leite > 0;
    this.milk.position.y = 0.06 + leite * 0.28;
    const e = m.output.esterco / m.def.outputs.esterco.cap;
    this.manure.visible = e > 0;
    this.manure.scale.set(0.25 + e * 0.5, 0.12 + e * 0.32, 0.25 + e * 0.45);
    this.flies.update(dt, m.dirty);

    this.updateCow(dt, night, m.eating > 0);
  }

  go(state, x, z) {
    const c = this.mimosa;
    c.state = state;
    c.tx = x;
    c.tz = z;
  }

  updateCow(dt, night, snack) {
    const c = this.mimosa;
    if (night) {
      if (c.state !== 'lie' && c.state !== 'toBed') this.go('toBed', BED.x, BED.z);
    } else if (c.state === 'lie' || c.state === 'toBed') {
      c.state = 'idle'; // amanheceu: levanta
      c.timer = 2.5;
    } else if (snack && c.state !== 'eat' && c.state !== 'toTrough') {
      this.go('toTrough', EAT.x, EAT.z);
    }

    let moving = false;
    if (c.state === 'idle' || c.state === 'eat' || c.state === 'lie') {
      if (c.state === 'lie') c.heading = dampAngle(c.heading, BED.heading, 3, dt);
      if (c.state === 'eat') c.heading = dampAngle(c.heading, 0, 6, dt);
      if (c.state !== 'lie' && c.lie < 0.05) {
        c.timer -= dt;
        if (c.timer <= 0) {
          if (c.state === 'eat' || Math.random() < 0.6) {
            this.go('walk', ROAM.minX + Math.random() * (ROAM.maxX - ROAM.minX), ROAM.minZ + Math.random() * (ROAM.maxZ - ROAM.minZ));
          } else {
            c.timer = 2 + Math.random() * 3; // continua pastando
          }
        }
      }
    } else if (c.lie < 0.05) {
      const dx = c.tx - c.x;
      const dz = c.tz - c.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.1) this.arrive();
      else {
        const want = Math.atan2(dx, dz);
        c.heading = dampAngle(c.heading, want, 3.5, dt);
        // só anda para a frente quando já está mais ou menos virada para o alvo
        const facing = Math.cos(c.heading - want);
        const step = Math.min(d, 0.6 * dt * clamp(facing, 0, 1));
        c.x += Math.sin(c.heading) * step;
        c.z += Math.cos(c.heading) * step;
        moving = facing > 0.2;
      }
    }

    c.lie = damp(c.lie, c.state === 'lie' ? 1 : 0, 2.2, dt);
    c.walk = damp(c.walk, moving ? 1 : 0, 6, dt);
    const grazeTarget = c.state === 'idle' ? 1 : c.state === 'eat' ? 0.6 : 0;
    c.graze = damp(c.graze, grazeTarget, 3, dt);
    if (moving) c.phase += dt * 6;
    c.x = clamp(c.x, FENCE.minX + 0.6, FENCE.maxX - 0.6);
    c.z = clamp(c.z, FENCE.minZ + 0.6, FENCE.maxZ - 0.6);
    this.cow.root.position.set(c.x, 0, c.z);
    this.cow.root.rotation.y = c.heading;
    animateCow(this.cow, { time: this.time, walk: c.walk, phase: c.phase, graze: c.graze, chew: c.state === 'eat', lie: c.lie });
  }

  arrive() {
    const c = this.mimosa;
    switch (c.state) {
      case 'toTrough':
        c.state = 'eat';
        c.timer = 5 + Math.random() * 3;
        break;
      case 'toBed':
        c.state = 'lie';
        break;
      default:
        c.state = 'idle';
        c.timer = 2 + Math.random() * 4;
    }
  }
}
