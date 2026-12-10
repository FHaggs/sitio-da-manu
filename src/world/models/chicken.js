// Galinha caipira low-poly.
import * as THREE from 'three';
import { mat } from '../materials.js';
import { mergeStaticMeshes } from '../merge.js';

const G = {
  body: new THREE.SphereGeometry(0.2, 10, 8),
  wing: new THREE.SphereGeometry(0.12, 8, 6),
  tail: new THREE.ConeGeometry(0.11, 0.26, 5),
  head: new THREE.SphereGeometry(0.11, 8, 6),
  comb: new THREE.BoxGeometry(0.035, 0.07, 0.05),
  beak: new THREE.ConeGeometry(0.035, 0.1, 4),
  wattle: new THREE.SphereGeometry(0.03, 6, 4),
  eye: new THREE.SphereGeometry(0.018, 5, 4),
  leg: new THREE.CylinderGeometry(0.014, 0.014, 0.2, 4),
  foot: new THREE.BoxGeometry(0.07, 0.015, 0.09),
};

/** As cinco galinhas do sítio. As três últimas são as que vão ciscar no pomar quando a Manu chama. */
export const HEN_COLORS = ['#f4f1ea', '#b8692f', '#c27a3a', '#3b3330', '#8d8a84'];
/** Quantas galinhas ficam no galinheiro quando as outras vão para o pomar. */
export const HENS_HOME = 2;

export function createChicken(color) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const feather = mat(color);
  const red = mat('#d8382c');
  const orange = mat('#f0a030');

  const b = new THREE.Mesh(G.body, feather);
  b.scale.set(0.9, 0.85, 1.2);
  b.position.y = 0.3;
  body.add(b);
  for (const s of [-1, 1]) {
    const w = new THREE.Mesh(G.wing, feather);
    w.scale.set(0.35, 0.7, 1.1);
    w.position.set(s * 0.17, 0.31, -0.02);
    body.add(w);
  }
  const tail = new THREE.Mesh(G.tail, feather);
  tail.position.set(0, 0.42, -0.24);
  tail.rotation.x = -0.7;
  body.add(tail);

  const head = new THREE.Group();
  head.position.set(0, 0.5, 0.17);
  body.add(head);
  head.add(new THREE.Mesh(G.head, feather));
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Mesh(G.comb, red);
    c.position.set(0, 0.11 + (i === 1 ? 0.02 : 0), -0.04 + i * 0.045);
    head.add(c);
  }
  const beak = new THREE.Mesh(G.beak, orange);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, -0.01, 0.13);
  head.add(beak);
  const wattle = new THREE.Mesh(G.wattle, red);
  wattle.position.set(0, -0.08, 0.09);
  head.add(wattle);
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(G.eye, mat('#1a1410'));
    e.position.set(s * 0.075, 0.025, 0.07);
    head.add(e);
  }

  const legs = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(s * 0.07, 0.19, 0);
    const l = new THREE.Mesh(G.leg, orange);
    l.position.y = -0.09;
    const f = new THREE.Mesh(G.foot, orange);
    f.position.set(0, -0.19, 0.02);
    leg.add(l, f);
    root.add(leg);
    legs.push(leg);
  }

  root.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  mergeStaticMeshes(root);
  return { root, body, head, legs };
}
