// Chuva: risquinhos caindo numa caixa que acompanha a Manu, e respingos no chão.
// A quantidade de gotas acompanha a força da chuva (0 a 1).
import * as THREE from 'three';
import { mulberry32 } from '../utils/math.js';
import { heightAt } from './Terrain.js';

const COUNT = 1600;
const AREA = 46; // largura da caixa de chuva (em volta do foco)
const TOP = 22;
const DROP = 0.7; // comprimento do risco
const WIND = 0.18; // inclinação (vento)
const SPLASHES = 70;

export class Rain {
  constructor(scene) {
    const rng = mulberry32(31);
    this.drops = new Float32Array(COUNT * 3);
    this.speed = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i++) {
      this.drops[i * 3] = (rng() - 0.5) * AREA;
      this.drops[i * 3 + 1] = rng() * TOP;
      this.drops[i * 3 + 2] = (rng() - 0.5) * AREA;
      this.speed[i] = 15 + rng() * 6;
    }
    this.positions = new Float32Array(COUNT * 6);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.lines = new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({ color: 0xc9dcf0, transparent: true, opacity: 0, depthWrite: false }),
    );
    this.lines.frustumCulled = false;
    this.lines.visible = false;
    scene.add(this.lines);

    // respingos: anelzinhos que abrem e somem no chão
    this.splashMat = new THREE.MeshBasicMaterial({ color: 0xdbe9f7, transparent: true, opacity: 0.5, depthWrite: false });
    this.splashes = new THREE.InstancedMesh(new THREE.RingGeometry(0.05, 0.09, 10).rotateX(-Math.PI / 2), this.splashMat, SPLASHES);
    this.splashes.frustumCulled = false;
    this.splashes.visible = false;
    this.splashLife = new Float32Array(SPLASHES).map(() => Math.random());
    this.splashPos = new Float32Array(SPLASHES * 3);
    this.m4 = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.v = new THREE.Vector3();
    this.s = new THREE.Vector3();
    scene.add(this.splashes);
    this.strength = 0;
  }

  /** `rain` vai de 0 (sem chuva) a 1 (toró). */
  update(dt, focus, rain, night = 0) {
    this.strength = rain;
    const on = rain > 0.02;
    this.lines.visible = on;
    this.splashes.visible = on;
    if (!on) return;

    const n = Math.floor(COUNT * Math.min(1, rain * 1.1));
    const p = this.positions;
    const d = this.drops;
    for (let i = 0; i < n; i++) {
      let y = d[i * 3 + 1] - this.speed[i] * dt;
      if (y < -2) y += TOP + 2;
      d[i * 3 + 1] = y;
      const x = d[i * 3];
      const z = d[i * 3 + 2];
      const o = i * 6;
      p[o] = x;
      p[o + 1] = y + DROP;
      p[o + 2] = z;
      p[o + 3] = x + WIND * DROP;
      p[o + 4] = y;
      p[o + 5] = z;
    }
    this.lines.geometry.setDrawRange(0, n * 2);
    this.lines.geometry.attributes.position.needsUpdate = true;
    this.lines.position.set(focus.x, focus.y - 2, focus.z);
    this.lines.material.opacity = (0.35 + 0.3 * rain) * (1 - 0.45 * night);

    // respingos perto da Manu
    const ns = Math.ceil(SPLASHES * rain);
    for (let i = 0; i < SPLASHES; i++) {
      let life = this.splashLife[i] + dt * 2.6;
      if (life >= 1) {
        life -= 1;
        const x = focus.x + (Math.random() - 0.5) * 22;
        const z = focus.z + (Math.random() - 0.5) * 22;
        this.splashPos[i * 3] = x;
        this.splashPos[i * 3 + 1] = heightAt(x, z) + 0.04;
        this.splashPos[i * 3 + 2] = z;
      }
      this.splashLife[i] = life;
      const sc = i < ns ? 0.6 + life * 2.4 : 0;
      this.v.set(this.splashPos[i * 3], this.splashPos[i * 3 + 1], this.splashPos[i * 3 + 2]);
      this.s.set(sc, 1, sc);
      this.splashes.setMatrixAt(i, this.m4.compose(this.v, this.q, this.s));
    }
    this.splashes.instanceMatrix.needsUpdate = true;
    this.splashMat.opacity = 0.45 * (1 - 0.4 * night);
  }
}
