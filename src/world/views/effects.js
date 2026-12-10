// Efeitos pequenos: moscas (quando algo está parado e apodrecendo) e fumaça.
import * as THREE from 'three';

const flyGeo = new THREE.SphereGeometry(0.045, 5, 4);
const flyMat = new THREE.MeshBasicMaterial({ color: 0x1b1b1b });

/** Nuvenzinha de moscas girando em volta de um ponto. */
export class Flies {
  constructor(parent, anchor, count = 7) {
    this.group = new THREE.Group();
    this.group.position.copy(anchor);
    this.group.visible = false;
    this.group.userData.dynamic = true;
    this.items = [];
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(flyGeo, flyMat);
      this.group.add(m);
      this.items.push({
        m,
        r: 0.3 + Math.random() * 0.5,
        speed: 3 + Math.random() * 4,
        phase: Math.random() * Math.PI * 2,
        h: Math.random() * 0.6,
        wob: 1 + Math.random() * 2,
      });
    }
    parent.add(this.group);
    this.t = 0;
  }

  update(dt, on) {
    this.group.visible = on;
    if (!on) return;
    this.t += dt;
    for (const f of this.items) {
      const a = this.t * f.speed + f.phase;
      f.m.position.set(Math.cos(a) * f.r, f.h + Math.sin(this.t * f.wob + f.phase) * 0.2, Math.sin(a * 1.3) * f.r);
    }
  }
}

const puffGeo = new THREE.IcosahedronGeometry(0.28, 0);

/** Fumacinha que sobe (chaminé, vapor da composteira). */
export class Smoke {
  constructor(parent, anchor, { color = '#eeeeee', rate = 0.45, life = 3, rise = 0.9, size = 1 } = {}) {
    this.parent = parent;
    this.anchor = anchor.clone();
    this.rate = rate;
    this.life = life;
    this.rise = rise;
    this.size = size;
    this.timer = 0;
    this.puffs = [];
    for (let i = 0; i < Math.ceil(life / rate) + 1; i++) {
      const m = new THREE.Mesh(
        puffGeo,
        new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0, flatShading: true, depthWrite: false, roughness: 1 }),
      );
      m.visible = false;
      m.castShadow = false;
      m.userData.noShadow = true;
      m.userData.dynamic = true;
      parent.add(m);
      this.puffs.push({ m, age: life + 1 });
    }
  }

  update(dt, active) {
    if (active) {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.timer = this.rate;
        const p = this.puffs.find((q) => q.age >= this.life);
        if (p) {
          p.age = 0;
          p.m.position.copy(this.anchor);
          p.dx = (Math.random() - 0.5) * 0.3;
          p.dz = (Math.random() - 0.5) * 0.3;
          p.m.visible = true;
        }
      }
    }
    for (const p of this.puffs) {
      if (p.age >= this.life) {
        p.m.visible = false;
        continue;
      }
      p.age += dt;
      const t = p.age / this.life;
      p.m.position.y += this.rise * dt;
      p.m.position.x += (p.dx + 0.25) * dt;
      p.m.position.z += p.dz * dt;
      const s = (0.5 + t * 1.4) * this.size;
      p.m.scale.setScalar(s);
      p.m.material.opacity = Math.sin(Math.min(t, 1) * Math.PI) * 0.6;
    }
  }
}

/** Nuvem de poeira que sobe uma vez só (quando uma construção fica pronta). */
export class DustBurst {
  constructor(parent, w, d, count = 16) {
    this.mat = new THREE.MeshStandardMaterial({
      color: '#e6d6b2',
      transparent: true,
      opacity: 0,
      flatShading: true,
      depthWrite: false,
      roughness: 1,
    });
    this.items = [];
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(puffGeo, this.mat);
      m.visible = false;
      m.userData.dynamic = true;
      m.userData.noShadow = true;
      parent.add(m);
      const a = (i / count) * Math.PI * 2;
      const r = 0.75 + Math.random() * 0.3;
      this.items.push({ m, x: Math.cos(a) * (w / 2) * r, z: Math.sin(a) * (d / 2) * r, s: 0.9 + Math.random() * 0.9 });
    }
    this.life = 1.3;
    this.t = this.life;
  }

  play() {
    this.t = 0;
  }

  update(dt) {
    if (this.t >= this.life) return;
    this.t = Math.min(this.life, this.t + dt);
    const k = this.t / this.life;
    const done = k >= 1;
    for (const p of this.items) {
      p.m.visible = !done;
      p.m.position.set(p.x * (1 + k * 0.4), 0.25 + k * 1.1, p.z * (1 + k * 0.4));
      p.m.scale.setScalar(p.s * (0.7 + k * 1.8));
    }
    this.mat.opacity = Math.sin(k * Math.PI) * 0.75;
  }
}

const sparkGeo = new THREE.OctahedronGeometry(0.08, 0);

/** Brilhinhos que sobem e somem (placa limpa, colheita, missão…). */
export class Sparkles {
  constructor(parent, { color = '#fff4b8', count = 14, life = 1.1 } = {}) {
    this.mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false });
    this.items = [];
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(sparkGeo, this.mat);
      m.visible = false;
      m.userData.dynamic = true;
      m.userData.noShadow = true;
      parent.add(m);
      this.items.push({ m, vx: 0, vy: 0, vz: 0, spin: 0 });
    }
    this.life = life;
    this.t = life;
  }

  /** Solta os brilhos em volta de (x, y, z), espalhados por uma área `w` × `d`. */
  play(x, y, z, w = 1, d = 1) {
    this.t = 0;
    for (const p of this.items) {
      p.m.visible = true;
      p.m.position.set(x + (Math.random() - 0.5) * w, y + Math.random() * 0.3, z + (Math.random() - 0.5) * d);
      p.vx = (Math.random() - 0.5) * 0.6;
      p.vy = 0.8 + Math.random() * 1.2;
      p.vz = (Math.random() - 0.5) * 0.6;
      p.spin = (Math.random() - 0.5) * 8;
      p.m.scale.setScalar(0.6 + Math.random() * 0.8);
    }
  }

  update(dt) {
    if (this.t >= this.life) return;
    this.t = Math.min(this.life, this.t + dt);
    const k = this.t / this.life;
    for (const p of this.items) {
      p.m.visible = k < 1;
      p.m.position.x += p.vx * dt;
      p.m.position.y += p.vy * dt;
      p.m.position.z += p.vz * dt;
      p.vy *= 1 - dt * 1.5;
      p.m.rotation.y += p.spin * dt;
    }
    this.mat.opacity = Math.sin(Math.min(1, k * 1.2) * Math.PI) * 0.95;
  }
}
