// Mimosa, a vaca malhada (preta e branca), feita só com formas simples.
// Olha para +z. Partes que se mexem: cabeça (pastar/mastigar), pernas (andar/deitar) e rabo.
import * as THREE from 'three';
import { mat } from '../materials.js';
import { mergeColoredMeshes } from '../merge.js';
import { lerp } from '../../utils/math.js';

const G = {
  torso: new THREE.CapsuleGeometry(0.4, 0.9, 3, 9).rotateX(Math.PI / 2),
  spot: new THREE.SphereGeometry(0.3, 7, 5),
  udder: new THREE.SphereGeometry(0.17, 8, 6),
  teat: new THREE.CylinderGeometry(0.025, 0.02, 0.09, 5),
  neck: new THREE.BoxGeometry(0.36, 0.42, 0.42),
  head: new THREE.BoxGeometry(0.42, 0.44, 0.5),
  patch: new THREE.BoxGeometry(0.2, 0.24, 0.3),
  muzzle: new THREE.BoxGeometry(0.44, 0.28, 0.24),
  nostril: new THREE.SphereGeometry(0.03, 5, 4),
  eye: new THREE.SphereGeometry(0.045, 7, 5),
  shine: new THREE.SphereGeometry(0.014, 5, 4),
  ear: new THREE.BoxGeometry(0.26, 0.06, 0.14),
  horn: new THREE.ConeGeometry(0.045, 0.17, 5),
  tuft: new THREE.BoxGeometry(0.16, 0.08, 0.12),
  collar: new THREE.TorusGeometry(0.22, 0.03, 4, 12),
  bell: new THREE.CylinderGeometry(0.055, 0.085, 0.13, 7),
  leg: new THREE.CylinderGeometry(0.085, 0.07, 0.62, 6).translate(0, -0.31, 0),
  hoof: new THREE.CylinderGeometry(0.08, 0.088, 0.1, 6).translate(0, -0.67, 0),
  tail: new THREE.CylinderGeometry(0.022, 0.018, 0.62, 4).translate(0, -0.31, 0),
  tailTip: new THREE.ConeGeometry(0.06, 0.16, 5).rotateX(Math.PI).translate(0, -0.66, 0),
};

const LEG_Y = 0.72; // altura do quadril (a pata encosta no chão)

function mesh(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  return m;
}

export function createCow() {
  const white = mat('#f7f3ea');
  const black = mat('#2e2a28');
  const pink = mat('#f0a9a0');
  const hoof = mat('#4a3a30');
  const horn = mat('#efe4c8');
  const red = mat('#c63a2f');
  const gold = mat('#e8b730', { metalness: 0.4, roughness: 0.5 });

  const root = new THREE.Group();
  root.name = 'Mimosa';
  const body = new THREE.Group(); // desce quando ela deita
  root.add(body);

  const torso = mesh(G.torso, white, 0, 1.0, 0);
  torso.scale.set(1, 1.05, 1);
  body.add(torso);
  // manchas pretas
  const spots = [
    [0.22, 1.1, 0.25, 0.85, 0.75, 1.1],
    [-0.23, 0.98, -0.3, 0.8, 0.8, 1.2],
    [0.04, 1.24, -0.55, 1.05, 0.55, 0.9],
    [0.2, 0.92, -0.62, 0.75, 0.7, 0.8],
    [-0.16, 1.26, 0.48, 0.85, 0.5, 0.85],
  ];
  for (const [x, y, z, sx, sy, sz] of spots) {
    const s = mesh(G.spot, black, x, y, z);
    s.scale.set(sx, sy, sz);
    body.add(s);
  }
  // úbere
  const udder = mesh(G.udder, pink, 0, 0.64, -0.36);
  udder.scale.set(1, 0.75, 1.1);
  body.add(udder);
  for (const [x, z] of [
    [-0.07, -0.3],
    [0.07, -0.3],
    [-0.07, -0.43],
    [0.07, -0.43],
  ]) {
    body.add(mesh(G.teat, pink, x, 0.52, z));
  }

  // ---- cabeça (pivô no pescoço)
  const head = new THREE.Group();
  head.position.set(0, 1.2, 0.78);
  body.add(head);
  const neck = mesh(G.neck, white, 0, 0, 0.1);
  neck.rotation.x = -0.35;
  head.add(neck);
  head.add(mesh(G.head, white, 0, 0.02, 0.45));
  head.add(mesh(G.patch, black, 0.13, 0.08, 0.5)); // mancha no olho
  head.add(mesh(G.muzzle, pink, 0, -0.12, 0.74));
  for (const s of [-1, 1]) {
    head.add(mesh(G.nostril, mat('#8a4a44'), s * 0.09, -0.08, 0.865));
    head.add(mesh(G.eye, mat('#1a1410'), s * 0.215, 0.08, 0.58));
    head.add(mesh(G.shine, mat('#ffffff'), s * 0.235, 0.1, 0.605));
    const ear = mesh(G.ear, s > 0 ? black : white, s * 0.33, 0.12, 0.38);
    ear.rotation.z = s * -0.35;
    head.add(ear);
    const h = mesh(G.horn, horn, s * 0.15, 0.31, 0.4);
    h.rotation.z = s * -0.45;
    head.add(h);
  }
  head.add(mesh(G.tuft, black, 0, 0.26, 0.42));
  const collar = mesh(G.collar, red, 0, -0.06, 0.1);
  collar.rotation.x = Math.PI / 2 - 0.35;
  head.add(collar);
  head.add(mesh(G.bell, gold, 0, -0.33, 0.2));

  // ---- pernas (pivô no quadril): frente esquerda, frente direita, trás esquerda, trás direita
  const legs = [];
  for (const [x, z] of [
    [-0.22, 0.55],
    [0.22, 0.55],
    [-0.22, -0.55],
    [0.22, -0.55],
  ]) {
    const leg = new THREE.Group();
    leg.position.set(x, LEG_Y, z);
    leg.add(mesh(G.leg, white), mesh(G.hoof, hoof));
    body.add(leg);
    legs.push(leg);
  }

  // ---- rabo
  const tail = new THREE.Group();
  tail.position.set(0, 1.3, -0.86);
  tail.add(mesh(G.tail, white), mesh(G.tailTip, black));
  body.add(tail);

  root.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  mergeColoredMeshes(root); // uma malha por parte do corpo (cada uma com suas cores)
  return { root, body, head, legs, tail };
}

/**
 * Anima a vaca.
 * walk: 0 (parada) a 1 (andando) · phase: passo
 * graze: 0 (cabeça erguida), ~0.6 (comendo no cocho), 1 (pastando no chão)
 * chew: mastigando? · lie: 0 (em pé) a 1 (deitada)
 */
export function animateCow(c, { time, walk = 0, phase = 0, graze = 0, chew = false, lie = 0 }) {
  const swing = Math.sin(phase) * 0.45 * walk * (1 - lie);
  // em pé: pernas balançam em diagonal · deitada: dobradas embaixo da barriga
  c.legs[0].rotation.x = lerp(swing, 1.45, lie);
  c.legs[1].rotation.x = lerp(-swing, 1.45, lie);
  c.legs[2].rotation.x = lerp(-swing, -1.45, lie);
  c.legs[3].rotation.x = lerp(swing, -1.45, lie);
  c.body.position.y = -0.55 * lie + Math.abs(Math.sin(phase)) * 0.03 * walk;
  const munch = chew ? Math.sin(time * 9) * 0.06 : 0;
  c.head.position.y = 1.2 - graze * 0.35; // o pescoço abaixa para alcançar o capim
  c.head.rotation.x = graze * 0.85 + munch - lie * 0.1;
  c.head.rotation.y = Math.sin(time * 0.5) * 0.15 * (1 - graze) + lie * 0.35;
  c.tail.rotation.x = 0.18;
  c.tail.rotation.z = Math.sin(time * 1.7) * 0.3 + Math.sin(time * 4.1) * 0.08;
}
