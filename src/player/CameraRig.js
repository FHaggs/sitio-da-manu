// Câmera isométrica que segue a Manu. Gira com o mouse e aproxima com a rodinha.
import * as THREE from 'three';
import { clamp, damp, lerp } from '../utils/math.js';

const MIN_DIST = 11;
const MAX_DIST = 42;

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.yaw = 0.5;
    this.targetYaw = 0.5;
    this.distance = 24;
    this.targetDistance = 24;
    this.focus = new THREE.Vector3();
  }

  snap(pos) {
    this.focus.set(pos.x, pos.y + 1, pos.z);
    this.yaw = this.targetYaw;
    this.distance = this.targetDistance;
    this.apply();
  }

  rotate(delta) {
    this.targetYaw += delta;
  }

  rotateStep(dir) {
    this.targetYaw += (dir * Math.PI) / 4;
  }

  zoom(factor) {
    this.targetDistance = clamp(this.targetDistance * factor, MIN_DIST, MAX_DIST);
  }

  /** Direções da câmera projetadas no chão (para o WASD). */
  forward() {
    return { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) };
  }

  right() {
    return { x: Math.cos(this.yaw), z: -Math.sin(this.yaw) };
  }

  update(dt, pos) {
    this.focus.x = damp(this.focus.x, pos.x, 6, dt);
    this.focus.y = damp(this.focus.y, pos.y + 1, 6, dt);
    this.focus.z = damp(this.focus.z, pos.z, 6, dt);
    this.yaw = damp(this.yaw, this.targetYaw, 9, dt);
    this.distance = damp(this.distance, this.targetDistance, 8, dt);
    this.apply();
  }

  apply() {
    // mais perto = câmera mais baixa (mais "cinema"); mais longe = vista de cima
    const t = (this.distance - MIN_DIST) / (MAX_DIST - MIN_DIST);
    const pitch = lerp(0.62, 1.0, t);
    const cp = Math.cos(pitch);
    this.camera.position.set(
      this.focus.x + Math.sin(this.yaw) * cp * this.distance,
      this.focus.y + Math.sin(pitch) * this.distance,
      this.focus.z + Math.cos(this.yaw) * cp * this.distance,
    );
    this.camera.lookAt(this.focus);
  }
}
