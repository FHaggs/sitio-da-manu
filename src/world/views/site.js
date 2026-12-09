// Terreno demarcado com estacas, barbante e uma placa: usado pelos módulos
// que ainda vão chegar (etapas futuras) e pelos que a Manu ainda vai construir.
import * as THREE from 'three';
import { mat, signTexture } from '../materials.js';

/** Monta o terreno demarcado dentro de view.target. `subtitle` vai na placa. */
export function buildSite(view, subtitle) {
  const [w, d] = view.def.footprint;
  const wood = mat('#9b6a3c');
  const string = mat('#f1e4c4');
  const corners = [
    [-w / 2, -d / 2],
    [w / 2, -d / 2],
    [w / 2, d / 2],
    [-w / 2, d / 2],
  ];
  for (const [x, z] of corners) view.box(0.09, 0.7, 0.09, wood, x, 0.3, z);
  for (let i = 0; i < 4; i++) {
    const [ax, az] = corners[i];
    const [bx, bz] = corners[(i + 1) % 4];
    const len = Math.hypot(bx - ax, bz - az);
    const s = view.box(len, 0.025, 0.025, string, (ax + bx) / 2, 0.56, (az + bz) / 2);
    s.rotation.y = Math.atan2(-(bz - az), bx - ax);
    s.userData.noShadow = true;
  }
  // terra um pouco mexida dentro da área
  const soil = view.add(
    new THREE.Mesh(new THREE.PlaneGeometry(w - 0.3, d - 0.3), mat('#a7c46a', { polygonOffset: true, polygonOffsetFactor: -1 })),
    0,
    0.05,
    0,
  );
  soil.rotation.x = -Math.PI / 2;
  soil.userData.noShadow = true;

  // placa
  const sx = -w / 2 + 0.9;
  const sz = d / 2 - 0.2;
  view.box(0.12, 1.5, 0.12, wood, sx, 0.75, sz);
  view.box(1.9, 0.95, 0.08, mat('#7d4f2b'), sx, 1.35, sz + 0.07);
  const tex = signTexture([view.def.name, subtitle], { w: 512, h: 256, sizes: [view.def.name.length > 14 ? 50 : 62, 40] });
  const signMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 });
  for (const side of [1, -1]) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.88), signMat);
    plane.userData.noShadow = true;
    if (side < 0) plane.rotation.y = Math.PI;
    view.add(plane, sx, 1.35, sz + 0.07 + side * 0.045);
  }
}
