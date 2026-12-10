// Decoração do sítio: trilhas, árvores, cerca, porteira, grama, flores e pedras.
// Quase tudo usa InstancedMesh: centenas de objetos com poucas chamadas de desenho.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WORLD, localToWorld } from '../config/world.js';
import { MODULES } from '../config/modules.js';
import { heightAt } from './Terrain.js';
import { mat, colorize, signTexture } from './materials.js';
import { mulberry32, distToSegment } from '../utils/math.js';

const dummy = new THREE.Object3D();
const tint = new THREE.Color();

/** Caixa (no mundo) ocupada por um módulo, com margem opcional. */
export function worldAABB(def, margin = 0) {
  const [w, d] = def.footprint;
  const pts = [
    localToWorld(def, -w / 2, -d / 2),
    localToWorld(def, w / 2, -d / 2),
    localToWorld(def, -w / 2, d / 2),
    localToWorld(def, w / 2, d / 2),
  ];
  return {
    minX: Math.min(...pts.map((p) => p.x)) - margin,
    maxX: Math.max(...pts.map((p) => p.x)) + margin,
    minZ: Math.min(...pts.map((p) => p.z)) - margin,
    maxZ: Math.max(...pts.map((p) => p.z)) + margin,
  };
}

function treeRoundGeometry() {
  return mergeGeometries([
    colorize(new THREE.CylinderGeometry(0.16, 0.26, 2.0, 6).translate(0, 1.0, 0), '#7a5230'),
    colorize(new THREE.IcosahedronGeometry(1.3, 0).translate(0, 2.5, 0), '#4f9a3c'),
    colorize(new THREE.IcosahedronGeometry(0.9, 0).translate(0.6, 3.2, 0.2), '#5cab46'),
    colorize(new THREE.IcosahedronGeometry(0.75, 0).translate(-0.65, 3.0, -0.35), '#478d37'),
  ]);
}

function treePineGeometry() {
  return mergeGeometries([
    colorize(new THREE.CylinderGeometry(0.14, 0.22, 1.4, 6).translate(0, 0.7, 0), '#6f4a2b'),
    colorize(new THREE.ConeGeometry(1.35, 1.9, 7).translate(0, 2.0, 0), '#3f7f3b'),
    colorize(new THREE.ConeGeometry(1.05, 1.6, 7).translate(0, 2.9, 0), '#478b41'),
    colorize(new THREE.ConeGeometry(0.72, 1.3, 7).translate(0, 3.7, 0), '#519848'),
  ]);
}

function grassTuftGeometry() {
  const parts = [];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.ConeGeometry(0.06, 0.38 + i * 0.06, 3);
    g.translate(0, 0.19, 0);
    g.rotateZ((i - 1) * 0.35);
    g.translate((i - 1) * 0.07, 0, (i % 2) * 0.05);
    parts.push(colorize(g, '#7fb84a'));
  }
  return mergeGeometries(parts);
}

export class Decor {
  constructor(scene, pathSegments) {
    this.group = new THREE.Group();
    this.group.name = 'decoracao';
    scene.add(this.group);
    this.paths = pathSegments;
    this.colliders = [];
    this.rng = mulberry32(2024);
    this.footprints = MODULES.map((def) => worldAABB(def, 0.6));

    this.buildPaths();
    this.buildTrees();
    this.buildFence();
    this.buildGate();
    this.buildGrass();
    this.buildFlowers();
    this.buildRocks();
  }

  /** Lugar livre de módulos e trilhas? */
  isFree(x, z, margin = 0.6, pathGap = 1.3) {
    for (const b of this.footprints) {
      if (x > b.minX - margin && x < b.maxX + margin && z > b.minZ - margin && z < b.maxZ + margin) return false;
    }
    for (const [a, b] of this.paths) {
      if (distToSegment(x, z, a.x, a.z, b.x, b.z) < pathGap) return false;
    }
    return true;
  }

  instanced(geo, material, list, { shadow = false } = {}) {
    const mesh = new THREE.InstancedMesh(geo, material, list.length);
    list.forEach((t, i) => {
      dummy.position.set(t.x, t.y ?? heightAt(t.x, t.z), t.z);
      dummy.rotation.set(t.rx ?? 0, t.r ?? 0, t.rz ?? 0);
      if (typeof t.s === 'number') dummy.scale.setScalar(t.s);
      else dummy.scale.set(...t.s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      if (t.c) mesh.setColorAt(i, t.c);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    return mesh;
  }

  // ---------------------------------------------------------------- trilhas
  buildPaths() {
    const width = 1.7;
    const verts = [];
    const index = [];
    const pushDisc = (cx, cz) => {
      const base = verts.length / 3;
      verts.push(cx, heightAt(cx, cz) + 0.075, cz);
      const n = 10;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        const x = cx + Math.cos(a) * (width / 2);
        const z = cz + Math.sin(a) * (width / 2);
        verts.push(x, heightAt(x, z) + 0.075, z);
      }
      for (let i = 0; i < n; i++) index.push(base, base + 2 + i, base + 1 + i);
    };
    for (const [a, b] of this.paths) {
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      if (len < 0.01) continue;
      const px = -dz / len;
      const pz = dx / len;
      const n = Math.max(1, Math.ceil(len / 0.8));
      const base = verts.length / 3;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const cx = a.x + dx * t;
        const cz = a.z + dz * t;
        for (const s of [-1, 1]) {
          const x = cx + (px * s * width) / 2;
          const z = cz + (pz * s * width) / 2;
          verts.push(x, heightAt(x, z) + 0.075, z);
        }
      }
      for (let i = 0; i < n; i++) {
        const k = base + i * 2;
        index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
      pushDisc(a.x, a.z);
      pushDisc(b.x, b.z);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const path = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        color: '#cfa66b',
        roughness: 1,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    path.receiveShadow = true;
    path.name = 'trilhas';
    this.group.add(path);

    // pedrinhas na beira das trilhas
    const rng = this.rng;
    const pebbles = [];
    for (const [a, b] of this.paths) {
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const n = Math.floor(len / 1.3);
      for (let i = 0; i < n; i++) {
        const t = rng();
        const side = rng() < 0.5 ? -1 : 1;
        const px = (-(b.z - a.z) / len) * side * (0.95 + rng() * 0.2);
        const pz = ((b.x - a.x) / len) * side * (0.95 + rng() * 0.2);
        const x = a.x + (b.x - a.x) * t + px;
        const z = a.z + (b.z - a.z) * t + pz;
        const s = 0.1 + rng() * 0.12;
        pebbles.push({ x, z, y: heightAt(x, z) + 0.02, s: [s * 1.3, s * 0.6, s], r: rng() * 6 });
      }
    }
    this.instanced(new THREE.DodecahedronGeometry(1, 0), mat('#b9b2a2'), pebbles);
  }

  // ---------------------------------------------------------------- árvores
  buildTrees() {
    const rng = this.rng;
    const lists = { round: [], pine: [] };
    const inside = [
      [-7.5, -21],
      [8.5, -21],
      [-18, -19.5],
      [18.5, -19.5],
      [-26, -12],
      [25.5, -12],
      [-15, 25],
      [26, 14],
    ];
    for (const [x, z] of inside) {
      if (!this.isFree(x, z, 1.4, 2.2)) continue;
      lists.round.push({ x, z, y: heightAt(x, z) - 0.1, s: 1.15 + rng() * 0.3, r: rng() * 6.28 });
      this.colliders.push({ type: 'circle', x, z, r: 0.6 });
    }
    let tries = 0;
    while (lists.round.length + lists.pine.length < 200 && tries++ < 4000) {
      const ang = rng() * Math.PI * 2;
      const r = 35 + Math.pow(rng(), 0.85) * 42;
      const x = Math.cos(ang) * r;
      const z = Math.sin(ang) * r;
      if (Math.abs(x) > 78 || Math.abs(z) > 78) continue;
      if (Math.abs(x) < 7 && z > 30) continue; // estradinha da entrada
      const type = rng() < 0.55 ? 'round' : 'pine';
      const s = 0.9 + rng() * 0.9;
      lists[type].push({ x, z, y: heightAt(x, z) - 0.2, s: [s, s * (0.9 + rng() * 0.3), s], r: rng() * 6.28 });
    }
    for (const [type, geo] of [
      ['round', treeRoundGeometry()],
      ['pine', treePineGeometry()],
    ]) {
      for (const t of lists[type]) {
        const v = 0.82 + rng() * 0.26;
        t.c = new THREE.Color(v * (0.95 + rng() * 0.1), v, v * (0.92 + rng() * 0.08));
      }
      this.instanced(geo, mat('#ffffff', { vertexColors: true }), lists[type], { shadow: true });
    }
  }

  // ---------------------------------------------------------------- cerca
  buildFence() {
    const R = WORLD.fence;
    const gateHalf = 2.7;
    const n = Math.round((Math.PI * 2 * R) / 2.4);
    const posts = [];
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const x = Math.sin(a) * R;
      const z = Math.cos(a) * R;
      const open = Math.abs(x) < gateHalf && z > 0;
      pts.push(open ? null : { x, z });
      if (!open) posts.push({ x, z, y: heightAt(x, z) + 0.55, s: 1, r: -a });
    }
    const rails = [];
    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % n];
      if (!a || !b) continue;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      const mx = (a.x + b.x) / 2;
      const mz = (a.z + b.z) / 2;
      const yb = heightAt(mx, mz);
      for (const h of [0.45, 0.85]) {
        rails.push({ x: mx, z: mz, y: yb + h, s: [len, 1, 1], r: Math.atan2(-dz, dx) });
      }
    }
    this.instanced(new THREE.BoxGeometry(0.16, 1.1, 0.16), mat('#956538'), posts, { shadow: true });
    this.instanced(new THREE.BoxGeometry(1, 0.09, 0.07), mat('#ad7d4a'), rails, { shadow: true });
  }

  // ---------------------------------------------------------------- porteira
  buildGate() {
    const z = WORLD.fence;
    const g = new THREE.Group();
    g.position.set(0, heightAt(0, z), z);
    const wood = mat('#8a5a32');
    for (const x of [-2.7, 2.7]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.0, 0.3), wood);
      post.position.set(x, 1.5, 0);
      g.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.28, 0.3), wood);
    beam.position.set(0, 2.95, 0);
    g.add(beam);
    // placa "Sítio da Manu", legível dos dois lados
    const board = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.95, 0.1), mat('#7a4c28'));
    board.position.set(0, 2.25, 0);
    g.add(board);
    const tex = signTexture(['Sítio da Manu'], { w: 512, h: 136, sizes: [66] });
    const signMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 });
    for (const side of [1, -1]) {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(3.45, 0.86), signMat);
      plane.position.set(0, 2.25, 0.056 * side);
      if (side < 0) plane.rotation.y = Math.PI;
      g.add(plane);
    }
    // correntinhas da placa
    for (const x of [-1.4, 1.4]) {
      const ch = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 0.04), mat('#555046'));
      ch.position.set(x, 2.8, 0);
      g.add(ch);
    }
    // girassóis na porteira
    for (const x of [-3.3, 3.3]) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.3, 5), mat('#4f8f2f'));
      stem.position.set(x, 0.65, -0.5);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 10), mat('#f7c531'));
      head.rotation.x = Math.PI / 2.4;
      head.position.set(x, 1.35, -0.42);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 8), mat('#6b3e1e'));
      core.rotation.x = Math.PI / 2.4;
      core.position.set(x, 1.36, -0.38);
      g.add(stem, head, core);
    }
    g.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    this.group.add(g);
  }

  // ---------------------------------------------------------------- grama
  buildGrass() {
    const rng = this.rng;
    const list = [];
    let tries = 0;
    while (list.length < 1700 && tries++ < 12000) {
      const r = Math.sqrt(rng()) * (WORLD.fence - 0.8);
      const a = rng() * Math.PI * 2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (!this.isFree(x, z, 0.3, 1.05)) continue;
      list.push(this.grassItem(x, z));
    }
    tries = 0;
    let outside = 0;
    while (outside < 1600 && tries++ < 8000) {
      const r = WORLD.fence + 1 + rng() * 34;
      const a = rng() * Math.PI * 2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      list.push(this.grassItem(x, z));
      outside++;
    }
    // material só da grama (a cor da estação pinta a grama sem mexer no resto)
    this.grassMat = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, flatShading: true, roughness: 0.9, metalness: 0 });
    this.instanced(grassTuftGeometry(), this.grassMat, list);
  }

  grassItem(x, z) {
    const rng = this.rng;
    const s = 0.7 + rng() * 0.8;
    const v = 0.8 + rng() * 0.35;
    return { x, z, y: heightAt(x, z) - 0.02, s: [s, s * (0.8 + rng() * 0.6), s], r: rng() * 6.28, c: new THREE.Color(v * 0.95, v, v * 0.85) };
  }

  // ---------------------------------------------------------------- flores
  buildFlowers() {
    const rng = this.rng;
    const palette = ['#ffffff', '#ffd23f', '#ff7eb6', '#b48cff', '#ff6b4a', '#fff1a8'];
    const centers = [];
    for (let i = 0; i < 46; i++) {
      const r = 20 + rng() * 10.5;
      const a = rng() * Math.PI * 2;
      centers.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    centers.push([-4.4, -10.5], [4.4, -10.5], [-1.6, 29], [1.6, 29]);
    const stems = [];
    const heads = [];
    for (const [cx, cz] of centers) {
      const color = new THREE.Color(palette[Math.floor(rng() * palette.length)]);
      const n = 4 + Math.floor(rng() * 6);
      for (let i = 0; i < n; i++) {
        const x = cx + (rng() - 0.5) * 1.8;
        const z = cz + (rng() - 0.5) * 1.8;
        if (Math.hypot(x, z) > WORLD.fence - 0.7 || !this.isFree(x, z, 0.3, 1.0)) continue;
        const h = 0.3 + rng() * 0.25;
        const y = heightAt(x, z);
        stems.push({ x, z, y, s: [1, h / 0.5, 1] });
        heads.push({ x, z, y: y + h, s: 0.8 + rng() * 0.5, r: rng() * 6, c: color });
      }
    }
    this.instanced(new THREE.CylinderGeometry(0.018, 0.022, 0.5, 4).translate(0, 0.25, 0), mat('#4f8f2f'), stems);
    this.instanced(new THREE.IcosahedronGeometry(0.09, 0), mat('#ffffff'), heads);
  }

  // ---------------------------------------------------------------- pedras
  buildRocks() {
    const rng = this.rng;
    const list = [];
    let tries = 0;
    while (list.length < 70 && tries++ < 2000) {
      const r = rng() < 0.2 ? 26 + rng() * 5 : 33 + rng() * 36;
      const a = rng() * Math.PI * 2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (r < WORLD.fence && !this.isFree(x, z, 1, 1.6)) continue;
      if (Math.abs(x) < 6 && z > 30) continue;
      const s = 0.25 + rng() * 0.7;
      const v = 0.85 + rng() * 0.2;
      list.push({ x, z, y: heightAt(x, z) + s * 0.1, s: [s * 1.3, s * 0.8, s], r: rng() * 6, rx: rng() * 0.4, c: new THREE.Color(v, v, v * 0.97) });
      if (r < WORLD.fence) this.colliders.push({ type: 'circle', x, z, r: s * 1.1 });
    }
    this.instanced(new THREE.DodecahedronGeometry(1, 0), mat('#a39d8d'), list, { shadow: true });
  }
}
