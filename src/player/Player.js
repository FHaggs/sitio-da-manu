// A Manu controlada pelo jogador: anda com teclado ou clicando no chão.
import * as THREE from 'three';
import { createManu, animateManu } from '../world/models/manu.js';
import { PLAYER_START } from '../config/world.js';
import { damp, dampAngle } from '../utils/math.js';

export class Player {
  constructor(world) {
    this.world = world;
    this.model = createManu();
    this.object = this.model.root;
    this.position = new THREE.Vector3(PLAYER_START.x, 0, PLAYER_START.z);
    this.heading = 0; // 0 = olhando para +z (sul)
    this.speed = 5.4;
    this.radius = 0.38;
    this.target = null;
    this.onArrive = null;
    this.stopDistance = 0.2;
    this.walk = 0;
    this.phase = 0;
    this.stuck = 0;
    this.position.y = world.heightAt(this.position.x, this.position.z);
    this.object.position.copy(this.position);
  }

  /** Andar até um ponto; `onArrive` é chamado ao chegar. */
  goTo(x, z, onArrive = null, stopDistance = 0.2) {
    this.target = new THREE.Vector2(x, z);
    this.onArrive = onArrive;
    this.stopDistance = stopDistance;
    this.stuck = 0;
  }

  stop() {
    this.target = null;
    this.onArrive = null;
  }

  setCarrying(on) {
    this.model.basket.visible = on;
  }

  update(dt, move, time) {
    let dx = 0;
    let dz = 0;
    if (move) {
      dx = move.x;
      dz = move.z;
      this.target = null;
      this.onArrive = null;
    } else if (this.target) {
      const tx = this.target.x - this.position.x;
      const tz = this.target.y - this.position.z;
      const d = Math.hypot(tx, tz);
      if (d <= this.stopDistance) {
        this.arrive();
      } else {
        dx = tx / d;
        dz = tz / d;
      }
    }

    const moving = dx !== 0 || dz !== 0;
    if (moving) {
      const step = this.speed * dt;
      const ox = this.position.x;
      const oz = this.position.z;
      this.position.x += dx * step;
      this.position.z += dz * step;
      this.world.resolveCollision(this.position, this.radius);
      const moved = Math.hypot(this.position.x - ox, this.position.z - oz);
      if (this.target) {
        // travou num obstáculo? desiste (ou chega, se já estiver pertinho)
        if (moved < step * 0.3) this.stuck += dt;
        else this.stuck = 0;
        if (this.stuck > 0.45) {
          const left = Math.hypot(this.target.x - this.position.x, this.target.y - this.position.z);
          if (left < 2.5) this.arrive();
          else this.stop();
        }
      }
      this.heading = dampAngle(this.heading, Math.atan2(dx, dz), 14, dt);
      this.phase += dt * 11 * Math.min(1, moved / Math.max(step, 1e-6) + 0.2);
    }
    this.walk = damp(this.walk, moving ? 1 : 0, 10, dt);
    this.position.y = this.world.heightAt(this.position.x, this.position.z);
    this.object.position.copy(this.position);
    this.object.rotation.y = this.heading;
    animateManu(this.model, time, this.walk, this.phase);
  }

  arrive() {
    const cb = this.onArrive;
    this.target = null;
    this.onArrive = null;
    if (cb) cb();
  }

  /** Vira a Manu para olhar um ponto. */
  face(x, z) {
    this.heading = Math.atan2(x - this.position.x, z - this.position.z);
  }
}
