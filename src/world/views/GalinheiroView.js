// Galinheiro: casinha com rampa e ninho, cercado de tela, comedouro e cinco galinhas.
// As galinhas passeiam, correm para o comedouro na hora do lanche e entram para dormir à noite.
import * as THREE from 'three';
import { ModuleView } from './ModuleView.js';
import { mat, canvasTexture } from '../materials.js';
import { createChicken, HEN_COLORS, HENS_HOME } from '../models/chicken.js';
import { clamp, dampAngle } from '../../utils/math.js';

const COOP = { x: -3.05, z: -0.5 };
const DOOR = { x: -1.85, z: -0.5 };
const RAMP_BOTTOM = { x: -0.4, z: -0.5 };
const FEEDER = { x: 2.3, z: 2.95 };
const RUN = { minX: -1.75, maxX: 4.6, minZ: -3.85, maxZ: 3.85 };

function rampY(x) {
  return clamp((-0.55 - x) / 1.2, 0, 1) * 0.72;
}

let wireTex = null;
function chickenWire() {
  if (wireTex) return wireTex;
  wireTex = canvasTexture(
    64,
    64,
    (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.strokeStyle = 'rgba(225, 228, 230, 0.95)';
      g.lineWidth = 3;
      for (let i = -h; i < w + h; i += 16) {
        g.beginPath();
        g.moveTo(i, 0);
        g.lineTo(i + h, h);
        g.stroke();
        g.beginPath();
        g.moveTo(i + h, 0);
        g.lineTo(i, h);
        g.stroke();
      }
    },
    { repeat: [1, 1] },
  );
  return wireTex;
}

export class GalinheiroView extends ModuleView {
  build() {
    const wood = mat('#8a5a35');
    const red = mat('#b8473a');
    const white = mat('#fbf6ec');

    // chão de terra do cercado
    const dirt = this.add(
      new THREE.Mesh(
        new THREE.PlaneGeometry(RUN.maxX - RUN.minX, RUN.maxZ - RUN.minZ),
        mat('#c4a46c', { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
      ),
      (RUN.minX + RUN.maxX) / 2,
      0.04,
      0,
    );
    dirt.rotation.x = -Math.PI / 2;
    dirt.userData.noShadow = true;

    // casinha sobre palafitas
    for (const sx of [-1.15, 1.15]) for (const sz of [-1.05, 1.05]) this.box(0.14, 0.72, 0.14, wood, COOP.x + sx, 0.36, COOP.z + sz);
    this.box(2.7, 0.12, 2.5, wood, COOP.x, 0.72, COOP.z);
    this.box(2.6, 1.5, 2.4, red, COOP.x, 1.53, COOP.z);
    for (const sx of [-1.3, 1.3]) for (const sz of [-1.2, 1.2]) this.box(0.12, 1.5, 0.12, white, COOP.x + sx, 1.53, COOP.z + sz);
    const shape = new THREE.Shape();
    shape.moveTo(-1.65, 0);
    shape.lineTo(1.65, 0);
    shape.lineTo(0, 1.05);
    shape.closePath();
    const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: 2.9, bevelEnabled: false }).translate(0, 0, -1.45);
    this.add(new THREE.Mesh(roofGeo, mat('#6b4a36')), COOP.x, 2.28, COOP.z);
    // porta e janelinha redonda
    this.box(0.06, 0.62, 0.5, mat('#3b2416'), -1.73, 1.08, COOP.z);
    this.box(0.07, 0.7, 0.06, white, -1.73, 1.08, COOP.z + 0.28);
    this.box(0.07, 0.7, 0.06, white, -1.73, 1.08, COOP.z - 0.28);
    const win = this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 12), mat('#f6d27a')), COOP.x, 1.75, COOP.z + 1.22);
    win.rotation.x = Math.PI / 2;
    // rampa com degrauzinhos
    const ramp = this.box(1.42, 0.06, 0.46, wood, -1.15, 0.37, COOP.z);
    ramp.rotation.z = -0.54;
    for (let i = 0; i < 4; i++) {
      const t = (i + 0.5) / 4;
      this.box(0.04, 0.04, 0.46, mat('#6d4424'), -1.75 + t * 1.2, 0.72 - t * 0.72 + 0.05, COOP.z);
    }
    // ninho na frente da casinha (os ovos aparecem aqui)
    this.box(1.45, 0.5, 0.62, wood, COOP.x, 1.0, COOP.z + 1.52);
    this.box(1.3, 0.06, 0.5, mat('#e8c56d'), COOP.x, 1.26, COOP.z + 1.52);
    this.eggs = [];
    for (let i = 0; i < 6; i++) {
      const egg = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), mat(i % 3 === 1 ? '#e9cfa8' : '#fbf6ec'));
      egg.scale.y = 1.25;
      egg.visible = false;
      egg.userData.dynamic = true;
      this.add(egg, COOP.x - 0.5 + (i % 3) * 0.5 + (i > 2 ? 0.2 : 0), 1.35, COOP.z + 1.4 + (i > 2 ? 0.22 : 0));
      this.eggs.push(egg);
    }

    // cerca de tela
    const wire = new THREE.MeshStandardMaterial({
      map: chickenWire(),
      transparent: true,
      alphaTest: 0.25,
      side: THREE.DoubleSide,
      roughness: 0.6,
      metalness: 0.3,
    });
    const H = 1.05;
    const sides = [
      [RUN.minX, RUN.maxZ, 1.0, RUN.maxZ], // frente, antes do portão
      [2.2, RUN.maxZ, RUN.maxX, RUN.maxZ], // frente, depois do portão
      [RUN.maxX, RUN.maxZ, RUN.maxX, RUN.minZ],
      [RUN.maxX, RUN.minZ, RUN.minX, RUN.minZ],
      [RUN.minX, RUN.minZ, RUN.minX, COOP.z - 1.25],
      [RUN.minX, COOP.z + 1.25, RUN.minX, RUN.maxZ],
    ];
    for (const [ax, az, bx, bz] of sides) {
      const len = Math.hypot(bx - ax, bz - az);
      const tex = chickenWire().clone();
      tex.needsUpdate = true;
      tex.repeat.set(len / 0.9, H / 0.9);
      const m = wire.clone();
      m.map = tex;
      const panel = this.add(new THREE.Mesh(new THREE.PlaneGeometry(len, H), m), (ax + bx) / 2, H / 2 + 0.05, (az + bz) / 2);
      panel.rotation.y = Math.atan2(-(bz - az), bx - ax);
      panel.userData.noShadow = true;
      const rail = this.box(len, 0.07, 0.07, wood, (ax + bx) / 2, H + 0.08, (az + bz) / 2);
      rail.rotation.y = panel.rotation.y;
      const n = Math.max(1, Math.round(len / 1.6));
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        this.box(0.12, H + 0.25, 0.12, wood, ax + (bx - ax) * t, (H + 0.25) / 2, az + (bz - az) * t);
      }
    }
    // portãozinho de madeira
    for (const y of [0.3, 0.75]) this.box(1.2, 0.09, 0.06, mat('#a77a48'), 1.6, y, RUN.maxZ);
    const diag = this.box(1.3, 0.07, 0.05, mat('#a77a48'), 1.6, 0.52, RUN.maxZ);
    diag.rotation.z = 0.36;

    // comedouro e bebedouro
    this.box(1.5, 0.26, 0.42, wood, FEEDER.x, 0.13, FEEDER.z);
    this.food = this.dyn(this.box(1.35, 0.08, 0.3, mat('#8fae4a'), FEEDER.x, 0.24, FEEDER.z));
    this.foodMats = {
      restos: mat('#93a84a'),
      verdura: mat('#5cb85c'),
      lemna: mat('#7dc242'),
      milho: mat('#f2c230'),
      minhoca: mat('#e09a9a'),
    };
    this.cyl(0.22, 0.26, 0.3, 10, mat('#7fa7c9'), 4.0, 0.15, -3.2);
    this.cyl(0.05, 0.18, 0.28, 10, mat('#9dbcd6'), 4.0, 0.44, -3.2);

    // monte de esterco
    this.manure = this.dyn(this.add(new THREE.Mesh(new THREE.SphereGeometry(1, 9, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat('#6b4a2b')), -0.9, 0.02, -2.7));
    this.flies = this.makeFlies(-0.9, 0.5, -2.7);

    // galinhas
    this.hens = HEN_COLORS.map((color, i) => {
      const model = createChicken(color);
      model.root.userData.dynamic = true;
      this.group.add(model.root);
      const h = {
        m: model,
        x: 0.4 + Math.random() * 3.4,
        z: -2.8 + Math.random() * 5.2,
        y: 0,
        heading: Math.random() * 6.28,
        state: 'idle',
        timer: Math.random() * 2,
        tx: 0,
        tz: 0,
        phase: Math.random() * 6,
        peck: 0,
        inside: false,
        speed: 0.8 + Math.random() * 0.35,
        i,
      };
      return h;
    });

    this.addBox(COOP.x, COOP.z + 0.3, 2.9, 3.6);
    this.addBox((RUN.minX + RUN.maxX) / 2, 0, RUN.maxX - RUN.minX + 0.2, RUN.maxZ - RUN.minZ + 0.2);
  }

  update(dt, ctx) {
    super.update(dt, ctx);
    const m = ctx.module;
    if (!m) return;
    // de noite ou com chuva forte, as galinhas entram no galinheiro
    const night = (ctx.sim?.clock.isNight ?? false) || (ctx.weather?.rain ?? 0) > 0.3;

    this.eggs.forEach((e, i) => (e.visible = i < m.output.ovo));
    const total = m.storedTotal();
    this.food.visible = total > 0;
    if (total > 0) {
      const top = Object.keys(this.foodMats).sort((a, b) => (m.store[b] ?? 0) - (m.store[a] ?? 0))[0];
      this.food.material = this.foodMats[top];
      this.food.scale.y = 0.5 + Math.min(1, total / 8);
    }
    const e = m.output.esterco / m.def.outputs.esterco.cap;
    this.manure.visible = e > 0;
    this.manure.scale.set(0.25 + e * 0.45, 0.12 + e * 0.3, 0.25 + e * 0.45);
    this.flies.update(dt, m.dirty);

    // a Manu chamou as galinhas para o pomar: três delas estão lá, ciscando
    const away = (ctx.sim?.modules.get('pomar')?.galinhas ?? 0) > 0;
    for (const h of this.hens) {
      if (away && h.i >= HENS_HOME) {
        h.away = true;
        h.m.root.visible = false;
        continue;
      }
      if (h.away) {
        // voltaram do pomar: chegam pelo lado do cercado que fica virado para lá
        h.away = false;
        h.inside = false;
        h.m.root.visible = true;
        h.x = RUN.maxX - 0.5;
        h.z = RUN.minZ + 1 + Math.random() * (RUN.maxZ - RUN.minZ - 2);
        h.state = 'idle';
        h.timer = 0.3 + Math.random();
      }
      this.updateHen(h, dt, night, m.eating > 0);
    }
  }

  updateHen(h, dt, night, snack) {
    const busy = h.state === 'climb' || h.state === 'descend' || h.state === 'toRamp';
    if (night) {
      if (h.inside) {
        h.m.root.visible = false;
        return;
      }
      if (!busy) this.go(h, 'toRamp', RAMP_BOTTOM.x + Math.random() * 0.3, RAMP_BOTTOM.z + (Math.random() - 0.5) * 0.25);
    } else if (h.inside) {
      h.inside = false;
      h.m.root.visible = true;
      h.x = DOOR.x;
      h.z = DOOR.z;
      this.go(h, 'descend', RAMP_BOTTOM.x + 0.4 + Math.random() * 0.6, RAMP_BOTTOM.z + (Math.random() - 0.5) * 0.8);
    } else if (snack && !busy && h.state !== 'eat' && h.state !== 'toFeeder') {
      this.go(h, 'toFeeder', FEEDER.x - 0.6 + h.i * 0.3, FEEDER.z - 0.5 - (h.i % 2) * 0.15);
    }

    let moving = false;
    if (h.state === 'idle' || h.state === 'eat') {
      h.timer -= dt;
      const rate = h.state === 'eat' ? 9 : 4;
      h.peck = Math.max(0, Math.sin(this.time * rate + h.phase)) * (h.state === 'eat' ? 1 : 0.6);
      if (h.timer <= 0) {
        if (h.state === 'eat' || Math.random() < 0.7) {
          this.go(h, 'walk', -0.4 + Math.random() * 4.6, -3.3 + Math.random() * 6.6);
        } else {
          h.timer = 1 + Math.random() * 2;
          h.heading += (Math.random() - 0.5) * 2;
        }
      }
    } else {
      const dx = h.tx - h.x;
      const dz = h.tz - h.z;
      const d = Math.hypot(dx, dz);
      const speed = h.state === 'climb' || h.state === 'descend' ? 0.55 : h.state === 'toFeeder' || h.state === 'toRamp' ? h.speed * 1.6 : h.speed;
      if (d < 0.08) this.arrive(h);
      else {
        const step = Math.min(d, speed * dt);
        h.x += (dx / d) * step;
        h.z += (dz / d) * step;
        h.heading = dampAngle(h.heading, Math.atan2(dx, dz), 10, dt);
        moving = true;
      }
      h.peck *= 0.85;
    }

    h.y = Math.abs(h.z - DOOR.z) < 0.35 ? rampY(h.x) : 0;
    h.phase += dt * (moving ? 14 : 0);
    const mm = h.m;
    mm.root.position.set(h.x, h.y + (moving ? Math.abs(Math.sin(h.phase)) * 0.04 : 0), h.z);
    mm.root.rotation.y = h.heading;
    mm.head.rotation.x = h.peck * 0.9;
    mm.body.rotation.x = h.peck * 0.25;
    const swing = moving ? Math.sin(h.phase) * 0.6 : 0;
    mm.legs[0].rotation.x = swing;
    mm.legs[1].rotation.x = -swing;
  }

  go(h, state, x, z) {
    h.state = state;
    h.tx = clamp(x, RUN.minX - 0.2, RUN.maxX - 0.3);
    h.tz = clamp(z, RUN.minZ + 0.3, RUN.maxZ - 0.3);
  }

  arrive(h) {
    switch (h.state) {
      case 'toRamp':
        h.state = 'climb';
        h.tx = DOOR.x;
        h.tz = DOOR.z;
        break;
      case 'climb':
        h.inside = true;
        h.state = 'idle';
        h.m.root.visible = false;
        break;
      case 'toFeeder':
        h.state = 'eat';
        h.heading = Math.atan2(FEEDER.x - h.x, FEEDER.z - h.z);
        h.timer = 3 + Math.random() * 2;
        break;
      default:
        h.state = 'idle';
        h.timer = 1 + Math.random() * 2.5;
    }
  }
}
