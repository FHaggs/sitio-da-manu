// Vizinho(a) freguês da feira: bonequinho low-poly com camisa colorida, chapéu ou cabelo
// e uma sacola de compras que aparece quando ele vai embora.
import * as THREE from 'three';
import { mat } from '../materials.js';

const SHIRTS = ['#e0703a', '#3f88c5', '#f2c14e', '#7bb661', '#b565a7', '#e05a6d', '#4aa3a2'];
const PANTS = ['#3d4a6b', '#5a4632', '#2f3b33', '#6b5a8a'];
const SKINS = ['#f1c7a0', '#d9a074', '#a8704b', '#7a4b2f', '#e8b48c'];
const HAIR = ['#2b1d14', '#5a3a22', '#d8c08a', '#1a1a1a', '#8a8a8a'];

function piece(geo, color, x, y, z, parent) {
  const m = new THREE.Mesh(geo, mat(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}

/** Monta um freguês. `rng` é um sorteador (0..1) para variar as roupas. */
export function makeVillager(rng = Math.random) {
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const root = new THREE.Group();
  const body = new THREE.Group(); // balança andando
  root.add(body);
  const shirt = pick(SHIRTS);
  const pants = pick(PANTS);
  const skin = pick(SKINS);
  const s = 0.9 + rng() * 0.2; // altura

  // pernas (com o pivô no quadril para balançar)
  const legs = [];
  for (const x of [-0.09, 0.09]) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.62 * s, 0);
    piece(new THREE.BoxGeometry(0.13, 0.6 * s, 0.14), pants, 0, -0.3 * s, 0, pivot);
    piece(new THREE.BoxGeometry(0.14, 0.07, 0.2), '#3a2a1e', 0, -0.6 * s + 0.03, 0.03, pivot);
    body.add(pivot);
    legs.push(pivot);
  }
  piece(new THREE.BoxGeometry(0.38, 0.5 * s, 0.24), shirt, 0, 0.62 * s + 0.25 * s, 0, body);
  const arms = [];
  for (const x of [-0.24, 0.24]) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.62 * s + 0.46 * s, 0);
    piece(new THREE.BoxGeometry(0.1, 0.46 * s, 0.12), shirt, 0, -0.22 * s, 0, pivot);
    piece(new THREE.BoxGeometry(0.09, 0.09, 0.09), skin, 0, -0.47 * s, 0, pivot);
    body.add(pivot);
    arms.push(pivot);
  }
  const headY = 0.62 * s + 0.5 * s + 0.17;
  piece(new THREE.BoxGeometry(0.3, 0.3, 0.28), skin, 0, headY, 0, body);
  // olhinhos
  for (const x of [-0.07, 0.07]) piece(new THREE.BoxGeometry(0.04, 0.05, 0.02), '#2b1d14', x, headY + 0.02, 0.145, body);
  if (rng() < 0.5) {
    // chapéu de palha
    piece(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 10), '#e6c172', 0, headY + 0.16, 0, body);
    piece(new THREE.CylinderGeometry(0.15, 0.17, 0.16, 10), '#e6c172', 0, headY + 0.25, 0, body);
  } else {
    piece(new THREE.BoxGeometry(0.32, 0.1, 0.3), pick(HAIR), 0, headY + 0.17, -0.01, body);
    piece(new THREE.BoxGeometry(0.32, 0.22, 0.08), pick(HAIR), 0, headY + 0.06, -0.13, body);
  }
  // sacola de compras (aparece quando já comprou)
  const bag = new THREE.Group();
  piece(new THREE.BoxGeometry(0.22, 0.24, 0.12), '#f4efe2', 0, 0, 0, bag);
  piece(new THREE.BoxGeometry(0.12, 0.08, 0.1), '#6aa84f', 0, 0.15, 0, bag);
  bag.position.set(0.3, 0.62 * s - 0.05, 0.02);
  bag.visible = false;
  body.add(bag);

  return { root, body, legs, arms, bag, phase: rng() * 10 };
}

/** Anima o freguês: `walk` de 0 (parado) a 1 (andando). */
export function animateVillager(v, time, walk) {
  const swing = Math.sin(time * 9 + v.phase) * 0.6 * walk;
  v.legs[0].rotation.x = swing;
  v.legs[1].rotation.x = -swing;
  v.arms[0].rotation.x = -swing * 0.8;
  v.arms[1].rotation.x = v.bag.visible ? 0 : swing * 0.8;
  v.body.position.y = Math.abs(Math.sin(time * 9 + v.phase)) * 0.04 * walk;
  // parado, olha a banca e mexe um pouquinho
  v.body.rotation.y = (1 - walk) * Math.sin(time * 0.8 + v.phase) * 0.25;
}
