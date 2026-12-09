// Junta pecinhas estáticas que usam o mesmo material em uma malha só.
// Menos "chamadas de desenho" = jogo mais leve, principalmente em notebooks.
// Objetos marcados com userData.dynamic (que mudam durante o jogo) ficam de fora.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mat } from './materials.js';

const KEEP = ['position', 'normal', 'uv'];

function prepare(mesh) {
  mesh.updateMatrix();
  const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  g.applyMatrix4(mesh.matrix);
  for (const name of Object.keys(g.attributes)) if (!KEEP.includes(name)) g.deleteAttribute(name);
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  g.clearGroups();
  return g;
}

export function mergeStaticMeshes(root) {
  for (const child of [...root.children]) {
    if (!child.isMesh && !child.isLight && !child.userData.dynamic) mergeStaticMeshes(child);
  }
  const buckets = new Map();
  for (const child of root.children) {
    if (!child.isMesh || child.isInstancedMesh || child.userData.dynamic || !child.visible) continue;
    if (child.children.length) continue;
    const key = `${child.material.uuid}|${child.castShadow}|${child.receiveShadow}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(child);
  }
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const merged = mergeGeometries(list.map(prepare));
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, list[0].material);
    mesh.castShadow = list[0].castShadow;
    mesh.receiveShadow = list[0].receiveShadow;
    for (const m of list) root.remove(m);
    root.add(mesh);
  }
}

/** Material "simples" (cor lisa, sem textura nem truques): pode virar cor por vértice. */
function plain(m) {
  return (
    m.isMeshStandardMaterial &&
    !m.map &&
    !m.vertexColors &&
    !m.transparent &&
    !m.polygonOffset &&
    m.flatShading &&
    m.emissive.getHex() === 0
  );
}

/**
 * Como mergeStaticMeshes, mas junta peças de cores diferentes numa malha só,
 * guardando a cor de cada peça nos vértices. Ótimo para bichos e construções cheias
 * de pecinhas coloridas: uma chamada de desenho em vez de uma por cor.
 * Só junta peças com o mesmo brilho (roughness/metalness), o mesmo lado e a mesma sombra.
 */
export function mergeColoredMeshes(root) {
  for (const child of [...root.children]) {
    if (!child.isMesh && !child.isLight && !child.userData.dynamic) mergeColoredMeshes(child);
  }
  const buckets = new Map();
  for (const child of root.children) {
    if (!child.isMesh || child.isInstancedMesh || child.userData.dynamic || !child.visible) continue;
    if (child.children.length || !plain(child.material)) continue;
    const m = child.material;
    const key = `${m.roughness}|${m.metalness}|${m.side}|${!!child.userData.noShadow}|${child.castShadow}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(child);
  }
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const geos = list.map((mesh) => {
      const g = prepare(mesh);
      const c = mesh.material.color;
      const n = g.attributes.position.count;
      const colors = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        colors[i * 3] = c.r;
        colors[i * 3 + 1] = c.g;
        colors[i * 3 + 2] = c.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      return g;
    });
    const merged = mergeGeometries(geos);
    if (!merged) continue;
    const { roughness, metalness, side } = list[0].material;
    const mesh = new THREE.Mesh(merged, mat('#ffffff', { vertexColors: true, roughness, metalness, side }));
    mesh.castShadow = list[0].castShadow;
    mesh.receiveShadow = list[0].receiveShadow;
    mesh.userData.noShadow = !!list[0].userData.noShadow;
    for (const m of list) root.remove(m);
    root.add(mesh);
  }
}
