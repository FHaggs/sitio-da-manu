// A Manu: menina de chapéu de palha e camisa xadrez, feita só com formas simples.
import * as THREE from 'three';
import { mat, plaidTexture, strawTexture } from '../materials.js';
import { mergeStaticMeshes } from '../merge.js';

function mesh(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

export function createManu() {
  const root = new THREE.Group();
  root.name = 'Manu';
  const body = new THREE.Group(); // balança ao andar
  root.add(body);

  const skin = mat('#e9b48b');
  const skinDark = mat('#d99b72');
  const hair = mat('#5b3420', { side: THREE.DoubleSide });
  const jeans = mat('#3e6db0');
  const boot = mat('#6d4424');
  const eye = mat('#2a1a12');
  const white = mat('#ffffff');
  const blush = mat('#f2918a');
  const red = mat('#c63a2f');
  const shirt = new THREE.MeshStandardMaterial({ map: plaidTexture(), roughness: 0.95, flatShading: true });
  const straw = new THREE.MeshStandardMaterial({ map: strawTexture(), roughness: 1, flatShading: true });

  // ---- pernas (pivô no quadril)
  const legGeo = new THREE.BoxGeometry(0.17, 0.42, 0.19).translate(0, -0.21, 0);
  const bootGeo = new THREE.BoxGeometry(0.19, 0.14, 0.28).translate(0, -0.44, 0.04);
  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.11, 0.53, 0);
    leg.add(mesh(legGeo, jeans), mesh(bootGeo, boot));
    body.add(leg);
    legs.push(leg);
  }

  // ---- quadril e tronco
  body.add(mesh(new THREE.CylinderGeometry(0.25, 0.26, 0.16, 10), jeans, 0, 0.56, 0));
  body.add(mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.47, 10), shirt, 0, 0.86, 0));
  // botões da camisa
  for (const y of [0.98, 0.87, 0.76]) {
    const r = 0.2 + (1.095 - y) * 0.1;
    body.add(mesh(new THREE.SphereGeometry(0.022, 6, 4), white, 0, y, r + 0.012));
  }
  // gola
  for (const side of [-1, 1]) {
    const collar = mesh(new THREE.BoxGeometry(0.12, 0.03, 0.1), red, side * 0.07, 1.09, 0.12);
    collar.rotation.z = side * 0.35;
    collar.rotation.y = side * -0.5;
    body.add(collar);
  }
  body.add(mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.1, 8), skin, 0, 1.12, 0));

  // ---- braços (pivô no ombro)
  const armGeo = new THREE.CylinderGeometry(0.075, 0.068, 0.42, 7).translate(0, -0.2, 0);
  const handGeo = new THREE.SphereGeometry(0.075, 8, 6).translate(0, -0.45, 0);
  const arms = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.27, 1.03, 0);
    arm.rotation.z = side * 0.14;
    arm.add(mesh(armGeo, shirt), mesh(handGeo, skin));
    body.add(arm);
    arms.push(arm);
  }

  // cestinha que aparece quando a Manu carrega coisas
  const basket = new THREE.Group();
  const bk = mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.16, 10, 1, true), straw, 0, 0, 0);
  bk.material = straw.clone();
  bk.material.side = THREE.DoubleSide;
  const bottom = mesh(new THREE.CircleGeometry(0.13, 10).rotateX(-Math.PI / 2), mat('#b08a43'), 0, -0.075, 0);
  const handle = mesh(new THREE.TorusGeometry(0.15, 0.015, 4, 12, Math.PI), mat('#b08a43'), 0, 0.06, 0);
  const goods = mesh(new THREE.SphereGeometry(0.13, 7, 5), mat('#6fbf4a'), 0, 0.03, 0);
  goods.scale.y = 0.55;
  basket.add(bk, bottom, handle, goods);
  basket.position.set(0, -0.56, 0.06);
  basket.visible = false;
  arms[1].add(basket);

  // ---- cabeça
  const head = new THREE.Group();
  head.position.set(0, 1.44, 0);
  body.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.33, 18, 14), skin));
  // olhos com brilho
  for (const side of [-1, 1]) {
    head.add(mesh(new THREE.SphereGeometry(0.043, 8, 6), eye, side * 0.115, 0.02, 0.298));
    head.add(mesh(new THREE.SphereGeometry(0.014, 6, 4), white, side * 0.115 + 0.012, 0.037, 0.335));
    const cheek = mesh(new THREE.SphereGeometry(0.05, 8, 6), blush, side * 0.19, -0.065, 0.258);
    cheek.scale.set(1, 0.6, 0.35);
    head.add(cheek);
  }
  head.add(mesh(new THREE.SphereGeometry(0.026, 6, 4), skinDark, 0, -0.035, 0.33));
  const smile = mesh(new THREE.TorusGeometry(0.05, 0.012, 5, 10, Math.PI), mat('#8a3b2b'), 0, -0.095, 0.31);
  smile.rotation.z = Math.PI;
  head.add(smile);

  // cabelo: topo + nuca + duas tranças com lacinho vermelho
  head.add(mesh(new THREE.SphereGeometry(0.348, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), hair));
  head.add(mesh(new THREE.SphereGeometry(0.352, 18, 12, Math.PI, Math.PI, 0, Math.PI * 0.8), hair));
  for (const side of [-1, 1]) {
    const braid = new THREE.Group();
    braid.position.set(side * 0.27, -0.16, -0.12);
    const sizes = [0.085, 0.078, 0.07, 0.062];
    sizes.forEach((r, i) => braid.add(mesh(new THREE.SphereGeometry(r, 8, 6), hair, 0, -i * 0.105, 0)));
    braid.add(mesh(new THREE.SphereGeometry(0.045, 8, 6), red, 0, -0.43, 0));
    braid.add(mesh(new THREE.ConeGeometry(0.05, 0.12, 6), hair, 0, -0.52, 0));
    braid.rotation.z = side * 0.12;
    head.add(braid);
  }

  // chapéu de palha (um pouco inclinado para trás para ver o rosto)
  const hat = new THREE.Group();
  hat.position.set(0, 0.17, -0.03);
  hat.rotation.x = -0.24;
  hat.add(mesh(new THREE.CylinderGeometry(0.6, 0.62, 0.035, 22), straw, 0, 0, 0));
  hat.add(mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.24, 16), straw, 0, 0.13, 0));
  hat.add(mesh(new THREE.CylinderGeometry(0.325, 0.325, 0.065, 16), red, 0, 0.05, 0));
  head.add(hat);

  mergeStaticMeshes(root);
  return { root, body, head, legs, arms, basket, hat };
}

/** Anima a Manu: walk = 0 (parada) a 1 (andando), phase = passo. */
export function animateManu(m, time, walk, phase) {
  const swing = Math.sin(phase) * 0.75 * walk;
  m.legs[0].rotation.x = swing;
  m.legs[1].rotation.x = -swing;
  m.arms[0].rotation.x = -swing * 0.8;
  m.arms[1].rotation.x = m.basket.visible ? -0.35 + swing * 0.2 : swing * 0.8;
  const breath = Math.sin(time * 2.2) * 0.012 * (1 - walk);
  m.body.position.y = Math.abs(Math.sin(phase)) * 0.07 * walk + breath;
  m.head.rotation.z = Math.sin(phase) * 0.05 * walk;
  m.head.rotation.y = Math.sin(time * 0.6) * 0.18 * (1 - walk);
  m.hat.rotation.z = Math.sin(phase * 2) * 0.03 * walk;
}
