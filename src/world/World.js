// O mundo 3D: terreno, céu, decoração e as vistas de cada módulo.
import * as THREE from 'three';
import { MODULES } from '../config/modules.js';
import { WORLD, buildPathSegments } from '../config/world.js';
import { Terrain, heightAt } from './Terrain.js';
import { Sky } from './Sky.js';
import { Rain } from './Rain.js';
import { Decor } from './Decor.js';
import { createView } from './views/index.js';
import { clamp } from '../utils/math.js';

const SEASON_TINT = {
  primavera: new THREE.Color('#ffffff'),
  verao: new THREE.Color('#eaffe2'),
  outono: new THREE.Color('#fbe9c4'),
  inverno: new THREE.Color('#f6d995'),
};

export class World {
  constructor(scene) {
    this.scene = scene;
    this.heightAt = heightAt;

    this.terrain = new Terrain();
    scene.add(this.terrain.mesh);
    this.sky = new Sky(scene);
    this.rain = new Rain(scene);
    this.wx = { rain: 0, cloud: 0.1 };
    this.seasonTint = new THREE.Color(1, 1, 1);

    this.pathSegments = buildPathSegments(MODULES);
    this.views = new Map();
    for (const def of MODULES) {
      const view = createView(def);
      scene.add(view.group);
      this.views.set(def.id, view);
    }
    this.decor = new Decor(scene, this.pathSegments);

    this.colliders = [...this.decor.colliders];
    for (const v of this.views.values()) this.colliders.push(...v.colliders);
    this.hitboxes = [...this.views.values()].map((v) => v.hitbox);

    // marquinha no chão onde a Manu vai andar
    this.marker = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.42, 20).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0, depthWrite: false }),
    );
    this.marker.renderOrder = 2;
    scene.add(this.marker);
    this.markerLife = 0;

    // anel que pulsa em volta do módulo mais próximo
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 0.95, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.85, depthWrite: false }),
    );
    this.ring.visible = false;
    this.ring.renderOrder = 2;
    scene.add(this.ring);
  }

  showMarker(p) {
    this.marker.position.set(p.x, heightAt(p.x, p.z) + 0.12, p.z);
    this.markerLife = 0.7;
  }

  showRing(view) {
    if (!view) {
      this.ring.visible = false;
      return;
    }
    this.ring.visible = true;
    this.ring.position.set(view.interact.x, view.interact.y + 0.12, view.interact.z);
  }

  /** Empurra um círculo (a Manu) para fora dos obstáculos e mantém dentro da cerca. */
  resolveCollision(pos, radius) {
    for (let iter = 0; iter < 2; iter++) {
      for (const c of this.colliders) {
        if (c.off) continue; // construção que ainda não existe
        if (c.type === 'circle') {
          const dx = pos.x - c.x;
          const dz = pos.z - c.z;
          const min = radius + c.r;
          const d2 = dx * dx + dz * dz;
          if (d2 < min * min) {
            const d = Math.sqrt(d2) || 1e-4;
            pos.x = c.x + (dx / d) * min;
            pos.z = c.z + (dz / d) * min;
          }
        } else {
          const cx = clamp(pos.x, c.minX, c.maxX);
          const cz = clamp(pos.z, c.minZ, c.maxZ);
          const dx = pos.x - cx;
          const dz = pos.z - cz;
          const d2 = dx * dx + dz * dz;
          if (d2 === 0) {
            const l = pos.x - c.minX;
            const r = c.maxX - pos.x;
            const t = pos.z - c.minZ;
            const b = c.maxZ - pos.z;
            const m = Math.min(l, r, t, b);
            if (m === l) pos.x = c.minX - radius;
            else if (m === r) pos.x = c.maxX + radius;
            else if (m === t) pos.z = c.minZ - radius;
            else pos.z = c.maxZ + radius;
          } else if (d2 < radius * radius) {
            const d = Math.sqrt(d2);
            pos.x = cx + (dx / d) * radius;
            pos.z = cz + (dz / d) * radius;
          }
        }
      }
    }
    const r = Math.hypot(pos.x, pos.z);
    if (r > WORLD.walkRadius) {
      pos.x *= WORLD.walkRadius / r;
      pos.z *= WORLD.walkRadius / r;
    }
  }

  /** Cor da estação no chão e na grama: verde na chuva, palha na seca. */
  updateSeason(dt, sim) {
    const id = sim?.weather?.season().id;
    const target = SEASON_TINT[id] ?? SEASON_TINT.primavera;
    const k = 1 - Math.exp(-dt * 0.6);
    this.seasonTint.lerp(target, k);
    this.terrain.mesh.material.color.copy(this.seasonTint);
    this.decor.grassMat?.color.copy(this.seasonTint);
  }

  update(dt, ctx) {
    const w = ctx.sim?.weather;
    if (w) {
      // as vistas veem a chuva já suavizada (sem pulos quando o jogo acelera a noite)
      const k = 1 - Math.exp(-dt * 3);
      this.wx.rain += (w.rainAt() - this.wx.rain) * k;
      this.wx.cloud += (w.cloudAt() - this.wx.cloud) * k;
    }
    ctx.weather = this.wx;
    this.sky.update(dt, ctx.hours, ctx.focus, ctx.camera, this.wx);
    ctx.nightness = this.sky.nightness;
    this.rain.update(dt, ctx.focus, this.wx.rain, ctx.nightness);
    this.updateSeason(dt, ctx.sim);
    for (const v of this.views.values()) {
      ctx.module = ctx.sim?.modules?.get(v.id) ?? null;
      v.update(dt, ctx);
    }
    if (this.markerLife > 0) {
      this.markerLife -= dt;
      const t = Math.max(this.markerLife, 0) / 0.7;
      this.marker.material.opacity = t;
      this.marker.scale.setScalar(1 + (1 - t) * 0.8);
    } else {
      this.marker.material.opacity = 0;
    }
    if (this.ring.visible) {
      const s = 1 + Math.sin(ctx.time * 4) * 0.08;
      this.ring.scale.set(s, 1, s);
    }
  }
}
