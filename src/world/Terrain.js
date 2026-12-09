// Terreno low-poly: o sítio é quase plano e cercado por morros.
import * as THREE from 'three';
import { WORLD } from '../config/world.js';
import { fbm, valueNoise, hash01 } from '../utils/noise.js';
import { smoothstep } from '../utils/math.js';

/** Altura do chão em (x, z). Usada pelo terreno, pela Manu e pelos objetos. */
export function heightAt(x, z) {
  const r = Math.hypot(x, z);
  const small = fbm(x * 0.06, z * 0.06, 2) * 0.32;
  const t = smoothstep(WORLD.hillsStart, WORLD.hillsStart + 26, r);
  const hill = (0.55 + 0.45 * fbm(x * 0.03 + 17, z * 0.03 - 9, 3)) * 11;
  return small * (1 - t * 0.6) + t * t * hill;
}

const C = {
  farmA: new THREE.Color('#93c55a'),
  farmB: new THREE.Color('#7db24b'),
  hillA: new THREE.Color('#6da444'),
  hillB: new THREE.Color('#55893a'),
  high: new THREE.Color('#a3b45e'),
  rock: new THREE.Color('#9a8d6c'),
};
const tmp = new THREE.Color();

function groundColor(x, y, z, ny, out) {
  const r = Math.hypot(x, z);
  const n1 = valueNoise(x * 0.13, z * 0.13) * 0.5 + 0.5;
  const n2 = valueNoise(x * 0.6 + 3.1, z * 0.6 - 1.7) * 0.5 + 0.5;
  const farm = 1 - smoothstep(WORLD.fence - 2, WORLD.fence + 8, r);
  out.copy(C.hillA).lerp(C.hillB, n1);
  tmp.copy(C.farmA).lerp(C.farmB, n1 * 0.7 + n2 * 0.3);
  out.lerp(tmp, farm);
  out.lerp(C.high, smoothstep(6, 11, y) * 0.6);
  if (ny < 0.8) out.lerp(C.rock, smoothstep(0.8, 0.6, ny) * 0.8);
  // leve variação por face, para o visual facetado
  const v = 0.94 + n2 * 0.1;
  out.r *= v;
  out.g *= v;
  out.b *= v;
}

export class Terrain {
  constructor() {
    const { size, segments } = WORLD;
    const geo = new THREE.PlaneGeometry(size, size, segments, segments);
    geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position;
    const cell = size / segments;
    const edge = size / 2 - 0.01;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i);
      let z = p.getZ(i);
      if (Math.abs(x) < edge && Math.abs(z) < edge) {
        x += (hash01(i, 7) - 0.5) * cell * 0.5;
        z += (hash01(i, 13) - 0.5) * cell * 0.5;
      }
      p.setXYZ(i, x, heightAt(x, z), z);
    }

    const g = geo.toNonIndexed();
    geo.dispose();
    g.computeVertexNormals();
    const pos = g.attributes.position;
    const nor = g.attributes.normal;
    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i += 3) {
      const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
      const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
      const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
      groundColor(cx, cy, cz, nor.getY(i), c);
      for (let k = 0; k < 3; k++) {
        colors[(i + k) * 3] = c.r;
        colors[(i + k) * 3 + 1] = c.g;
        colors[(i + k) * 3 + 2] = c.b;
      }
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    this.mesh = new THREE.Mesh(
      g,
      new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, metalness: 0 }),
    );
    this.mesh.receiveShadow = true;
    this.mesh.name = 'terreno';
  }
}
